"""
Alerts Service
Flags active service requests that are close to, or past, their SLA and
triggers email notifications. The rule is time elapsed since created_at
compared with the request type's SLA; no ML model is involved.
"""

import logging
import math
from datetime import datetime, timezone
from typing import List, Dict, Optional
from sqlalchemy.orm import Session

from db.models import ServiceRequest, RequestStatus
from core.config import settings
from core.time import as_utc
from services.notifications import notify_sla_alert

logger = logging.getLogger(__name__)

# SLA hours per request type
SLA_MAP: Dict[str, int] = {
    "certificate": 72,
    "hostel":      48,
    "it_support":  24,
    "library":     48,
    "exam":        96,
    "transcript":  120,
}

# Completed and rejected requests never raise an alert
ACTIVE_STATUSES = (RequestStatus.PENDING, RequestStatus.IN_PROGRESS)


def assess_sla(created_at: datetime, sla_hours: int, now: datetime) -> Optional[Dict]:
    """
    Compare the time elapsed since created_at with the SLA.

    Returns None while less than ALERT_AT_RISK_FRACTION of the SLA is used,
    otherwise the level ("at_risk", or "breached" from 100%), the share of the
    SLA used and the hours left (zero or negative once breached).
    """
    elapsed = (as_utc(now) - as_utc(created_at)).total_seconds() / 3600
    used = elapsed / sla_hours
    if used < settings.ALERT_AT_RISK_FRACTION:
        return None
    return {
        "level":            "breached" if used >= 1 else "at_risk",
        # rounded down, so an at-risk request is never shown as 100%
        "sla_used_percent": math.floor(used * 1000) / 10,
        "hours_remaining":  round(sla_hours - elapsed, 2),
    }


def _flagged_requests(db: Session, student_id: Optional[int] = None):
    """Return (number of active requests checked, flagged items, longest overdue first)."""
    query = db.query(ServiceRequest).filter(ServiceRequest.status.in_(ACTIVE_STATUSES))
    if student_id is not None:
        query = query.filter(ServiceRequest.student_id == student_id)
    active_requests = query.all()

    now = datetime.now(timezone.utc)
    flagged = []
    for req in active_requests:
        req_type = req.request_type.value
        sla_hours = SLA_MAP[req_type]
        assessment = assess_sla(req.created_at, sla_hours, now)
        if assessment is None:
            continue
        flagged.append({
            "request_id":      req.id,
            "request_number":  req.request_number,
            "request_type":    req_type,
            "title":           req.title,
            "student_id":      req.student_id,
            "student_name":    req.student.full_name if req.student else "Unknown",
            "status":          req.status.value,
            "current_stage":   req.current_stage.value,
            "priority":        req.priority,
            "sla_hours":       sla_hours,
            "created_at":      req.created_at.isoformat(),
            **assessment,
        })

    # Breached requests have the fewest (negative) hours left, so they come first
    flagged.sort(key=lambda item: item["hours_remaining"])
    return len(active_requests), flagged


def get_sla_alerts(db: Session, student_id: Optional[int] = None) -> List[Dict]:
    """
    Return requests that are at risk or breached, without notifying.
    Pass student_id to restrict the result to that student's own requests.
    """
    return _flagged_requests(db, student_id)[1]


def run_alert_scan(db: Session) -> Dict:
    """
    Check all active requests and send an email notification for each one
    that is at risk or breached. Returns a summary dict.
    """
    scanned, flagged = _flagged_requests(db)
    alerts = []

    for item in flagged:
        sent = notify_sla_alert(
            request_number=item["request_number"],
            request_type=item["request_type"],
            student_name=item["student_name"],
            level=item["level"],
            sla_used_percent=item["sla_used_percent"],
            hours_remaining=item["hours_remaining"],
        )
        alerts.append({
            "request_id":       item["request_id"],
            "request_number":   item["request_number"],
            "request_type":     item["request_type"],
            "level":            item["level"],
            "sla_used_percent": item["sla_used_percent"],
            "hours_remaining":  item["hours_remaining"],
            "email_sent":       sent,
        })

    notified = sum(1 for alert in alerts if alert["email_sent"])
    logger.info(f"[ALERT-SCAN] scanned={scanned} flagged={len(alerts)} notified={notified}")

    return {
        "scan_time":        datetime.now(timezone.utc).isoformat(),
        "scanned":          scanned,
        "flagged":          len(alerts),
        "notified":         notified,
        "at_risk_fraction": settings.ALERT_AT_RISK_FRACTION,
        "alerts":           alerts,
    }
