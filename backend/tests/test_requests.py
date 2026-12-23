"""
Test Suite 2: Service Request CRUD Endpoints
Tests: POST/GET /requests/, GET /requests/{id}, statistics
"""

import pytest
from db.models import (
    MLPrediction, ServiceRequest, StageTransition, WorkflowLog, temporary_request_number,
)
from tests.conftest import (
    ADMIN_DATA, STUDENT_DATA,
    create_user_in_db, get_token, auth_headers,
)

SAMPLE_REQUEST = {
    "request_type": "certificate",
    "title": "Bonafide Certificate",
    "description": "Need bonafide certificate for bank account.",
    "priority": 2,
}


class TestCreateRequest:
    """POST /requests/"""

    def test_student_can_create_request(self, client, db):
        """Student creates a new service request and gets back a request number."""
        create_user_in_db(db, STUDENT_DATA)
        token = get_token(client, STUDENT_DATA["email"], STUDENT_DATA["password"])
        resp = client.post("/requests/", json=SAMPLE_REQUEST, headers=auth_headers(token))
        assert resp.status_code == 201
        data = resp.json()
        assert data["request_type"] == "certificate"
        assert data["request_number"].startswith("REQ-")
        assert data["priority"] == 2

    def test_admin_cannot_create_request(self, client, db):
        """Admins are not permitted to create student service requests."""
        create_user_in_db(db, ADMIN_DATA)
        token = get_token(client, ADMIN_DATA["email"], ADMIN_DATA["password"])
        resp = client.post("/requests/", json=SAMPLE_REQUEST, headers=auth_headers(token))
        assert resp.status_code == 403

    def test_unauthenticated_cannot_create_request(self, client):
        """Un-authenticated users cannot create requests."""
        resp = client.post("/requests/", json=SAMPLE_REQUEST)
        assert resp.status_code == 401

    def test_create_request_invalid_type_fails(self, client, db):
        """An invalid request_type value must be rejected with 422."""
        create_user_in_db(db, STUDENT_DATA)
        token = get_token(client, STUDENT_DATA["email"], STUDENT_DATA["password"])
        bad_request = {**SAMPLE_REQUEST, "request_type": "pizza"}  # not a valid type
        resp = client.post("/requests/", json=bad_request, headers=auth_headers(token))
        assert resp.status_code == 422


class TestListRequests:
    """GET /requests/"""

    def test_student_sees_only_own_requests(self, client, db):
        """A student's request list is scoped to their own submissions only."""
        # Create two different students
        create_user_in_db(db, STUDENT_DATA)
        create_user_in_db(db, {
            **ADMIN_DATA,
            "email": "other@university.edu",
            "role": "student",
            "username": "otherstudent",
        })

        token1 = get_token(client, STUDENT_DATA["email"], STUDENT_DATA["password"])
        # student1 submits a request
        client.post("/requests/", json=SAMPLE_REQUEST, headers=auth_headers(token1))

        # student2 should see an empty list
        token2 = get_token(client, "other@university.edu", ADMIN_DATA["password"])
        resp = client.get("/requests/", headers=auth_headers(token2))
        assert resp.status_code == 200
        assert len(resp.json()) == 0

    def test_admin_sees_all_requests(self, client, db):
        """Admin can see all requests across all students."""
        create_user_in_db(db, STUDENT_DATA)
        create_user_in_db(db, ADMIN_DATA)

        student_token = get_token(client, STUDENT_DATA["email"], STUDENT_DATA["password"])
        client.post("/requests/", json=SAMPLE_REQUEST, headers=auth_headers(student_token))

        admin_token = get_token(client, ADMIN_DATA["email"], ADMIN_DATA["password"])
        resp = client.get("/requests/", headers=auth_headers(admin_token))
        assert resp.status_code == 200
        assert len(resp.json()) >= 1

    def test_unauthenticated_cannot_list_requests(self, client):
        """A request to /requests/ without a token returns 401."""
        resp = client.get("/requests/")
        assert resp.status_code == 401


class TestGetRequestById:
    """GET /requests/{request_id}"""

    def test_student_can_get_own_request(self, client, db):
        """Student can retrieve the details of their own request by ID."""
        create_user_in_db(db, STUDENT_DATA)
        token = get_token(client, STUDENT_DATA["email"], STUDENT_DATA["password"])
        created = client.post("/requests/", json=SAMPLE_REQUEST, headers=auth_headers(token)).json()
        request_id = created["id"]

        resp = client.get(f"/requests/{request_id}", headers=auth_headers(token))
        assert resp.status_code == 200
        assert resp.json()["id"] == request_id

    def test_get_nonexistent_request_returns_404(self, client, db):
        """Fetching a request ID that doesn't exist returns 404."""
        create_user_in_db(db, STUDENT_DATA)
        token = get_token(client, STUDENT_DATA["email"], STUDENT_DATA["password"])
        resp = client.get("/requests/99999", headers=auth_headers(token))
        assert resp.status_code == 404


