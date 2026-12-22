# Intelligent Workflow Automation System

> Academic Service Request Workflow Automation with ML-based Delay Prediction

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-%23F7931E.svg?style=for-the-badge&logo=scikit-learn&logoColor=white)
![Docker](https://img.shields.io/badge/docker-%230db7ed.svg?style=for-the-badge&logo=docker&logoColor=white)

## Project Overview

The Intelligent Workflow Automation System is a full-stack platform designed to manage and optimize academic service requests (e.g., certificates, hostel issues, transcripts). It serves university students and administrators, digitizing traditional paper-based workflows into trackable digital stages. What makes this project technically interesting is the integration of a Machine Learning pipeline to predict SLA delays based on historical workflow data and workload, complemented by an LLM-driven explainer utilizing the Gemini 2.0 Flash API to generate human-readable insights. The system orchestrates over 30 RESTful endpoints, handles automated ML model retraining, and scales seamlessly with Docker.

## Architecture Diagram

```mermaid
graph TD
    A[React Frontend] -->|REST API| B[FastAPI Backend]
    B --> C[(PostgreSQL Database)]
    B --> D[ML Prediction Service<br/>scikit-learn]
    B --> E[Google Gemini 2.0 Flash API]
```

## Key Features

* **ML Delay Prediction** — Binary classification pipeline using 5 scikit-learn models (Logistic Regression, Random Forest, Gradient Boosting, SVM, MLP) trained on workflow duration data; the best model is selected based on F1 score and served via the `/predict/delay` endpoint.
* **LLM-Powered Insights** — Integrates with Google's Gemini 2.0 Flash API to autogenerate student-friendly explanations for predicted delays, intelligent request classification from free-text descriptions, and automated status update emails.
* **Granular Workflow Tracking** — Detailed tracking of 6 distinct service request stages, automatically logging handler workload, transition times, and stage durations to a dedicated `workflow_logs` table for compliance and future ML feature engineering.
* **Containerized Deployment** — Orchestrated via Docker Compose with dedicated containers for the Vite frontend, FastAPI backend, and PostgreSQL 15 database, ensuring environment consistency.
* **Role-Based Access Control (RBAC)** — Secure authentication using JWT and bcrypt, enforcing distinct authorization scopes between `student` and `admin` roles across all backend routes.

## Tech Stack

| Category | Technology |
|---|---|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router DOM, Recharts, Axios |
| **Backend** | FastAPI, Uvicorn, Python 3 |
| **Database** | PostgreSQL 15, SQLAlchemy 2.0, Alembic |
| **Machine Learning** | scikit-learn, Pandas, NumPy, joblib |
| **AI Integration** | Google Generative AI (Gemini 2.0 Flash) |
| **Security** | python-jose (JWT), passlib (bcrypt) |
| **DevOps** | Docker, Docker Compose |

## Project Structure

```text
WorkFlow-Automation/
├── backend/                  # FastAPI Application
│   ├── alembic/              # Database migrations
│   ├── api/                  # API routers (auth, requests, workflows, predictions, alerts)
│   ├── core/                 # Configuration and dependencies
│   ├── db/                   # SQLAlchemy models and database setup
│   ├── ml/                   # ML models, data, and training reports
│   ├── schemas/              # Pydantic validation schemas
│   ├── services/             # External services (LLM integration)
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

### Authentication (`/auth`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| POST | `/auth/register` | Register a new user | No |
| POST | `/auth/login` | Authenticate and retrieve JWT | No |
| GET | `/auth/me` | Get current authenticated user details | Yes |
| PUT | `/auth/me` | Update current user details | Yes |
| POST | `/auth/change-password` | Change user password | Yes |
| POST | `/auth/logout` | Invalidate current session | Yes |
| GET | `/auth/users` | List all users (Admin only) | Yes |
| PUT | `/auth/users/{user_id}/activate` | Activate a user account | Yes |
| PUT | `/auth/users/{user_id}/deactivate`| Deactivate a user account | Yes |

### Service Requests (`/requests`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| POST | `/requests/` | Create a new service request | Yes |
| GET | `/requests/` | List requests for user/admin | Yes |
| GET | `/requests/statistics` | Fetch system-wide request statistics | Yes |
| GET | `/requests/{request_id}` | Get specific request details | Yes |
| PUT | `/requests/{request_id}` | Update request details | Yes |
| DELETE | `/requests/{request_id}` | Delete a request | Yes |

### Workflows (`/workflows`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| POST | `/workflows/{request_id}/assign` | Assign request to an admin | Yes |
| POST | `/workflows/{request_id}/advance`| Advance request to next workflow stage | Yes |
| POST | `/workflows/{request_id}/reject` | Reject request at current stage | Yes |
| GET | `/workflows/{request_id}/logs` | Retrieve all workflow audit logs | Yes |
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
| GET | `/alerts` | Get all active system alerts | Yes |
| POST | `/alerts/scan` | Trigger a manual SLA alert scan | Yes |
| POST | `/alerts/{request_id}/escalate` | Escalate a delayed request | Yes |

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
* **Input Features**: 19 engineered features including `request_type_encoded`, `priority`, `created_hour`, `is_weekend`, `is_peak_hour`, `handler_workload`, `sla_hours`, `stage_durations` (created, assigned, verified, approved, processed), and `total_stage_time`.
* **Models Evaluated**: Logistic Regression, Random Forest, Gradient Boosting, Support Vector Machine (SVM), and Multi-Layer Perceptron (Neural Network).
* **Evaluation Metrics**: Accuracy, Precision, Recall, F1 Score, ROC-AUC.
* **Results** (offline, synthetic data, leaked features):

> **Read this before the numbers.** Prototype trained on 1,200 synthetic requests. The offline test figures (accuracy 98.68%, F1 0.976) are inflated by target leakage: the label is total duration > SLA, and the features include SLA hours, the stage durations and their sum; handler workload was also generated from the outcome. They are not production performance and do not show that delays can be predicted at submission time.

| Model | Accuracy | F1 Score | ROC-AUC |
|---|---|---|---|
| **Logistic Regression** | 98.68% | 0.9756 | 0.9995 |
| Random Forest | 98.68% | 0.9752 | 0.9977 |
| Gradient Boosting | 98.25% | 0.9667 | 0.9573 |

*The Logistic Regression model was selected for deployment based on the highest F1 Score. The system includes an automated retraining mechanism triggered via the `/predict/retrain` endpoint.*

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
| `GEMINI_API_KEY` | Google Gemini API Key | `AIzaSy...` |
| `GEMINI_MODEL` | Gemini model used for explanations | `gemini-2.0-flash` |
| `ADMIN_EMAIL` | Email used by `create_admin.py` | `admin@example.com` |
| `ADMIN_PASSWORD` | Password used by `create_admin.py` (choose your own) | `<your-admin-password>` |
| `VITE_API_URL` | Frontend API Base URL | `http://localhost:8000` |

## Getting Started

### Prerequisites
* Python 3.10+
* Node.js 18+
* PostgreSQL 15+
* (Optional) Docker and Docker Compose

### Installation

**1. Clone the repository**
```bash
git clone https://github.com/your-username/WorkFlow-Automation.git
cd WorkFlow-Automation
```

**2. Backend Setup**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env       # Edit the variables inside .env
# Required: set SECRET_KEY in .env to the output of this command
python -c "import secrets;print(secrets.token_hex(32))"
alembic upgrade head       # Run database migrations
```

**3. Frontend Setup**
```bash
cd ../frontend
npm install
```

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
docker compose run --rm -v ./scripts:/seed:ro -e SEED_ADMIN_PASSWORD -e SEED_STUDENT_PASSWORD backend python /seed/seed_data.py

# Local
cd backend && python ../scripts/seed_data.py
```

### Running Locally

**Start the Backend (FastAPI):**
```bash
cd backend
uvicorn main:app --reload --port 8000
```

**Start the Frontend (React/Vite):**
```bash
cd frontend
npm run dev
```

## Docker Setup

To deploy the entire application (PostgreSQL, Backend, Frontend) via Docker Compose:

```bash
docker-compose up --build -d
```
The application will be available at:
* Frontend: `http://localhost:5173`
* Backend API: `http://localhost:8000`
* API Documentation: `http://localhost:8000/docs`

## Screenshots / Demo

*(Add screenshots of the dashboard, request timeline, and LLM explanation interface here)*

## Known Limitations

* Prototype trained on 1,200 synthetic requests. The offline test figures (accuracy 98.68%, F1 0.976) are inflated by target leakage: the label is total duration > SLA, and the features include SLA hours, the stage durations and their sum; handler workload was also generated from the outcome. They are not production performance and do not show that delays can be predicted at submission time.
* No rate limiting is currently implemented on the API endpoints, making it susceptible to brute force or DoS if exposed publicly without an API gateway.
* The ML feature engineering relies on SLA utilization formulas that expect `total_stage_time` and `sla_hours` to be strictly populated; missing values are filled with zeroes which can skew predictions.
* The frontend dashboard is not yet fully optimized for mobile viewports below 375px wide.
* Fallback mechanisms for LLM features return static text rather than attempting an alternative model when the Gemini API is unavailable or rate-limited.

## Future Improvements

* Integrate Redis caching for frequently accessed metrics (e.g., `/requests/statistics`) to reduce database load.
* Add comprehensive unit and integration tests using `pytest` for core API endpoints and ML feature pipelines.
* Implement WebSocket support for real-time workflow status updates on the frontend instead of relying on polling.
* Add proper CI/CD pipelines (GitHub Actions) for automated testing and deployment to cloud providers (e.g., Render, Railway, AWS).
* Establish a periodic cron job to automatically retrain the ML model on new data, rather than requiring manual admin triggers.

## Author

**Abhishek Pandey**  
Software Engineer | Open Source Maintainer  
[GitHub Profile](https://github.com/Abhishek-Pandey786)
