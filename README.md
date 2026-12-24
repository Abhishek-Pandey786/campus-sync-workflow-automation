# CampusSync: Intelligent Workflow Automation System

> Academic Service Request Workflow Automation with ML-based Delay Prediction

**Live demo:** https://campussync-nu.vercel.app/

The first load can take about a minute because the free server sleeps when it is idle.

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-%23F7931E.svg?style=for-the-badge&logo=scikit-learn&logoColor=white)
![Docker](https://img.shields.io/badge/docker-%230db7ed.svg?style=for-the-badge&logo=docker&logoColor=white)

## Project Overview

The Intelligent Workflow Automation System is a full-stack platform for academic service requests (certificates, hostel issues, transcripts and so on). Students submit and track requests; administrators move them through six stages. It includes a prototype delay classifier trained on synthetic data, with optional Gemini-written explanations.

## Architecture Diagram

```mermaid
graph TD
    A[React Frontend] -->|REST API| B[FastAPI Backend]
    B --> C[(PostgreSQL Database)]
    B --> D[ML Prediction Service<br/>scikit-learn]
    B -.->|optional| E[Google Gemini API]
```

## Key Features

* **ML delay prediction (prototype)** — a scikit-learn classifier served by `/predict/delay`, trained offline on synthetic data. See the caveat under [ML Pipeline](#ml-pipeline).
* **Explanations** — predictions are explained by Google Gemini when `GEMINI_API_KEY` is set and the call succeeds; otherwise by templated fallback text. The model name comes from `GEMINI_MODEL`.
* **Workflow tracking** — six request stages, with each change written to the `workflow_logs` and `stage_transitions` tables. Deleting a request also deletes its log and transition history and its stored predictions.
* **Alerts** — lists active requests that have used 75% of their SLA (`ALERT_AT_RISK_FRACTION`) as *at risk*, and 100% or more as *breached*, counting calendar hours since creation. Admins trigger the scan and can escalate; email is sent only when SMTP is configured (mock mode otherwise). The Alerts page is admin-only; students can get alerts for their own requests only through `GET /alerts`.
* **Access control** — student and admin roles via JWT, with bcrypt password hashing. Public routes: `/auth/register`, `/auth/login`, `/predict/health`, `/predict/model-info`, `/` and `/health`.
* **Docker Compose** — containers for the Vite dev server, the FastAPI backend and PostgreSQL 15.

## Tech Stack

| Category | Technology |
|---|---|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router DOM, Recharts, Axios |
| **Backend** | FastAPI, Uvicorn, Python 3 |
| **Database** | PostgreSQL 15, SQLAlchemy 2.0 |
| **Machine Learning** | scikit-learn, Pandas, NumPy, joblib |
| **AI Integration** | Google Gemini via `google-genai` (optional) |
| **Security** | python-jose (JWT), passlib (bcrypt) |
| **DevOps** | Docker, Docker Compose |

## Project Structure

```text
campus-sync-workflow-automation/
├── backend/                  # FastAPI Application
│   ├── api/                  # API routers (auth, requests, workflows, predictions, alerts)
│   ├── core/                 # Configuration and dependencies
│   ├── db/                   # SQLAlchemy models and database setup
│   ├── ml/                   # ML models, data, and training reports
│   ├── schemas/              # Pydantic validation schemas
│   ├── services/             # LLM, alerts and email
│   └── main.py               # Application entry point
├── frontend/                 # React Application
│   ├── src/
│   │   ├── api/              # Axios API client setup
│   │   ├── components/       # Reusable UI components
│   │   ├── context/          # React context providers
│   │   └── pages/            # Application views/routes
│   ├── package.json          # Node dependencies
│   └── vite.config.js        # Vite bundler configuration
├── docker/                   # Dockerfiles for frontend and backend
└── docker-compose.yml        # Multi-container orchestration
```

## API Reference

32 endpoints across five routers, plus `/` and `/health` (34 in total). "Yes" means a valid token is required.

### Authentication (`/auth`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| POST | `/auth/register` | Register a new user | No |
| POST | `/auth/login` | Authenticate and retrieve JWT | No |
| GET | `/auth/me` | Get current authenticated user details | Yes |
| PUT | `/auth/me` | Update current user details | Yes |
| POST | `/auth/change-password` | Change user password | Yes |
| POST | `/auth/logout` | Log out (the client discards the token) | Yes |
| GET | `/auth/client-ip` | The address rate limits see (Admin only) | Yes |
| GET | `/auth/users` | List all users (Admin only) | Yes |
| GET | `/auth/users/{user_id}` | Get one user (Admin only) | Yes |
| PUT | `/auth/users/{user_id}/activate` | Activate a user account | Yes |
| PUT | `/auth/users/{user_id}/deactivate`| Deactivate a user account | Yes |

### Service Requests (`/requests`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| POST | `/requests/` | Create a new service request | Yes |
| GET | `/requests/` | List requests for user/admin | Yes |
| GET | `/requests/statistics` | System-wide request statistics (Admin only) | Yes |
| GET | `/requests/{request_id}` | Get specific request details | Yes |
| PUT | `/requests/{request_id}` | Update request details | Yes |
| DELETE | `/requests/{request_id}` | Delete a request with its logs, transitions and predictions | Yes |

### Workflows (`/workflows`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| POST | `/workflows/{request_id}/assign` | Assign request to an admin (Admin only) | Yes |
| POST | `/workflows/{request_id}/advance` | Advance to the next stage (Admin only) | Yes |
| POST | `/workflows/{request_id}/reject` | Reject the request (Admin only) | Yes |
| POST | `/workflows/{request_id}/logs` | Add a log entry (Admin only) | Yes |
| GET | `/workflows/{request_id}/logs` | List workflow log entries | Yes |
| GET | `/workflows/{request_id}/timeline`| Get visual timeline data for request | Yes |
| GET | `/workflows/{request_id}/transitions`| Get raw stage transition metrics | Yes |

### ML Predictions (`/predict`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| POST | `/predict/delay` | Predict SLA delay probability for a request | Yes |
| POST | `/predict/batch` | Batch delay prediction for multiple requests | Yes |
| POST | `/predict/retrain` | Trigger retraining of ML models (Admin only) | Yes |
| GET | `/predict/model-info` | Metadata about the currently loaded ML model | No |
| GET | `/predict/health` | Health check for prediction service | No |

### Alerts (`/alerts`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| GET | `/alerts` | At-risk and breached requests (students: own; admins: all) | Yes |
| POST | `/alerts/scan` | Run an SLA scan (Admin only) | Yes |
| POST | `/alerts/{request_id}/escalate` | Escalate a request (Admin only) | Yes |

### Health

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| GET | `/` | Service status | No |
| GET | `/health` | Health check | No |

## Database Schema

| Table Name | Key Columns | Relationships |
|---|---|---|
| **users** | `id`, `email`, `username`, `hashed_password`, `role` | 1:M with `service_requests` |
| **service_requests** | `id`, `request_number`, `request_type`, `status`, `current_stage`, `priority` | M:1 with `users` (student & admin) |
| **workflow_logs** | `id`, `stage`, `action`, `handler_workload`, `processing_duration` | M:1 with `service_requests` & `users` |
| **stage_transitions** | `id`, `from_stage`, `to_stage`, `transition_duration`, `time_of_day`, `day_of_week` | M:1 with `service_requests` |
| **ml_predictions** | `id`, `prediction_type`, `predicted_label`, `confidence_score`, `model_version` | M:1 with `service_requests` |

## ML Pipeline

* **Task Definition**: Binary Classification (Predicting if a service request will breach its SLA deadline).
* **Input Features**: 19 features: request type, priority, submission hour and weekday (with derived flags), handler workload, SLA hours, the five stage durations, their sum, and the final stage.
* **Models**: `scripts/train_models.py` defines five (Logistic Regression, Random Forest, Gradient Boosting, SVM, MLP). The committed training report and model files cover three (the first three).
* **Evaluation Metrics**: Accuracy, Precision, Recall, F1 Score, ROC-AUC.
* **Results** (offline, synthetic data, leaked features):

> **Read this before the numbers.** Prototype trained on 1,200 synthetic requests. The offline test figures (accuracy 98.68%, F1 0.976) are inflated by target leakage: the label is total duration > SLA, and the features include SLA hours, the stage durations and their sum; handler workload was also generated from the outcome. They are not production performance and do not show that delays can be predicted at submission time.

| Model | Accuracy | F1 Score | ROC-AUC |
|---|---|---|---|
| **Logistic Regression** | 98.68% | 0.9756 | 0.9995 |
| Random Forest | 98.68% | 0.9752 | 0.9977 |
| Gradient Boosting | 98.25% | 0.9667 | 0.9573 |

*Logistic Regression is the deployed model (highest F1 in the report).* Retraining is a manual admin endpoint, `/predict/retrain`. It reads `data/raw/` relative to the backend working directory, which `docker-compose.yml` does not mount (only `./backend:/app`), so it cannot find the dataset in the Docker setup. To retrain, run `python scripts/train_models.py` from the project root; this overwrites the committed model files.

## Environment Variables

| Variable | Description | Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/db` |
| `ENVIRONMENT` | Deployment environment | `development` |
| `SECRET_KEY` | **Required.** JWT signing key, at least 32 characters; the app refuses to start with a placeholder | output of `python -c "import secrets;print(secrets.token_hex(32))"` |
| `ALGORITHM` | JWT signing algorithm | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token expiration time | `30` |
| `ALLOWED_ORIGINS` | CORS origins | `http://localhost:5173` |
| `ML_MODEL_PATH` | Path to saved ML artifacts | `./ml/models/` |
| `TRUSTED_PROXY_HOPS` | Proxies in front of the app that append to `X-Forwarded-For`; `0` ignores the header. Start uvicorn with `--no-proxy-headers` when hosted | `0` |
| `RATE_LIMIT_LOGIN_PER_MINUTE` | Login attempts per IP | `20` |
| `RATE_LIMIT_LOGIN_ACCOUNT_PER_15_MIN` | Failed logins per account | `10` |
| `RATE_LIMIT_REGISTER_PER_HOUR` | Sign-ups per IP | `20` |
| `RATE_LIMIT_PASSWORD_PER_15_MIN` | Password change attempts per user | `5` |
| `RATE_LIMIT_PREDICT_PER_MINUTE` | Predictions per user; each batch item counts | `60` |
| `GEMINI_CALLS_PER_USER_PER_HOUR` | Gemini calls per user; after that the built-in text is used | `20` |
| `GEMINI_CALLS_PER_DAY` | Gemini calls for all users together | `200` |
| `FRONTEND_URL` | Web app address used in email links | `http://localhost:5173` |
| `ALERT_AT_RISK_FRACTION` | Share of the SLA used before a request is flagged as at risk (between 0 and 1) | `0.75` |
| `GEMINI_API_KEY` | Optional Google Gemini API key | `<your-key>` |
| `GEMINI_MODEL` | Gemini model for explanations; set one your key can use | default in `core/config.py` |
| `LLM_TIMEOUT_SECONDS` | longest wait for Gemini before the fallback text is used | `12` |
| `ADMIN_EMAIL` | Email used by `create_admin.py` | `admin@example.com` |
| `ADMIN_PASSWORD` | Password used by `create_admin.py` (choose your own) | `<your-admin-password>` |
| `VITE_API_URL` | Frontend API base URL | `http://localhost:8000` |
| `POSTGRES_HOST_PORT` | Host port for PostgreSQL in Docker Compose | `5432` |

## Getting Started

### Prerequisites
* Docker with Docker Compose (recommended), or Python 3.11+, Node.js 18+ and PostgreSQL 15+ for a local setup

### Run with Docker Compose

```bash
git clone https://github.com/Abhishek-Pandey786/campus-sync-workflow-automation.git
cd campus-sync-workflow-automation

# 1. Create the backend settings file BEFORE starting anything
cp backend/.env.example backend/.env

# 2. In backend/.env set SECRET_KEY (required) to the output of:
python -c "import secrets;print(secrets.token_hex(32))"
#    and optionally set GEMINI_API_KEY

# 3. Start
docker compose up --build -d
```

Compose does not pass `backend/.env` through `env_file`; the backend reads it through the `./backend:/app` bind mount. Without a valid `SECRET_KEY` the backend refuses to start. `DATABASE_URL` is set by `docker-compose.yml` and overrides the value in the file.

* Frontend: `http://localhost:5173`
* Backend API: `http://localhost:8000` (Swagger UI at `/docs`)
* PostgreSQL: port 5432. If it is taken, set `POSTGRES_HOST_PORT`, for example `POSTGRES_HOST_PORT=5433 docker compose up -d`.

Tables are created when the backend starts (SQLAlchemy `create_all`). There are no migrations.

### Creating the first admin

Public registration always creates a student. Create an admin with `backend/create_admin.py`, which reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` (optionally `ADMIN_USERNAME`, `ADMIN_FULL_NAME`) from the environment. It is safe to run again, and promotes an existing account with the same email.

```bash
# Docker Compose (export the two variables in your shell first)
docker compose exec -e ADMIN_EMAIL -e ADMIN_PASSWORD backend python create_admin.py

# Local backend (from the backend directory, with the two variables set)
python create_admin.py
```

The password needs at least 8 characters with an uppercase letter, a lowercase letter and a digit. Older versions of this repository shipped a default admin password; it is in git history, so treat it as public and never reuse it.

### Demo data (optional)

`scripts/seed_data.py` adds demo users and requests. Set `SEED_ADMIN_PASSWORD` and `SEED_STUDENT_PASSWORD` in your shell to be able to log in as them; if unset, random passwords are used and never printed. If the database already has data it asks before **deleting all of it**.

```bash
# Docker Compose (from the project root)
docker compose run --rm -v ./scripts:/seed:ro -e SEED_ADMIN_PASSWORD -e SEED_STUDENT_PASSWORD -e SEED_ADMIN_EMAIL -e SEED_STUDENT_EMAIL backend python /seed/seed_data.py

# Git Bash on Windows: stop it rewriting the /seed paths
MSYS_NO_PATHCONV=1 docker compose run --rm -v ./scripts:/seed:ro -e SEED_ADMIN_PASSWORD -e SEED_STUDENT_PASSWORD -e SEED_ADMIN_EMAIL -e SEED_STUDENT_EMAIL backend python /seed/seed_data.py

# Local
cd backend && python ../scripts/seed_data.py
```

Set `SEED_ADMIN_EMAIL` and `SEED_STUDENT_EMAIL` to choose the email of the first admin and student; otherwise the script uses neutral `example.com` addresses.

### Local setup without Docker

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt   # runtime only: requirements.txt
cp .env.example .env               # set SECRET_KEY and DATABASE_URL
uvicorn main:app --reload --port 8000

# in a second terminal
cd frontend
npm install
npm run dev
```

Run backend commands from `backend/`, so that `.env` is found.

### Running tests

```bash
cd backend
pytest
```

Tests use a temporary SQLite database and a throwaway key, so they need no `.env` and do not touch PostgreSQL. SQLite does not reproduce every PostgreSQL behaviour.

## Screenshots / Demo

*(Add screenshots of the dashboard, request timeline, and LLM explanation interface here)*

## Known Limitations

* Prototype trained on 1,200 synthetic requests. The offline test figures (accuracy 98.68%, F1 0.976) are inflated by target leakage: the label is total duration > SLA, and the features include SLA hours, the stage durations and their sum; handler workload was also generated from the outcome. They are not production performance and do not show that delays can be predicted at submission time.
* Rate limits cover login, sign-up, password change, predictions and Gemini calls only. They are held in memory, so they reset on restart and are not shared between instances; set a quota on the Gemini key as well. Someone who knows an email address can lock that account's login for 15 minutes.
* Prediction needs stage durations that are only known after the work has happened.
* Alerts count calendar hours since creation: weekends and time waiting on the student count against the SLA. Every scan emails every current alert again.
* Deleting a request removes its history; there is no soft delete.
* There are no database migrations.
* `/predict/retrain` cannot find its dataset in the Docker setup.
* The frontend dashboard is not yet fully optimized for mobile viewports below 375px wide.
* Fallback mechanisms for LLM features return static text rather than trying another model when the Gemini call fails.

## Future Improvements

* Integrate Redis caching for frequently accessed metrics (e.g., `/requests/statistics`) to reduce database load.
* Extend the `pytest` suite to run against PostgreSQL and cover the ML feature pipeline.
* Implement WebSocket support for real-time workflow status updates on the frontend.
* Add proper CI/CD pipelines (GitHub Actions) for automated testing and deployment to cloud providers (e.g., Render, Railway, AWS).
* Establish a periodic cron job to automatically retrain the ML model on new data, rather than requiring manual admin triggers.

## Author

**Abhishek Pandey**  
Software Engineer | Open Source Maintainer  
[GitHub Profile](https://github.com/Abhishek-Pandey786)
