"""
Rate limits: 429 responses, forged X-Forwarded-For, and the Gemini call cap.
"""

from types import SimpleNamespace

import pytest

from core.config import settings
from core.rate_limit import SlidingWindowLimiter
from services import llm_service
from tests.conftest import (
    ADMIN_DATA, STUDENT_DATA,
    create_user_in_db, get_token, auth_headers,
)

PREDICTION = {"request_type": "certificate", "priority": 2, "created_hour": 14,
              "created_day_of_week": 3, "handler_workload": 5}


@pytest.fixture(autouse=True)
def small_limits(monkeypatch):
    for name, value in {
        "RATE_LIMIT_LOGIN_PER_MINUTE": 3,
        "RATE_LIMIT_LOGIN_ACCOUNT_PER_15_MIN": 100,
        "RATE_LIMIT_REGISTER_PER_HOUR": 2,
        "RATE_LIMIT_PASSWORD_PER_15_MIN": 2,
        "RATE_LIMIT_PREDICT_PER_MINUTE": 100,
        "GEMINI_CALLS_PER_USER_PER_HOUR": 100,
        "GEMINI_CALLS_PER_DAY": 100,
        "TRUSTED_PROXY_HOPS": 0,
    }.items():
        monkeypatch.setattr(settings, name, value)


@pytest.fixture
def gemini_calls(monkeypatch):
    """A fake Gemini client that records every API call made."""
    calls = []

    async def generate_content(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(text="from gemini")

    fake = SimpleNamespace(aio=SimpleNamespace(models=SimpleNamespace(generate_content=generate_content)))
    monkeypatch.setattr(llm_service, "client", fake)
    monkeypatch.setattr(llm_service, "GEMINI_AVAILABLE", True)
    return calls


def _login(client, username, password="WrongPassword1", forwarded=None):
    headers = {"X-Forwarded-For": forwarded} if forwarded else {}
    return client.post("/auth/login", data={"username": username, "password": password}, headers=headers)


def _student(client, db, data=STUDENT_DATA):
    create_user_in_db(db, data)
    return auth_headers(get_token(client, data["email"], data["password"]))


class TestLoginAndAccountLimits:

    def test_login_returns_429(self, client, db):
        statuses = [_login(client, f"user{i}@university.edu").status_code for i in range(4)]

        assert statuses == [401, 401, 401, 429]
        assert int(_login(client, "another@university.edu").headers["Retry-After"]) > 0

    def test_register_returns_429(self, client, db):
        statuses = [
            client.post("/auth/register", json={
                "email": f"new{i}@university.edu", "username": f"newuser{i}",
                "full_name": "New Student", "password": "NewStudentPw1x",
            }).status_code
            for i in range(3)
        ]

        assert statuses == [201, 201, 429]

    def test_change_password_returns_429(self, client, db):
        headers = _student(client, db)
        body = {"current_password": "WrongPassword1", "new_password": "AnotherPw1x"}

        statuses = [client.post("/auth/change-password", headers=headers, json=body).status_code for _ in range(3)]

        assert statuses == [400, 400, 429]

    def test_one_account_is_limited_across_addresses(self, client, db, monkeypatch):
        monkeypatch.setattr(settings, "RATE_LIMIT_LOGIN_ACCOUNT_PER_15_MIN", 3)
        monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", 1)
        create_user_in_db(db, STUDENT_DATA)
        # email and username name the same account, so switching does not help
        names = [STUDENT_DATA["email"], STUDENT_DATA["username"]] * 2

        statuses = [_login(client, name, forwarded=f"10.0.0.{i}").status_code for i, name in enumerate(names)]

        assert statuses == [401, 401, 401, 429]

    def test_successful_login_clears_the_account_count(self, client, db, monkeypatch):
        monkeypatch.setattr(settings, "RATE_LIMIT_LOGIN_PER_MINUTE", 100)
        monkeypatch.setattr(settings, "RATE_LIMIT_LOGIN_ACCOUNT_PER_15_MIN", 2)
        create_user_in_db(db, STUDENT_DATA)
        email, good = STUDENT_DATA["email"], STUDENT_DATA["password"]

        statuses = [_login(client, email, pw).status_code for pw in ("bad", good, "bad", good)]

        assert statuses == [401, 200, 401, 200]


class TestForgedForwardedFor:

    def test_header_is_ignored_without_a_trusted_proxy(self, client, db):
        statuses = [
            _login(client, f"user{i}@university.edu", forwarded=f"203.0.113.{i}").status_code
            for i in range(4)
        ]

        assert statuses == [401, 401, 401, 429]

    @pytest.mark.parametrize("hops, appended", [
        (1, "198.51.100.7"),
        (2, "198.51.100.7, 10.1.1.1"),
    ])
    def test_forged_entries_before_the_proxys_own_are_ignored(self, client, db, monkeypatch, hops, appended):
        monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", hops)

        statuses = [
            _login(client, f"user{i}@university.edu", forwarded=f"203.0.113.{i}, {appended}").status_code
            for i in range(4)
        ]

        assert statuses == [401, 401, 401, 429]

    def test_different_real_addresses_are_counted_separately(self, client, db, monkeypatch):
        monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", 1)

        statuses = [
            _login(client, f"user{i}@university.edu", forwarded=f"198.51.100.{i}").status_code
            for i in range(5)
        ]

        assert statuses == [401] * 5


class TestPredictionAndGeminiLimits:

    def test_predict_returns_429(self, client, db, monkeypatch):
        monkeypatch.setattr(settings, "RATE_LIMIT_PREDICT_PER_MINUTE", 2)
        headers = _student(client, db)

        statuses = [client.post("/predict/delay", headers=headers, json=PREDICTION).status_code for _ in range(3)]

        assert statuses == [200, 200, 429]

    def test_batch_counts_each_item_against_the_request_limit(self, client, db, monkeypatch, gemini_calls):
        monkeypatch.setattr(settings, "RATE_LIMIT_PREDICT_PER_MINUTE", 5)
        headers = _student(client, db)

        first = client.post("/predict/batch", headers=headers, json=[PREDICTION] * 4)
        second = client.post("/predict/batch", headers=headers, json=[PREDICTION] * 4)

        assert (first.status_code, second.status_code) == (200, 429)
        assert len(gemini_calls) == 4

    def test_batch_cannot_exceed_the_per_user_gemini_cap(self, client, db, monkeypatch, gemini_calls):
        monkeypatch.setattr(settings, "GEMINI_CALLS_PER_USER_PER_HOUR", 3)
        headers = _student(client, db)

        resp = client.post("/predict/batch", headers=headers, json=[PREDICTION] * 10)

        assert resp.status_code == 200
        assert len(resp.json()) == 10
        assert len(gemini_calls) == 3
        assert [r["explanation"] == "from gemini" for r in resp.json()] == [True] * 3 + [False] * 7

    def test_daily_gemini_cap_covers_all_users(self, client, db, monkeypatch, gemini_calls):
        monkeypatch.setattr(settings, "GEMINI_CALLS_PER_DAY", 3)
        student = _student(client, db)
        admin = _student(client, db, ADMIN_DATA)

        for headers in (student, admin):
            assert client.post("/predict/batch", headers=headers, json=[PREDICTION] * 2).status_code == 200

        assert len(gemini_calls) == 3


def test_window_expires():
    now = [0.0]
    window = SlidingWindowLimiter(clock=lambda: now[0])

    assert window.hit(("k", 2, 60), cost=2) is None
    assert window.hit(("k", 2, 60)) == 60
    now[0] = 60.0
    assert window.hit(("k", 2, 60)) is None
