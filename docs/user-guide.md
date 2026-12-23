# User Guide
## CampusSync — Smart Campus Workflow Management

**Version:** 1.0  
**Program:** MCA 6th Trimester

---

## Introduction

CampusSync is an intelligent university service request management portal. It digitizes the process of submitting, tracking, and fulfilling campus service requests (certificates, transcripts, IT support, hostel, library, and exam queries) It also includes a prototype Machine Learning model that estimates whether a request will exceed its SLA from the stage durations entered on the Predictions page.

There are two types of users in the system:
- 🎓 **Students** — Submit and track their service requests
- 🛡️ **Admins** — Process requests through a 6-stage pipeline

---

## Getting Started

### Accessing the Application

Open your web browser and navigate to:
- **Development:** `http://localhost:5173`
- **Production:** As provided by your university IT department

---

## 🎓 Student Guide

### 1. Creating Your Account

1. On the login page, click **"Student Portal"** in the role selector at the top.
2. Click the **"Sign Up"** tab within the student card.
3. Fill in:
   - **Full Name** — Your complete name as on university records
   - **Email Address** — Your email address
   - **Password** — Minimum 8 characters, must include uppercase, lowercase, and a digit
   - **Confirm Password** — Repeat the same password
4. Click **"Create Student Account"**.
5. You will be automatically logged in and redirected to your dashboard.

---

### 2. Signing In

1. Click **"Student Portal"** on the login page.
2. The **"Sign In"** tab is selected by default.
3. Enter your email and password and click **"Sign In as Student"**.

---

### 3. Submitting a Service Request

Once logged in, you will be on the **"My Requests"** page.

1. Click the **"New Request"** button (top right of the page).
2. A form modal will appear. Fill in:
   - **Request Type** — Select the type of service you need:
     - `Certificate` — Bonafide, completion, or other certificates (SLA: 3 days)
     - `Hostel` — Accommodation-related requests (SLA: 2 days)
     - `IT Support` — Technical issues, account problems (SLA: 1 day)
     - `Library` — Book reservations, access issues (SLA: 2 days)
     - `Exam` — Exam hall tickets, re-evaluation queries (SLA: 4 days)
     - `Transcript` — Official academic transcripts (SLA: 5 days)
   - **Title** — A short, clear summary of your request
   - **Description** — Detailed description of what you need
   - **Priority** — `Low`, `Medium`, or `High`
3. Click **"Submit Request"**.
4. Your request will appear in the table with the status **"Pending"** and a unique ID (e.g., `#42`).

---

### 4. Tracking Your Request

The **My Requests** page shows all your submitted requests with:

| Column | Description |
|--------|-------------|
| ID | Unique identifier (e.g., #42) |
| Type | The service category |
| Title | Your request title |
| Priority | Low / Medium / High |
| Status | Current status (Pending / In Progress / Completed / Rejected) |
| Created | Date of submission |

On narrow screens some columns are hidden. Select a row (click, or press Enter) to see the **full details**, including the current stage and the workflow timeline with any admin notes.

---

### 5. Understanding Request Status

| Status | Meaning |
|--------|---------|
| 🟡 Pending | Submitted, waiting for an admin to pick it up |
| 🔵 In Progress | An admin is actively processing it |
| ✅ Completed | Your request has been fulfilled |
| ❌ Rejected | Your request was declined (a reason will be provided) |

---

### 6. Using the ML Delay Predictor

Navigate to **"Predictions"** in the navigation bar to access the AI prediction tool.

This is a prototype trained on synthetic data. It asks for stage durations, which are not known before a request is processed, so treat the result as an illustration rather than a forecast.

1. Select a **Request Type** from the dropdown.
2. Set the **Priority Level** using the slider.
3. Set the **Submission Hour** (the time you plan to submit).
4. Select the **Day of Week**.
5. Use the **Stage Duration** inputs to estimate how long each processing step might take.
6. Click **"Predict Delay Risk"**.

The AI will show you:
- A **Delay Probability %** on a circular gauge
- A **Risk Level** (Low / Medium / High) and a confidence level
- An **Already over SLA** warning when the durations you entered exceed the SLA (a fixed rule, separate from the model)
- An **explanation** of the main risk factors (written by Gemini when configured, otherwise templated text)
- A **Recommendation** on what action to take

**Quick Presets:** Use the `Low Risk`, `Medium Risk`, and `High Risk` buttons to auto-fill example scenarios.

---

## 🛡️ Admin Guide

### 1. Signing In

1. On the login page, **"Admin Portal"** is selected by default.
2. Enter the email and password of an admin account.
3. Click **"Sign In as Admin"** to access the full administrative dashboard.

---

### 2. Admin Dashboard

The **Dashboard** (home page for admins) shows:
- **Total requests** — All requests in the system
- **Pending** — Waiting for action
- **Completed** — Successfully processed
- The prediction model's status
- A breakdown of requests by type

---

### 3. Managing Requests

Navigate to **"Requests"** in the navbar to see all student submissions.

**Filtering:** Search by title or ID, or use the dropdowns to filter by Type or Status.

**Viewing Details:** Select any request row to open the **detail drawer** on the right side (Escape closes it), which shows:
- Request information
- Current stage
- Admin actions
- Workflow timeline

---

### 4. Processing a Request (Workflow Actions)

In the request detail drawer, the **Action Panel** contains three actions:

#### ✅ Assign to Me
- Available when a request is in the `Created` stage.
- Click **"Assign to Me"** to take ownership of the request.
- The stage advances to `Assigned` and you are recorded as the handler.

#### ▶️ Advance Stage
- Available once you are assigned and the request is in progress.
- Click to move to the next stage in the pipeline:
  ```
  Assigned → Verified → Approved → Processed → Completed
  ```
- The system automatically records how many hours were spent in the previous stage.

#### ❌ Reject
- Available at any stage while the request is active.
- Enter a mandatory **rejection reason** in the text area.
- Click **"Confirm Reject"** to decline the submission.
- The student will see the rejection reason in their request details.

---

### 5. Alerts

The Alerts page is for admins only. Navigate to **"Alerts"** in the navbar.

The alerts page lists active requests that are close to or past their SLA. A request is **At risk** once 75% of its SLA has passed since it was created, and **Breached** at 100%. No prediction model is involved. Admins can run a scan, which notifies by email if SMTP is configured, and can escalate a pending or in-progress request. Nothing runs on a schedule. Students have no Alerts page: they can get alerts for their own requests only through the API (`GET /alerts`).

---

### 6. Analytics Dashboard

Navigate to **"Analytics"** in the navbar.

The analytics page charts the number of requests:
- By type
- By status
- By priority

---

### 7. Running the ML Delay Predictor

Admins also have full access to the **Predictions** page.

This is particularly useful before assigning yourself to a complex request — you can simulate the expected durations and check if the request is at risk of exceeding its SLA before you begin processing.

---

## Frequently Asked Questions

**Q: Can I edit a request after submitting it?**  
A: Not from the web interface. Ask an administrator, or submit a new request.

**Q: What happens if my request is rejected?**  
A: You will see the rejection reason in the request's workflow timeline. You may submit a new request with the corrected information.

**Q: How long will my request take?**  
A: Each request type has an SLA deadline. Refer to the SLA table in the Request Type descriptions. You can also use the Predictions tool to estimate risk.

**Q: I forgot my password. Can I reset it?**  
A: Contact your university system administrator to reset your account credentials.

**Q: As an admin, can I see which requests I previously handled?**  
A: The Requests page has no handler filter. Each request's timeline shows who acted on it.