class TestRequestStatistics:
    """GET /requests/statistics/summary"""

    def test_admin_can_get_statistics(self, client, db):
        """Admin can retrieve aggregated request statistics."""
        create_user_in_db(db, ADMIN_DATA)
        token = get_token(client, ADMIN_DATA["email"], ADMIN_DATA["password"])
        resp = client.get("/requests/statistics", headers=auth_headers(token))
        assert resp.status_code == 200
        data = resp.json()
        assert "total_requests" in data

    def test_student_cannot_get_statistics(self, client, db):
        """Students are blocked from accessing the statistics endpoint."""
        create_user_in_db(db, STUDENT_DATA)
        token = get_token(client, STUDENT_DATA["email"], STUDENT_DATA["password"])
        resp = client.get("/requests/statistics", headers=auth_headers(token))
        assert resp.status_code == 403


class TestDeleteRequest:
    """DELETE /requests/{id}"""

    def _create(self, client, db, data):
        create_user_in_db(db, data)
        headers = auth_headers(get_token(client, data["email"], data["password"]))
        resp = client.post("/requests/", json=SAMPLE_REQUEST, headers=headers)
        assert resp.status_code == 201
        return resp.json()["id"], headers

    def test_delete_removes_logs_transitions_and_predictions(self, client, db):
        request_id, _ = self._create(client, db, STUDENT_DATA)
        admin = create_user_in_db(db, ADMIN_DATA)
        headers = auth_headers(get_token(client, ADMIN_DATA["email"], ADMIN_DATA["password"]))
        resp = client.post(f"/workflows/{request_id}/assign", json={"admin_id": admin.id}, headers=headers)
        assert resp.status_code == 200
        db.add(MLPrediction(
            service_request_id=request_id, prediction_type="alert_scan",
            predicted_label="delayed", confidence_score=0.9, model_version="test",
        ))
        db.commit()

        def child_counts():
            return [
                db.query(model).filter(model.service_request_id == request_id).count()
                for model in (WorkflowLog, StageTransition, MLPrediction)
            ]

        assert all(count > 0 for count in child_counts())
        assert client.delete(f"/requests/{request_id}", headers=headers).status_code == 204
        db.expire_all()
        assert child_counts() == [0, 0, 0]
        assert client.get(f"/requests/{request_id}", headers=headers).status_code == 404

    def test_student_cannot_delete_another_students_request(self, client, db):
        request_id, _ = self._create(client, db, STUDENT_DATA)
        other = {**STUDENT_DATA, "email": "other@university.edu", "username": "otherstudent"}
        create_user_in_db(db, other)
        headers = auth_headers(get_token(client, other["email"], other["password"]))
        assert client.delete(f"/requests/{request_id}", headers=headers).status_code == 403


class TestRequestNumbers:
    """REQ-<creation year>-<ID>"""

    PAYLOAD = {
        "request_type": "it_support",
        "title": "Laptop cannot connect",
        "description": "Campus wifi keeps dropping on my laptop.",
        "priority": 1,
    }

    def _student(self, client, db):
        create_user_in_db(db, STUDENT_DATA)
        return auth_headers(get_token(client, STUDENT_DATA["email"], STUDENT_DATA["password"]))

    def _create(self, client, headers):
        resp = client.post("/requests/", headers=headers, json=self.PAYLOAD)
        assert resp.status_code == 201
        return resp.json()

    def test_number_uses_creation_year_and_id(self, client, db):
        data = self._create(client, self._student(client, db))

        assert data["request_number"] == f"REQ-{data['created_at'][:4]}-{data['id']:03d}"
        assert data["updated_at"] is None

    def test_deleted_number_is_not_reused(self, client, db):
        headers = self._student(client, db)
        self._create(client, headers)
        newest = self._create(client, headers)
        assert client.delete(f"/requests/{newest['id']}", headers=headers).status_code == 204

        replacement = self._create(client, headers)

        assert replacement["id"] > newest["id"]
        assert replacement["request_number"] != newest["request_number"]

    def test_old_style_numbers_are_left_alone(self, client, db):
        headers = self._student(client, db)
        old_id = self._create(client, headers)["id"]
        db.get(ServiceRequest, old_id).request_number = "REQ-2024-002"
        db.commit()

        new = self._create(client, headers)

        assert new["request_number"].endswith(f"-{new['id']:03d}")
        assert client.get(f"/requests/{old_id}", headers=headers).json()["request_number"] == "REQ-2024-002"

    def test_temporary_number_is_unique_and_fits_the_column(self):
        numbers = {temporary_request_number() for _ in range(1000)}

        assert len(numbers) == 1000
        assert max(map(len, numbers)) <= ServiceRequest.__table__.c.request_number.type.length
