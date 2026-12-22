"""A slow Gemini call must not hang a request or block the event loop."""

import asyncio
import time
from types import SimpleNamespace

import httpx
import pytest

from core.config import settings
from core.dependencies import get_current_user
from main import app
from services import llm_service

FEATURES = {"created_hour": 14, "created_day_of_week": 3, "handler_workload": 5, "sla_hours": 72}
BODY = {"request_type": "certificate", "priority": 2, "created_hour": 14,
        "created_day_of_week": 3, "handler_workload": 5}


@pytest.fixture
def slow_gemini(monkeypatch):
    """Replace the Gemini client with one that never answers in time."""
    state = {"started": False, "cancelled": False}

    async def generate_content(**kwargs):
        state["started"] = True
        try:
            await asyncio.sleep(30)
        except asyncio.CancelledError:
            state["cancelled"] = True
            raise

    fake = SimpleNamespace(aio=SimpleNamespace(models=SimpleNamespace(generate_content=generate_content)))
    monkeypatch.setattr(llm_service, "client", fake)
    monkeypatch.setattr(llm_service, "GEMINI_AVAILABLE", True)
    monkeypatch.setattr(settings, "LLM_TIMEOUT_SECONDS", 1.0)
    return state


def test_slow_call_returns_fallback_within_limit(slow_gemini, caplog):
    start = time.monotonic()
    text = asyncio.run(llm_service.explain_delay_prediction("certificate", 2, 0.1, FEATURES))
    elapsed = time.monotonic() - start

    assert text == llm_service.generate_fallback_explanation("certificate", 0.1, FEATURES)
    assert elapsed < 3
    assert slow_gemini["cancelled"]
    warnings = [r.getMessage() for r in caplog.records if r.levelname == "WARNING"]
    assert warnings == ["LLM call timed out after 1.0s; using fallback"]


def test_health_answers_while_gemini_call_is_pending(slow_gemini):
    async def scenario():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            prediction = asyncio.create_task(client.post("/predict/delay", json=BODY))
            for _ in range(500):
                if slow_gemini["started"] or prediction.done():
                    break
                await asyncio.sleep(0.01)
            assert slow_gemini["started"]

            health = await client.get("/health")
            pending = not prediction.done()
            return health, pending, await prediction

    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=1)
    try:
        health, pending, prediction = asyncio.run(scenario())
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert health.status_code == 200
    assert pending
    assert prediction.status_code == 200
