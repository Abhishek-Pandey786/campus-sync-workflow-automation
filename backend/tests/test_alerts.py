"""
Test Suite: Alerts
SLA rule, exclusion of closed requests, scoping and admin-only actions.
"""

from datetime import datetime, timedelta, timezone

import pytest

from api.predictions import SLA_HOURS
from core.config import Settings, settings
from db.models import MLPrediction, RequestStatus, ServiceRequest
from services.alerts_service import SLA_MAP, assess_sla
from tests.conftest import (
    ADMIN_DATA, STUDENT_DATA,
    create_user_in_db, get_token, auth_headers,
)

OTHER_STUDENT = {
    "email": "other@university.edu",
    "password": "TestStudentPw1x",
    "full_name": "Other Student",
    "username": "otherstudent",
    "role": "student",
}

NOW = datetime(2026, 6, 1, 12, 0, tzinfo=timezone.utc)


def _login(client, db, data):
    create_user_in_db(db, data)
    return auth_headers(get_token(client, data["email"], data["password"]))


def _create_request(client, headers):
    resp = client.post("/requests/", headers=headers, json={
        "request_type": "it_support",
        "title": "Laptop cannot connect",
        "description": "Campus wifi keeps dropping on my laptop.",
        "priority": 1,
    })
    assert resp.status_code == 201
    return resp.json()["id"]


def _age(db, request_id, hours, status=None):
    """Backdate a request (IT support has a 24h SLA), optionally closing it."""
    req = db.get(ServiceRequest, request_id)
    req.created_at = datetime.now(timezone.utc) - timedelta(hours=hours)
    if status:
        req.status = status
    db.commit()


def _alerts(client, headers):
    resp = client.get("/alerts", headers=headers)
    assert resp.status_code == 200
    return resp.json()


def _alert_ids(client, headers):
    return {alert["request_id"] for alert in _alerts(client, headers)}


class TestSlaRule:
    """assess_sla with the default at-risk fraction of 0.75"""

    @pytest.fixture(autouse=True)
    def default_fraction(self, monkeypatch):
        monkeypatch.setattr(settings, "ALERT_AT_RISK_FRACTION", 0.75)

    @pytest.mark.parametrize("hours, level, used", [
        (0, None, None),
        (74, None, None),
        (75, "at_risk", 75.0),
        (99, "at_risk", 99.0),
        (99.99, "at_risk", 99.9),
        (100, "breached", 100.0),
        (250, "breached", 250.0),
    ])
    def test_boundaries(self, hours, level, used):
        result = assess_sla(NOW - timedelta(hours=hours), 100, NOW)
        if level is None:
            assert result is None
        else:
            assert (result["level"], result["sla_used_percent"]) == (level, used)
            assert result["hours_remaining"] == round(100 - hours, 2)

    def test_fraction_is_configurable(self, monkeypatch):
        monkeypatch.setattr(settings, "ALERT_AT_RISK_FRACTION", 0.5)
        assert assess_sla(NOW - timedelta(hours=60), 100, NOW)["level"] == "at_risk"

    def test_naive_and_offset_timestamps_are_compared_in_utc(self):
        created = NOW - timedelta(hours=80)
        naive = created.replace(tzinfo=None)
        ist = created.astimezone(timezone(timedelta(hours=5, minutes=30)))
        for value in (created, naive, ist):
            assert assess_sla(value, 100, NOW)["sla_used_percent"] == 80.0

    def test_sla_hours_match_the_prediction_endpoint(self):
        assert SLA_MAP == SLA_HOURS


def test_leftover_threshold_setting_starts_with_a_warning(tmp_path, caplog):
    env_file = tmp_path / ".env"
    env_file.write_text("DELAY_RISK_THRESHOLD=0.70\n")

    Settings(_env_file=env_file)

    assert "DELAY_RISK_THRESHOLD is no longer used" in caplog.text


class TestAlertList:
    """GET /alerts and POST /alerts/scan"""

    def test_new_request_raises_no_alert(self, client, db):
        student = _login(client, db, STUDENT_DATA)
        admin = _login(client, db, ADMIN_DATA)
        _create_request(client, student)

        assert _alerts(client, admin) == []
        scan = client.post("/alerts/scan", headers=admin).json()
        assert (scan["scanned"], scan["flagged"]) == (1, 0)

    def test_levels_and_order(self, client, db):
        student = _login(client, db, STUDENT_DATA)
        admin = _login(client, db, ADMIN_DATA)
        at_risk = _create_request(client, student)
        breached = _create_request(client, student)
        _age(db, at_risk, 20)
        _age(db, breached, 30)

        assert [(a["request_id"], a["level"]) for a in _alerts(client, admin)] == [
            (breached, "breached"), (at_risk, "at_risk"),
        ]
        scan = client.post("/alerts/scan", headers=admin).json()
        assert (scan["scanned"], scan["flagged"]) == (2, 2)
        assert db.query(MLPrediction).count() == 0

    @pytest.mark.parametrize("closed", [RequestStatus.COMPLETED, RequestStatus.REJECTED])
    def test_closed_requests_are_never_flagged_or_escalated(self, client, db, closed):
        student = _login(client, db, STUDENT_DATA)
        admin = _login(client, db, ADMIN_DATA)
        request_id = _create_request(client, student)
        _age(db, request_id, 1000, status=closed)

        assert _alerts(client, admin) == []
        assert client.post("/alerts/scan", headers=admin).json()["scanned"] == 0
        resp = client.post(f"/alerts/{request_id}/escalate", headers=admin, json={"notes": "x"})
        assert resp.status_code == 400

    def test_admin_can_escalate_an_active_request(self, client, db):
        student = _login(client, db, STUDENT_DATA)
        admin = _login(client, db, ADMIN_DATA)
        request_id = _create_request(client, student)

        resp = client.post(f"/alerts/{request_id}/escalate", headers=admin, json={"notes": "x"})
        assert resp.status_code == 200
        assert resp.json()["new_priority"] == 3


class TestAlertScoping:
    """Who sees and does what"""

    def test_students_see_only_their_own_and_admin_sees_all(self, client, db):
        first = _login(client, db, STUDENT_DATA)
        second = _login(client, db, OTHER_STUDENT)
        admin = _login(client, db, ADMIN_DATA)
        first_id = _create_request(client, first)
        second_id = _create_request(client, second)
        _age(db, first_id, 30)
        _age(db, second_id, 30)

        assert _alert_ids(client, first) == {first_id}
        assert _alert_ids(client, second) == {second_id}
        assert _alert_ids(client, admin) == {first_id, second_id}

    def test_scan_and_escalate_are_admin_only(self, client, db):
        student = _login(client, db, STUDENT_DATA)
        request_id = _create_request(client, student)

        assert client.post("/alerts/scan", headers=student).status_code == 403
        resp = client.post(f"/alerts/{request_id}/escalate", headers=student, json={"notes": "x"})
        assert resp.status_code == 403
