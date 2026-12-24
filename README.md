# WrenchCard — Garage Job Cards

A mobile-first web app for a small mechanic workshop in **Buea, Cameroon**. It replaces paper job cards so that:

1. Every part used on a car is recorded and billed (no more forgotten parts).
2. Both the owner and mechanics can see the exact status of every car at a glance.

Built by **CEF 345 Group 19** (Software Development Tools).

---

## Who It Is For

- **Owner:** views workshop overview (open jobs, cars ready for pickup, low-stock parts, today's total), manages spare parts stock and prices, and views daily reports.
- **Mechanic:** creates new job cards, moves cars step by step through repair stages, logs parts used, updates labour charges, and opens printable customer bills.

All amounts are whole integers in **XAF** (for example `23 500 XAF`). The interface works completely offline with **no CDN links, no external fonts, and no build step**.

---

## Requirements

- **Node.js** LTS (v20 or newer) — check with `node -v`
- **npm** (bundled with Node.js) — check with `npm -v`
- **Git** — check with `git --version`
- A modern browser (Chrome, Edge, or Firefox)

---

## Quick Start on Windows (PowerShell)

### 1. Clone the repository

```powershell
git clone https://github.com/CEF345-Group-19/garage-job-cards.git
cd garage-job-cards
```

### 2. Preview the WrenchCard front end right away (demo/mock mode)

The front end runs with zero external requests using realistic Buea workshop mock data (`USE_MOCK = true` in `public/js/api.js`):

```powershell
npx --yes serve public -l 3000
```

Or without internet (using Node's built-in `http` module if `serve` is not cached): open `public\index.html` directly or serve `public\` from Express once the back end mounts `app.use(express.static('public'))`.

Then open `http://localhost:3000` in your browser and sign in with one of the demo accounts (click **Demo accounts (mock mode)** on the login screen):

| Role | Name | Phone | Password |
| --- | --- | --- | --- |
| Owner | Pa Tanyi Fon | `670000001` | `owner123` |
| Mechanic | Emmanuel Ngwa | `677112233` | `mech123` |
| Mechanic | Brice Tabi | `678445566` | `mech123` |

### 3. Install and run the back end skeleton (`backend/`)

> **Note:** The back end is still under active development by the back-end teammates. Currently only `GET /api/health` is implemented. See [`docs/api.md`](docs/api.md) for the full list of **implemented** vs **planned** endpoints.

```powershell
cd backend
npm install
Copy-Item .env.example .env
# Edit .env with your local settings (never commit .env!)
npm run dev
```

Default back-end health check: `http://localhost:5000/api/health` returns `{ "status": "ok" }`.

### 4. Configure `.env`

In `backend/.env` (copied from `backend/.env.example`):

```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=garage_db
```

> **Security:** Never commit `.env` or any real secret to Git.

### 5. Seed data

- **Front-end mock mode:** seeded automatically in `localStorage` on first load. Owners can reset it anytime via **Parts & stock -> Reset demo data**.
- **Back-end database seed:** planned (`scripts/seed.js` is not yet in this repository).

---

## Lint and Tests

From the repository root (if ESLint and Jest are installed in your root `node_modules` or globally):

```powershell
npx eslint .
npx jest --config '{"testMatch":["**/tests/**/*.test.js"]}'
```

The unit tests in `tests/utils.test.js` cover the pure front-end business rules and validators (`formatXAF`, `nextStatus`, `isValidTransition`, `calculateJobTotal`, `canCloseJob`, `isLowStock`, `validateAddPart`, `validateJobCard`, `validateLogin`, `validatePartForm`, `validateRestock`, `validateLabour`).

---

## Switching from Mock Data to the Real API

When the back-end team completes the endpoints in [`docs/api.md`](docs/api.md):

1. Serve `public/` from the Express app on the same origin as `/api`.
2. Open `public/js/api.js` and change one line:
   ```js
   var USE_MOCK = false;
   ```
3. Restart the server and sign in using real database accounts.

---

## Folder Structure

```text
garage-job-cards/
  public/                  Plain HTML/CSS/JS front end (WrenchCard)
    index.html             Single-page app shell with inline SVG logo
    css/
      styles.css           Mobile-first design system + @media print receipt
    js/
      strings.js           All visible UI text (ready for French later)
      utils.js             Pure, Jest-testable formatting, rules & validators
      api.js               Shared API client + USE_MOCK flag + Buea mock DB
      ui.js                Icons, badges, toast, modal, loading/empty/error UI
      views-auth-home.js   Login and role-aware Home dashboard
      views-jobs.js        Job cards list, New job card, Detail + stepper
      views-parts-bill.js  Parts used, stock check, labour & live bill total
      views-stock-report.js Parts & stock, Daily report, Printable receipt
      app.js               Hash router, auth guard, offline banner, nav shell
  tests/
    utils.test.js          Jest unit tests for pure logic helpers
  backend/                 Express API skeleton (owned by back-end teammates)
    src/app.js
    src/server.js
    src/config/db.js
    .env.example
    package.json
  docs/
    api.md                 API reference + "Needs from the back end"
    user-guide.md          Plain-English guide for owner & mechanics
    decisions.md           Architecture & UI decision records
    images/                Phone (360 px) and desktop (1280 px) screenshots
    report/
      appendix-a-user-guide.md
      appendix-b-installation-guide.md
  .github/
    pull_request_template.md
    ISSUE_TEMPLATE/
      bug_report.md
      change_request.md
    dependabot.yml
  eslint.config.js         ESLint flat config (Node, browser scripts, Jest)
  CHANGELOG.md             Release history (Keep a Changelog format)
```

---

## Team and Roles (CEF 345 Group 19)

| Name | Matricule | Role | GitHub Username |
| --- | --- | --- | --- |
| Nweshi Joy Aghangwi | FE25A173 | Project Manager (Lead) | `Nweshi-Joy1` |
| Asaah Moustapha | FE25A017 | Back-end Lead & Release/Documentation Lead | `Moustapha8-design` |
| Ofe Caleb Ofe Aku | FE25A180 | Front-end Developer & Release/Documentation | `ofecaleb` |
| Sylvester Che | TBD | Back-end Setup | `chesylvester00-cmyk` |

---

## Documentation

- [API Reference](docs/api.md)
- [User Guide](docs/user-guide.md)
- [Decision Records](docs/decisions.md)
- [Changelog](CHANGELOG.md)
- [Appendix A: User Guide](docs/report/appendix-a-user-guide.md)
- [Appendix B: Installation Guide](docs/report/appendix-b-installation-guide.md)
