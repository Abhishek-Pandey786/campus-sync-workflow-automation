"""
Health check and email links.
"""

from core.config import settings
from db.database import get_db
from main import app
from services import notifications


def test_health_reports_a_working_database(client):
    resp = client.get("/health")

    assert (resp.status_code, resp.json()["database"]) == (200, "connected")


def test_health_returns_503_when_the_database_fails(client):
    class BrokenSession:
        def execute(self, *args):
            raise ConnectionError("no database")

    app.dependency_overrides[get_db] = lambda: BrokenSession()

    resp = client.get("/health")

    assert (resp.status_code, resp.json()["database"]) == (503, "unreachable")


def test_email_links_use_the_frontend_url(monkeypatch):
    bodies = []
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://app.example.com/")
    monkeypatch.setattr(notifications, "_send_smtp", lambda subject, html, to: bodies.append(html) or True)

    notifications.notify_sla_alert("REQ-1", "exam", "A Student", "breached", 120.0, -2.0)
    notifications.notify_escalation(1, "REQ-1", "exam", "An Admin")

    assert len(bodies) == 2
    assert all('href="https://app.example.com/alerts"' in body for body in bodies)
    assert not any("localhost" in body for body in bodies)


def test_web_app_can_read_retry_after(client, monkeypatch):
    monkeypatch.setattr(settings, "RATE_LIMIT_LOGIN_PER_MINUTE", 1)
    origin = settings.allowed_origins[0]

    for _ in range(2):
        resp = client.post("/auth/login", headers={"Origin": origin},
                           data={"username": "nobody@university.edu", "password": "WrongPassword1"})

    assert resp.status_code == 429
    assert resp.headers["access-control-expose-headers"] == "Retry-After"
    assert int(resp.headers["Retry-After"]) > 0
