# GARCARD — Multi-Garage Job Card Management System

A multi-tenant, bilingual (**English / French**), mobile-first web application for mechanic workshops in **Buea, Cameroon**. Built by **CEF 345 Group 19** (Software Development Tools).

---

## Tech Stack

- **Front end (`client/`):** React 18, Vite 5, React Router 6, plain JSX, Vitest + Testing Library, `idb`, custom workshop-ticket design system, self-hosted `.woff2` fonts (100% offline-safe).
- **Back end (`backend/`):** Node.js 20+ (ESM), Express 5, PostgreSQL (`pg`).
- **One deployable service:** In production, Express serves both the built React app (`client/dist`) and `/api/v1`. In development, Vite proxies `/api` to Express.

---

## Requirements

- **Node.js** LTS (v20 or newer): `node -v`
- **npm**: `npm -v`
- **PostgreSQL** 12+ (only needed for the real back end; **mock mode works with zero database!**)

---

## Quick Start on Windows (PowerShell)

### 1. Clone the repository

```powershell
git clone https://github.com/CEF345-Group-19/garage-job-cards.git
cd garage-job-cards
```

### 2. Run the React front end (Mock Mode — fastest for demos)

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173`. In mock mode (`VITE_API_MODE=mock`), data persists in `localStorage` across refreshes. Tap **Demo accounts (all roles)** on the login screen to sign in as:

| Role | Email | Password |
| --- | --- | --- |
| Service Admin | `admin@garcard.cm` | `demo1234` |
| Garage Owner (`Buea Auto Centre`) | `owner@bueaauto.cm` | `demo1234` |
| Head of Department | `hod@bueaauto.cm` | `demo1234` |
| Secretary | `front@bueaauto.cm` | `demo1234` |
| Mechanic (Mechanical) | `emmanuel@bueaauto.cm` | `demo1234` |
| Mechanic (Electrical) | `brice@bueaauto.cm` | `demo1234` |
| Customer | `grace@customer.cm` | `demo1234` |
| Suspended Garage Owner | `owner@limbecoastal.cm` | `demo1234` |

### 3. Run the PostgreSQL back end

```powershell
cd backend
npm install
Copy-Item .env.example .env
# Edit backend/.env with your PostgreSQL credentials (never commit .env!)
npm run db:migrate
npm run dev
```

To create the first Service Admin account:

```powershell
$env:ADMIN_EMAIL="admin@garcard.cm"; $env:ADMIN_PASSWORD="StrongPassword123"; node src/db/seed-admin.js
```

Health check: `http://localhost:3000/api/v1/health`.

To switch the React app to the live API, change `VITE_API_MODE=real` in `client/.env`.

### 4. Build for production

```powershell
npm run client:build
npm start
```

### 5. Run tests & lint

```powershell
npm --prefix client test
npm run lint
```

---

## Folder Structure

```text
garage-job-cards/
  client/                  React + Vite + JSX front end (GARCARD)
    public/fonts/          Self-hosted Barlow Condensed, Source Sans 3, IBM Plex Mono
    src/
      api/                 mockAdapter.js, realAdapter.js, seedData.js, index.js
      components/          AppShell, Icons, UI (StatusStamp, TicketCard, Modal...)
      lib/                 jobStatus, permissions, money, validators, i18n, contexts
      pages/               Login, Dashboard (Bay Board), Jobs, NewJob, Detail, Customers, Vehicles, Garages
      styles/              tokens.css, global.css
  backend/                 Express 5 + PostgreSQL API (ESM)
    src/db/migrations/     Numbered SQL migrations (001..006+)
    src/routes/            REST API routes under /api/v1
    src/middleware/        Bearer session auth & tenant/role guards
  docs/
    api.md                 API matrix, SRS questions, "Needs from the back end"
    decisions.md           Architecture & design decision records
    user-guide.md          Plain-English guide with screenshots
    images/                Phone (360px) and desktop (1280px) captures
    report/                Appendix A (User Guide) & Appendix B (Install Guide)
  .github/
    ISSUE_TEMPLATE/        bug_report.md, change_request.md
    pull_request_template.md
    dependabot.yml
  CHANGELOG.md
  eslint.config.js
  package.json
```

---

## Team (CEF 345 Group 19)

| Name | Matricule | Role | GitHub Username |
| --- | --- | --- | --- |
| Nweshi Joy Aghangwi | FE25A173 | Project Manager (Lead) | `Nweshi-Joy1` |
| Asaah Moustapha | FE25A017 | Back-end Lead & Release/Documentation Lead | `Moustapha8-design` |
| Ofe Caleb Ofe Aku | FE25A180 | Front-end Developer & Release/Documentation | `ofecaleb` |
| Sylvester Che | TBD | Back-end Developer | `chesylvester00-cmyk` |
