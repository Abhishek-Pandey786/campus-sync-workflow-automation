"""
Application Configuration Management
Loads environment variables and provides centralized settings
"""

from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, field_validator, model_validator
import logging
from typing import ClassVar, Optional


class Settings(BaseSettings):
    """Application settings loaded from environment variables"""
    
    # Application Info
    APP_NAME: str = Field(default="Workflow Automation System")
    APP_VERSION: str = Field(default="1.0.0")
    ENVIRONMENT: str = Field(default="development")
    DEBUG: bool = Field(default=False)  # True logs every SQL statement
    
    # Database Configuration
    DATABASE_URL: str = Field(
        default="postgresql://workflow_user:workflow_pass@localhost:5432/workflow_db",
        description="PostgreSQL connection string"
    )
    
    # Security Settings
    SECRET_KEY: str = Field(description="Secret key for JWT encoding (required)")
    ALGORITHM: str = Field(default="HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=30)
    
    # CORS Settings
    ALLOWED_ORIGINS: str = Field(
        default="http://localhost:5173,http://localhost:3000",
        description="Comma-separated list of allowed origins"
    )
    
    @property
    def allowed_origins(self) -> list[str]:
        """ALLOWED_ORIGINS as a list; browsers send origins without spaces or a trailing slash."""
        origins = (origin.strip().rstrip("/") for origin in self.ALLOWED_ORIGINS.split(","))
        return [origin for origin in origins if origin]

    # Rate limits (in memory, per process)
    TRUSTED_PROXY_HOPS: int = Field(default=0, ge=0)  # proxies that append to X-Forwarded-For
    RATE_LIMIT_LOGIN_PER_MINUTE: int = Field(default=20, gt=0)  # per IP
    RATE_LIMIT_LOGIN_ACCOUNT_PER_15_MIN: int = Field(default=10, gt=0)  # failed, per account
    RATE_LIMIT_REGISTER_PER_HOUR: int = Field(default=20, gt=0)  # per IP
    RATE_LIMIT_PASSWORD_PER_15_MIN: int = Field(default=5, gt=0)  # per user
    RATE_LIMIT_PREDICT_PER_MINUTE: int = Field(default=60, gt=0)  # per user; batch counts each item
    GEMINI_CALLS_PER_USER_PER_HOUR: int = Field(default=20, ge=0)
    GEMINI_CALLS_PER_DAY: int = Field(default=200, ge=0)  # all users together

    # Where the web app is served; used for links in emails
    FRONTEND_URL: str = Field(default="http://localhost:5173")

    # ML Configuration
    ML_MODEL_PATH: str = Field(default="./ml/models/")
    MODEL_VERSION: str = Field(default="v1")
    
    # Admin Configuration
    ADMIN_EMAIL: str = Field(default="admin@example.com")
    ADMIN_PASSWORD: Optional[str] = Field(default=None)  # read by create_admin.py
    
    # Logging
    LOG_LEVEL: str = Field(default="INFO")

    # Google Gemini LLM
    GEMINI_API_KEY: Optional[str] = Field(default=None)
    GEMINI_MODEL: str = Field(default="gemini-3.8-flash")
    LLM_TIMEOUT_SECONDS: float = Field(default=12, gt=0)  # then fallback text

    # SMTP / Email Alerts (Option A)
    SMTP_HOST: str = Field(default="smtp.gmail.com")
    SMTP_PORT: int = Field(default=587)
    SMTP_USER: Optional[str] = Field(default=None)
    SMTP_PASSWORD: Optional[str] = Field(default=None)
    NOTIFY_ADMIN_EMAIL: Optional[str] = Field(default=None)
    EMAIL_ENABLED: bool = Field(default=False)

    # Alert thresholds
    ALERT_AT_RISK_FRACTION: float = Field(
        default=0.75, gt=0, lt=1,
        description="Share of the SLA used before a request is flagged as at risk",
    )
    AUTO_SCAN_INTERVAL_MINUTES: int = Field(default=30, description="Background scan interval")

    # Values that have been published in this repository, so anyone can sign tokens with them
    _PUBLIC_SECRET_KEYS: ClassVar[frozenset] = frozenset({
        "your-secret-key-change-this-in-production",
        "your-secret-key-here-change-in-production",
        "replace-with-a-generated-secret-key",
    })

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:
        hint = 'generate one with: python -c "import secrets;print(secrets.token_hex(32))"'
        if value in cls._PUBLIC_SECRET_KEYS:
            raise ValueError(f"SECRET_KEY is a public placeholder value; {hint}")
        if len(value) < 32:
            raise ValueError(f"SECRET_KEY must be at least 32 characters; {hint}")
        return value

    @model_validator(mode="before")
    @classmethod
    def ignore_removed_settings(cls, data):
        """A .env written for an older version must not stop the app starting."""
        if isinstance(data, dict) and data.pop("DELAY_RISK_THRESHOLD", None) is not None:
            logging.getLogger(__name__).warning(
                "DELAY_RISK_THRESHOLD is no longer used and was ignored; remove it from .env. "
                "Alerts are now configured with ALERT_AT_RISK_FRACTION."
            )
        return data

    # hide_input_in_errors: a rejected value must never appear in the error message
    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=True,
        hide_input_in_errors=True,
    )


# Create global settings instance
settings = Settings()
