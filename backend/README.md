# Backend — FastAPI Application

## Directory Structure

```
backend/
├── main.py             # FastAPI app, CORS, router registration
├── create_admin.py     # Create or promote an admin account
├── requirements.txt     # runtime
├── requirements-dev.txt # runtime + tests and tooling
├── api/                # auth, requests, workflows, predictions, alerts
├── core/               # config, security (JWT, bcrypt), dependencies, time helpers
├── db/                 # SQLAlchemy models and session
├── schemas/            # Pydantic request/response schemas
├── services/           # alerts, email notifications, Gemini explanations
├── ml/                 # model files and training report
└── tests/              # pytest suite (temporary SQLite database)
```

## Setup

See [Getting Started in the root README](../README.md#getting-started). `SECRET_KEY` is required.

## API Documentation

Once running: Swagger UI at http://localhost:8000/docs, ReDoc at http://localhost:8000/redoc.

## Endpoints Summary

| Category    | Count | Prefix       |
| ----------- | ----- | ------------ |
| Auth        | 10    | `/auth`      |
| Requests    | 6     | `/requests`  |
| Workflows   | 7     | `/workflows` |
| Predictions | 5     | `/predict`   |
| Alerts      | 3     | `/alerts`    |
| Health      | 2     | `/`, `/health` |

31 endpoints across five routers, 33 including the two health routes.

## Notes

- Tables are created at startup (`create_all`); there are no migrations.
- Alerts: SLA time-elapsed rule, admin-triggered scan and escalation; email only when SMTP is configured (mock mode otherwise).
- ML pipeline: prototype on synthetic data (see the metric caveat in the root README).
