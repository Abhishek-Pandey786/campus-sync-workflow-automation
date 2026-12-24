"""
Deployment-safe configuration defaults.
"""

from core.config import Settings, settings
from db.database import engine


def test_debug_is_off_unless_set(monkeypatch, tmp_path):
    monkeypatch.delenv("DEBUG", raising=False)
    monkeypatch.chdir(tmp_path)  # no .env here

    assert Settings().DEBUG is False


def test_sql_values_are_never_logged():
    assert engine.hide_parameters is True


def test_origins_are_trimmed(monkeypatch):
    monkeypatch.setattr(settings, "ALLOWED_ORIGINS", " https://a.example.com/ , https://b.example.com,,")

    assert settings.allowed_origins == ["https://a.example.com", "https://b.example.com"]
