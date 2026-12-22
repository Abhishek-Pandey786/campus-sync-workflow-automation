"""The SLA breach flag is a plain rule, independent of the model's score."""

from types import SimpleNamespace

import pytest

from core.dependencies import get_current_user
from main import app
from services import llm_service

STAGES = ("created", "assigned", "verified", "approved", "processed")


@pytest.fixture
def predict(client, monkeypatch):
    """Call /predict/delay for an IT support request (SLA 24h) without Gemini."""
    monkeypatch.setattr(llm_service, "GEMINI_AVAILABLE", False)
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=1)

    def call(total_hours, path="/predict/delay"):
        body = {"request_type": "it_support", "priority": 3, "created_hour": 10,
                "created_day_of_week": 0, "handler_workload": 2}
        body.update({f"stage_{s}_duration": total_hours / 5 for s in STAGES})
        response = client.post(path, json=[body] if path.endswith("batch") else body)
        assert response.status_code == 200
        return response.json()

    yield call
    app.dependency_overrides.pop(get_current_user, None)


def test_over_sla_is_flagged_even_when_model_says_on_time(predict):
    result = predict(26)
    assert result["sla_breached"] is True
    assert result["is_likely_delayed"] is False  # the model's score is untouched
    assert "over the 24-hour SLA" in result["explanation"]
    assert "No action needed" not in result["recommendation"]


def test_within_sla_is_not_flagged(predict):
    assert predict(20)["sla_breached"] is False


def test_exactly_at_sla_is_not_flagged(predict):
    assert predict(24)["sla_breached"] is False  # 4.8 * 5 in floating point


def test_batch_returns_the_flag(predict):
    assert predict(26, "/predict/batch")[0]["sla_breached"] is True
