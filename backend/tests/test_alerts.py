"""
Test Suite: Alerts
GET /alerts must only show a student their own requests.
"""

import pytest

import services.alerts_service as alerts_service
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


@pytest.fixture(autouse=True)
def everything_is_high_risk(monkeypatch):
    """Scoping is under test, not the model: flag every active request."""
    monkeypatch.setattr(alerts_service, "_load_models", lambda: {})
    monkeypatch.setattr(alerts_service, "_predict_for_request", lambda req, models: 0.99)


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


def _alert_ids(client, headers):
    resp = client.get("/alerts", headers=headers)
    assert resp.status_code == 200
    return {alert["request_id"] for alert in resp.json()}


class TestAlertScoping:
    """GET /alerts"""

    def test_students_see_only_their_own_and_admin_sees_all(self, client, db):
        first = _login(client, db, STUDENT_DATA)
        second = _login(client, db, OTHER_STUDENT)
        admin = _login(client, db, ADMIN_DATA)
        first_id = _create_request(client, first)
        second_id = _create_request(client, second)

        assert _alert_ids(client, first) == {first_id}
        assert _alert_ids(client, second) == {second_id}
        assert _alert_ids(client, admin) == {first_id, second_id}

    def test_scan_and_escalate_are_admin_only(self, client, db):
        student = _login(client, db, STUDENT_DATA)
        request_id = _create_request(client, student)

        assert client.post("/alerts/scan", headers=student).status_code == 403
        resp = client.post(f"/alerts/{request_id}/escalate", headers=student, json={"notes": "x"})
        assert resp.status_code == 403
