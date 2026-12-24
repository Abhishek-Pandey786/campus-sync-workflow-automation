# API Documentation
## CampusSync — Intelligent Workflow Automation System

**Base URL:** `http://localhost:8000`  
**Authentication:** Bearer JWT Token (OAuth2)  
**Content-Type:** `application/json`

---

## Authentication

All protected endpoints require the following HTTP header:

```
Authorization: Bearer <access_token>
```

Tokens are obtained from the `/auth/login` endpoint.

There are 32 endpoints across five routers, plus `/` and `/health` (34 in total). Public routes: `/auth/register`, `/auth/login`, `/predict/health`, `/predict/model-info`, `/`, `/health`.

---

## Rate limits

Login, sign-up, password change and prediction endpoints return `429` with a `Retry-After` header when over their limit. A batch prediction counts once per item. `/health` returns `503` if the database does not answer.

## 1. Authentication Routes `/auth`

### GET `/auth/client-ip`
The address the rate limiter uses, with the raw `X-Forwarded-For`, for setting `TRUSTED_PROXY_HOPS`. 🔒 **Admin Only**

### POST `/auth/register`
Register a new user account.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `email` | string | ✅ | Valid university email address |
| `password` | string | ✅ | Min 8 chars, must include uppercase, lowercase, digit |
| `full_name` | string | ✅ | User's full name |
| `username` | string | ✅ | Unique username |

**Response:** `201 Created` — UserResponse object  
**Errors:** `400` Email/username already exists

---

### POST `/auth/login`
Login and receive a JWT access token.

> Uses OAuth2 `multipart/form-data` format (not JSON).

| Field | Type | Description |
|-------|------|-------------|
| `username` | string | Email or username |
| `password` | string | User password |

