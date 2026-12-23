# Workflow Automation — React Frontend

Built with **Vite + React 18 + Tailwind CSS**.

## Prerequisites

- Node.js 18+ installed
- Backend running at `http://localhost:8000`

## Setup & Run

```bash
# Install dependencies
npm install

# Start development server (http://localhost:5173)
npm run dev

# Build for production
npm run build
```

## Pages

| Page           | Route          | Description                                              |
| -------------- | -------------- | -------------------------------------------------------- |
| Landing        | `/`            | Public page, shown when signed out                       |
| Login          | `/login`       | JWT sign-in and student registration                     |
| Dashboard      | `/`            | Admin home: stats overview + model status                |
| Requests       | `/requests`    | Browse service requests; click row for timeline          |
| ML Predictions | `/predictions` | Real-time delay prediction form                          |
| Analytics      | `/analytics`   | Charts: requests by type, status and priority            |
| Alerts         | `/alerts`      | Admin only: at-risk and breached requests with SLA countdown and escalation |

## Stack

- **Vite** — fast dev server + build tool
- **React 18** — UI framework
- **React Router v6** — client-side routing
- **Tailwind CSS** — utility-first styling
- **Axios** — HTTP client with JWT interceptor
- **Recharts** — React-native charting library
- **Fontsource** — self-hosted Cormorant Garamond and Heebo

Photo sources and licences: [public/images/SOURCES.md](public/images/SOURCES.md).

## Accounts

Public registration only creates students. Create an admin with `create_admin.py` (see "Creating the first admin" in the root README).
