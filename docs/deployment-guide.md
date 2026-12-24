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

## Hosted backend (Render)

- Root Directory `backend`, start command:
  `uvicorn main:app --host 0.0.0.0 --port $PORT --no-proxy-headers`
- `--no-proxy-headers` matters: Render sets `FORWARDED_ALLOW_IPS=*`, and without the flag uvicorn takes the client address from a header the client can forge, which defeats the per-IP rate limits.
- Keep one worker: rate limit counters are per process.
- `TRUSTED_PROXY_HOPS`: with `0`, everyone behind the host's proxy shares one per-IP limit. Render does not document its forwarding headers, so after deploying, call `GET /auth/client-ip` as an admin, once normally and once with a made-up `X-Forwarded-For`. Set the value so that `limited_by` is your real public address both times.
- Set Render's health check path to `/`. `/health` queries the database, so polling it keeps a free Neon database awake.
- The free tier has no shell, so create the admin from your own machine: in `backend/`, set `DATABASE_URL` to the Neon string, plus `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then run `python create_admin.py`.

## ML models

Trained model files are committed in `backend/ml/models/`. Running `python scripts/train_models.py` from the project root overwrites them. The `/predict/retrain` endpoint cannot find `data/raw/` in the Docker setup.

## Troubleshooting

- **Predictions fail:** check `GET /predict/health` and that the `.pkl` files exist in `backend/ml/models/`.
- **Frontend will not compile:** run `npm ci` in `frontend/`.
- **Database errors:** check `docker compose logs postgres`.
