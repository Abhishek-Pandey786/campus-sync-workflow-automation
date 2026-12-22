# Deployment Guide
## CampusSync — Intelligent Workflow Automation System

This project is set up for local development. There is no hardened production deployment.

## Docker Compose

Follow [Getting Started in the root README](../README.md#getting-started). Compose runs three services:

| Service | What runs | Port |
|---|---|---|
| `postgres` | PostgreSQL 15 | `POSTGRES_HOST_PORT`, default 5432 |
| `backend` | uvicorn with auto-reload | 8000 |
| `frontend` | Vite dev server | 5173 |

The backend reads `backend/.env` through the `./backend:/app` bind mount. `docker-compose.yml` sets `DATABASE_URL`, which overrides the file.

`docker/Dockerfile.frontend` also has an nginx stage, but Compose does not use it and the `nginx.conf` it expects is not in the repository.

Stop with `docker compose down`. Adding `-v` also deletes the database volume and everything in it.

## Before any real deployment

- Change the database credentials in `docker-compose.yml`.
- Turn off `DEBUG` and auto-reload, and pass secrets as environment variables rather than through a bind mount.
- Add rate limiting, HTTPS, database migrations and backups.

## ML models

Trained model files are committed in `backend/ml/models/`. Running `python scripts/train_models.py` from the project root overwrites them. The `/predict/retrain` endpoint cannot find `data/raw/` in the Docker setup.

## Troubleshooting

- **Predictions fail:** check `GET /predict/health` and that the `.pkl` files exist in `backend/ml/models/`.
- **Frontend will not compile:** run `npm ci` in `frontend/`.
- **Database errors:** check `docker compose logs postgres`.
