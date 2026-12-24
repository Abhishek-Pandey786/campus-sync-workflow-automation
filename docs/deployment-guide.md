# Deployment Guide
## CampusSync — Intelligent Workflow Automation System

Two setups: Docker Compose on your own machine, and a hosted setup with Postgres on Neon, the backend on Render and the frontend on Vercel. The hosted steps have not yet been run end to end.

## Local: Docker Compose

Follow [Getting Started in the root README](../README.md#getting-started). Compose runs three services:

| Service | What runs | Port |
|---|---|---|
| `postgres` | PostgreSQL 15 | `POSTGRES_HOST_PORT`, default 5432 |
| `backend` | uvicorn with auto-reload | 8000 |
| `frontend` | Vite dev server | 5173 |

The backend reads `backend/.env` through the `./backend:/app` bind mount. `docker-compose.yml` sets `DATABASE_URL` and `DEBUG`, which override the file.

This setup is for development only. It has a fixed database password, auto-reload and SQL logging.

`docker/Dockerfile.frontend` also has an nginx stage that Compose does not use. It would not build as it is: `nginx.conf` is in `docker/`, outside the `./frontend` build context.

Stop with `docker compose down`. Adding `-v` also deletes the database volume and everything in it.

## Hosted: before you start

- Generate a new `SECRET_KEY`: `python -c "import secrets;print(secrets.token_hex(32))"`.
- Choose a new admin password and create a new Gemini key. Do not reuse anything that has appeared in this repository or its history.
- Enter secrets in each service's dashboard. Do not commit them.

## Environment variables

Names only. See the [root README](../README.md#environment-variables) for what each one does.

**Render, required**

- `DATABASE_URL`
- `SECRET_KEY`
- `ALLOWED_ORIGINS`
- `PYTHON_VERSION`

**Render, set as needed**

- `TRUSTED_PROXY_HOPS` (step 5)
- `FRONTEND_URL` (used in email links)
- `GEMINI_API_KEY`, `GEMINI_MODEL`, `LLM_TIMEOUT_SECONDS`
- `GEMINI_CALLS_PER_USER_PER_HOUR`, `GEMINI_CALLS_PER_DAY`
- `RATE_LIMIT_LOGIN_PER_MINUTE`, `RATE_LIMIT_LOGIN_ACCOUNT_PER_15_MIN`, `RATE_LIMIT_REGISTER_PER_HOUR`, `RATE_LIMIT_PASSWORD_PER_15_MIN`, `RATE_LIMIT_PREDICT_PER_MINUTE`
- `ALERT_AT_RISK_FRACTION`, `ACCESS_TOKEN_EXPIRE_MINUTES`

Leave `DEBUG` unset: it is off by default. Email is off unless `EMAIL_ENABLED`, `SMTP_USER` and `SMTP_PASSWORD` are set, and Render's free tier blocks SMTP ports anyway.

**Vercel, required**

- `VITE_API_URL`

**Creating the admin (your own machine)**

- `DATABASE_URL`, `SECRET_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
- Optional: `ADMIN_USERNAME`, `ADMIN_FULL_NAME`

## Step 1: Neon

1. Create a project, in a region close to the one you will use on Render.
2. Open **Connect** and copy the connection string. It must start with `postgresql://`; keep its SSL parameters.

Tables are created when the backend first starts. There are no migrations, so a later change to an existing table has to be applied by hand.

## Step 2: Render (backend)

Create a **Web Service** from the repository.

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn main:app --host 0.0.0.0 --port $PORT --no-proxy-headers` |
| Health Check Path | `/` |

- Set `PYTHON_VERSION` to a full 3.11 release number. The pinned packages have no builds for Render's newer default. The `.python-version` file at the repository root asks for the same version.
- Keep `--no-proxy-headers`. Render sets `FORWARDED_ALLOW_IPS=*`, and without the flag uvicorn takes the client address from a header the client can forge, which defeats the per-IP rate limits.
- Keep one worker: rate limit counters are held in each process.
- Do not use `/health` as the health check path. It queries the database, so polling it keeps a free Neon database awake.

Then open `/health` on the service's address. It should report the database as `connected`; it returns `503` if not.

## Step 3: create the admin

The free tier has no shell, so run this from your own machine, against the Neon database:

1. In `backend/`, install the packages: `pip install -r requirements.txt`.
2. In the same terminal, set `DATABASE_URL` (the Neon string), `SECRET_KEY`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
3. Run `python create_admin.py`.
4. Close the terminal, so the values do not stay set.

Variables set in the terminal take priority over `backend/.env`. `ADMIN_EMAIL` and `ADMIN_PASSWORD` are read from the terminal only, not from that file.

## Step 4: Vercel (frontend)

1. Import the repository and set **Root Directory** to `frontend`. The framework preset is Vite.
2. Set `VITE_API_URL` to the Render service's address. Without it, the site calls `localhost`.
3. Deploy. `VITE_API_URL` is built into the files, so redeploy after changing it.

`frontend/vercel.json` serves `index.html` for every route, so reloading a page such as `/requests` works.

## Step 5: connect and check

1. On Render, set `ALLOWED_ORIGINS` to the Vercel address (several are separated by commas), and `FRONTEND_URL` to the same address. Preview deployments have other addresses and are not allowed unless listed.
2. Set `TRUSTED_PROXY_HOPS`. With `0`, everyone behind Render's proxy shares one per-IP limit. Render does not document its forwarding headers, so call `GET /auth/client-ip` with an admin token, once normally and once with a made-up `X-Forwarded-For`. Choose the value for which `limited_by` is your real public address both times.
3. Sign in as the admin, reload `/requests`, create a student account, and run one prediction.

## Limits to expect on free tiers

- Render sleeps an idle service; the first request afterwards is slow.
- Rate limit counters reset on every restart, including the daily Gemini cap. Set a quota on the Gemini key too.
- There are no backups or migrations in this project.

## ML models

Trained model files are committed in `backend/ml/models/`. Running `python scripts/train_models.py` from the project root overwrites them. The `/predict/retrain` endpoint cannot find `data/raw/` in Docker or on Render.

## Troubleshooting

- **Predictions fail:** check `GET /predict/health` and that the `.pkl` files exist in `backend/ml/models/`.
- **Predictions are slow:** Gemini is slow or unavailable. After `LLM_TIMEOUT_SECONDS` the built-in text is used.
- **The hosted site cannot reach the API:** check `VITE_API_URL` on Vercel and `ALLOWED_ORIGINS` on Render.
- **Frontend will not compile:** run `npm ci` in `frontend/`.
- **Local database errors:** check `docker compose logs postgres`.
