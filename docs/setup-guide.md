# Setup Guide - Intelligent Workflow Automation System

The full instructions are in the [root README](../README.md#getting-started): Docker Compose setup, creating the first admin, demo data, local setup and tests.

## Checklist for a fresh clone (Docker)

1. `cp backend/.env.example backend/.env`
2. Set `SECRET_KEY` in that file (`python -c "import secrets;print(secrets.token_hex(32))"`). Optionally set `GEMINI_API_KEY`.
3. `docker compose up --build -d`
4. Check `http://localhost:8000/health` and open `http://localhost:5173`.
5. Create an admin with `create_admin.py`, or load demo data with `scripts/seed_data.py`.

Tables are created when the backend starts (`create_all`); there is no migration step.

## Common issues

| Problem | Fix |
|---|---|
| Backend exits with a `SECRET_KEY` error | Set a generated value in `backend/.env` |
| Port 5432 is taken | `POSTGRES_HOST_PORT=5433 docker compose up -d` |
| Container will not start | `docker compose logs backend` |
| A model column or table change is not applied | `create_all` does not alter existing tables; change them by hand |