**Response:** `200 OK`
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "bearer",
  "user": {
    "id": 1,
    "email": "admin@example.com",
    "full_name": "System Administrator",
    "role": "admin"
  }
}
```
**Errors:** `401` Invalid credentials, `403` Account inactive

---

### GET `/auth/me`
Get the currently authenticated user's profile.

🔒 **Auth Required**

**Response:** `200 OK` — UserResponse object

---

### PUT `/auth/me`
Update the current user's profile (full name or email).

🔒 **Auth Required**

| Field | Type | Description |
|-------|------|-------------|
| `full_name` | string | Optional — new full name |
| `email` | string | Optional — new email (must be unique) |

---

### POST `/auth/change-password`
Change the current user's password.

🔒 **Auth Required**

| Field | Type | Description |
|-------|------|-------------|
| `current_password` | string | Current password for verification |
| `new_password` | string | New strong password |

---

### GET `/auth/users`
List all registered users. 🔒 **Admin Only**

| Query Param | Default | Description |
|-------------|---------|-------------|
| `skip` | 0 | Pagination offset |
| `limit` | 100 | Max records to return |

---

### PUT `/auth/users/{user_id}/activate`
Activate a user account. 🔒 **Admin Only**

### PUT `/auth/users/{user_id}/deactivate`
Deactivate a user account. 🔒 **Admin Only** (Cannot deactivate self)

---

## 2. Service Request Routes `/requests`

### POST `/requests/`
Create a new service request. 🔒 **Student Only**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `request_type` | string | ✅ | One of: `certificate`, `hostel`, `it_support`, `library`, `exam`, `transcript` |
| `title` | string | ✅ | Brief title of the request |
| `description` | string | ✅ | Detailed description |
| `priority` | integer | ✅ | `1` (Low), `2` (Medium), `3` (High) |

**Response:** `201 Created` — ServiceRequestResponse with auto-generated request number `REQ-<creation year>-<ID>` (e.g., `REQ-2026-001`; the year is in UTC, and numbers can have gaps)

---

### GET `/requests/`
List service requests. 🔒 **Auth Required**

- **Students** see only their own requests
- **Admins** see all requests across all students

| Query Param | Type | Description |
|-------------|------|-------------|
| `status` | string | Filter by status (pending/in_progress/completed/rejected) |
| `request_type` | string | Filter by request type |
| `priority` | integer | Filter by priority (1/2/3) |
| `skip` | integer | Pagination offset |
| `limit` | integer | Max results (default: 50) |

---

### GET `/requests/{request_id}`
Get a single request by ID. 🔒 **Auth Required**

Students can only view their own requests. Admins can view any.

---

### PUT `/requests/{request_id}`
Update a service request. 🔒 **Auth Required**

Students can update their own pending requests. Admins can update any.

---

### DELETE `/requests/{request_id}`
Delete a request. 🔒 **Auth Required**

Students can delete their own pending requests only; admins can delete any request.
The request's workflow logs, stage transitions and stored predictions are deleted with it. This cannot be undone.

---

### GET `/requests/statistics`
Get aggregated request statistics. 🔒 **Admin Only**

**Response:**
```json
{
  "total_requests": 120,
  "pending": 35,
  "in_progress": 42,
  "completed": 38,
  "rejected": 5,
  "by_type": { "certificate": 30, "hostel": 25, ... },
  "by_priority": { "1": 40, "2": 50, "3": 30 }
}
```

---

## 3. Workflow Routes `/workflows`

### POST `/workflows/{request_id}/assign`
Assign a request to the current admin. 🔒 **Admin Only**

Moves the request from `created` → `assigned` stage. Records the assigning admin's ID.

---

### POST `/workflows/{request_id}/advance`
Advance the request to the next workflow stage. 🔒 **Admin Only**

**Workflow Stages (in order):**
```
created → assigned → verified → approved → processed → completed
```

| Body Field | Type | Description |
|------------|------|-------------|
| `notes` | string | Optional notes for the stage transition |

Records exact time spent in the previous stage for analytics.

---

### POST `/workflows/{request_id}/reject`
Reject a service request. 🔒 **Admin Only**

| Query Param | Type | Required | Description |
|-------------|------|----------|-------------|
| `rejection_notes` | string | ✅ | Mandatory reason for rejection |

Sets request status to `rejected` and logs the reason.

---

### GET `/workflows/{request_id}/logs`
Workflow log entries for a request. 🔒 **Auth Required** (students: own requests only)

### GET `/workflows/{request_id}/transitions`
Stage transitions with durations. 🔒 **Auth Required** (students: own requests only)

### GET `/workflows/{request_id}/timeline`
Logs and transitions together. 🔒 **Auth Required** (students: own requests only)

### POST `/workflows/{request_id}/logs`
Add a log entry. 🔒 **Admin Only**

---

## 4. ML Prediction Routes `/predict`

### POST `/predict/delay`
🔒 **Auth Required** — Predict delay probability for a hypothetical or live request using the trained ML model.

**Request Body:**
```json
{
  "request_type": "certificate",
  "priority": 1,
  "created_hour": 16,
  "created_day_of_week": 4,
  "handler_workload": 9,
  "stage_created_duration": 6,
  "stage_assigned_duration": 10,
  "stage_verified_duration": 15,
  "stage_approved_duration": 15,
  "stage_processed_duration": 22,
  "final_stage": "completed"
}
```

**Response:**
```json
{
  "prediction_score": 0.9625,
  "is_likely_delayed": true,
  "confidence": "high",
  "explanation": "This certificate request has a 96% delay probability...",
  "contributing_factors": [
    "Handler workload is critically high (9 concurrent requests)",
    "Submission on Friday — weekend effect reduces throughput"
  ],
  "recommendation": "Escalate to a senior administrator immediately...",
  "model_name": "LogisticRegression",
  "timestamp": "2026-03-25T15:30:00"
}
```

---

### GET `/predict/model-info`
Public endpoint — metadata about the loaded model.

---

`sla_breached` in the response is `true` when the five stage durations add up to more than the request type's SLA. It is a fixed rule, separate from the model's `prediction_score`.

### POST `/predict/batch`
Predict for several requests at once. 🔒 **Auth Required**

---

### GET `/predict/health`
Public endpoint — Get status of the loaded ML model.

**Response:**
```json
{
  "model_loaded": true,
  "model_type": "LogisticRegression",
  "feature_count": 19,
  "model_file": "backend/ml/models/best_model.pkl",
  "last_trained": "2026-02-28T10:55:16"
}
```

---

### POST `/predict/retrain`
Manual retraining of the ML models. 🔒 **Admin Only**

It reads `data/raw/` relative to the backend working directory, which the Docker setup does not mount, so it fails there.

Triggers the full training pipeline: data loading → feature engineering → 3-model comparison → save best model.

---

## 5. Alerts Routes `/alerts`

Scans are started by an admin; nothing runs on a schedule. Email is sent only when SMTP is configured; otherwise it is logged (mock mode).

### GET `/alerts`
Active requests that have used at least `ALERT_AT_RISK_FRACTION` (default 0.75) of their SLA, counted in hours since `created_at`. 🔒 **Auth Required**. Students see only their own; admins see all. The web app's Alerts page is admin-only, so this endpoint is the only way for students to get their alerts.

Each item has `level` (`at_risk`, or `breached` from 100%), `sla_used_percent`, `hours_remaining` (zero or negative once breached) and `sla_hours`, plus the request's ID, number, type, title, student, status, stage, priority and creation time. Completed and rejected requests are never listed.

### POST `/alerts/scan`
Apply the same rule to every active request and send notifications. Returns `scan_time`, `scanned`, `flagged`, `notified`, `at_risk_fraction` and `alerts`. 🔒 **Admin Only**

### POST `/alerts/{request_id}/escalate`
Set the request to high priority, log it and notify. Completed and rejected requests return `400`. 🔒 **Admin Only**

---

## SLA Reference Table

| Request Type | SLA Limit | Priority Impact |
|-------------|-----------|-----------------|
| `it_support` | 24 hours | High priority routes to senior tech |
| `hostel` | 48 hours | Accommodation office |
| `library` | 48 hours | Library services desk |
| `certificate` | 72 hours | Registrar's office |
| `exam` | 96 hours | Examination cell |
| `transcript` | 120 hours | Records department |

---

## HTTP Status Codes

| Code | Meaning |
|------|---------|
| `200` | Success |
| `201` | Resource created |
| `400` | Bad request / validation error |
| `401` | Unauthenticated (missing/expired token) |
| `403` | Forbidden (insufficient role/permissions) |
| `404` | Resource not found |
| `422` | Unprocessable entity (body schema mismatch) |
| `503` | ML models not loaded (run training first) |
