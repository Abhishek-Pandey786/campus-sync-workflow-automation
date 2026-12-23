"""
Alerts API Router (Week 9)
Endpoints for SLA alerts and admin intervention.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone

from db.database import get_db
from db.models import ServiceRequest, RequestStatus, WorkflowStage, WorkflowLog, UserRole
from core.dependencies import get_current_user, require_admin
from db.models import User
from services.alerts_service import get_sla_alerts, run_alert_scan, ACTIVE_STATUSES
from services.notifications import notify_escalation

router = APIRouter()


# ─────────────── Response schemas ────────────────

class AlertItem(BaseModel):
    request_id:      int
    request_number:  str
    request_type:    str
    title:           str
    student_id:      int
    student_name:    str
    status:          str
    current_stage:   str
    priority:        int
    level:            str    # "at_risk" or "breached"
    sla_used_percent: float
    hours_remaining:  float
    sla_hours:        int
    created_at:      Optional[str]

    class Config:
        from_attributes = True


class ScanResult(BaseModel):
    scan_time:  str
    scanned:    int
    flagged:    int
    notified:   int
    at_risk_fraction: float
    alerts:     list


class EscalateRequest(BaseModel):
    notes: Optional[str] = ""


# ─────────────── Endpoints ────────────────

@router.get("", response_model=list[AlertItem])
async def list_alerts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Return active requests that are at risk or past their SLA.
    Admins see every request; anyone else sees only their own.
    Sorted by hours left, so breached requests come first.
    Requires authentication.
    """
    try:
        student_id = None if current_user.role == UserRole.ADMIN else current_user.id
        return get_sla_alerts(db, student_id=student_id)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Alert scan failed: {str(exc)}",
        )


@router.post("/scan", response_model=ScanResult)
async def trigger_scan(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Manually trigger an alert scan and send email notifications.
    Admin only.
    """
    try:
        result = run_alert_scan(db)
        return result
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Scan failed: {str(exc)}",
        )


@router.post("/{request_id}/escalate")
async def escalate_request(
    request_id: int,
    body: EscalateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Mark a request as high priority and log the escalation.
    Admin only.
    """
    req = db.query(ServiceRequest).filter(ServiceRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    if req.status not in ACTIVE_STATUSES:
        raise HTTPException(status_code=400, detail=f"Cannot escalate a {req.status.value} request")

    # Bump priority to 3 (high)
    req.priority = 3

    # Log the escalation in workflow_logs
    log_entry = WorkflowLog(
        service_request_id=req.id,
        handler_id=current_user.id,
        stage=req.current_stage,
        action="Escalated by admin due to SLA risk",
        notes=body.notes or "",
        handler_workload=0,
    )
    db.add(log_entry)
    db.commit()
    db.refresh(req)

    # Send notification
    req_type = req.request_type.value if hasattr(req.request_type, "value") else str(req.request_type)
    notify_escalation(
        request_id=req.id,
        request_number=req.request_number,
        request_type=req_type,
        escalated_by=current_user.full_name or current_user.email,
        notes=body.notes or "",
    )

    return {
        "message":        f"Request {req.request_number} escalated successfully",
        "request_id":     req.id,
        "request_number": req.request_number,
        "new_priority":   req.priority,
        "escalated_by":   current_user.email,
        "escalated_at":   datetime.now(timezone.utc).isoformat(),
    }
