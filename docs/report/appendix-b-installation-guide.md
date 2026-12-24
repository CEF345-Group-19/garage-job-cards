# Appendix B: Installation Guide (Windows 11 / PowerShell)

*Draft appendix for the CEF 345 Group 19 final report.*

These instructions allow a fresh reviewer or another student group to run **WrenchCard** (Garage Job Cards) from a clean clone without external help (**README test**).

## B.1 Prerequisites

- Windows 10 or Windows 11 with **PowerShell** (or Git Bash)
- **Node.js LTS** (v20 or higher): verify with `node -v`
- **npm** (included with Node.js): verify with `npm -v`
- **Git**: verify with `git --version`
- A modern browser (Chrome, Edge, or Firefox)

## B.2 Clone the Repository

```powershell
git clone https://github.com/CEF345-Group-19/garage-job-cards.git
cd garage-job-cards
```

## B.3 Configure Environment Variables (Back End)

```powershell
cd backend
Copy-Item .env.example .env
```

Edit `backend/.env` with local database values (never commit `.env`):

```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=garage_db
```

Install back-end packages and start the API skeleton:

```powershell
npm install
npm run dev
```

Verify the health endpoint at `http://localhost:5000/api/health` — it should return `{"status":"ok"}`.

## B.4 Run the Front End (WrenchCard)

The front end in `public/` has **no build step**, **no framework**, and **no external CDN links**, so it works completely offline.

From the repository root:

```powershell
npx --yes serve public -l 3000
```

Open `http://localhost:3000` in Chrome or Edge. Sign in with a demo account:

- **Owner:** `670000001` / `owner123`
- **Mechanic:** `677112233` / `mech123`

To switch from mock data to the live API once all endpoints in `docs/api.md` are implemented, set `var USE_MOCK = false;` in `public/js/api.js` and serve `public/` from the Express server on the same origin as `/api`.

## B.5 Verification (Lint & Unit Tests)

From the repository root (with ESLint and Jest available globally or in root `node_modules`):

```powershell
npx eslint .
npx jest --config '{"testMatch":["**/tests/**/*.test.js"]}'
```

Expected result:
- ESLint: **0 errors, 0 warnings**
- Jest: **1 suite passed, 28 tests passed**

## B.6 Common Setup Issues

| Problem | Fix |
| --- | --- |
| `node` not recognized | Restart PowerShell after installing Node.js LTS from `nodejs.org`. |
| Port 3000 already in use | Run `npx --yes serve public -l 4173` and open `http://localhost:4173`. |
| Back-end `ECONNREFUSED` | Confirm your database service matches the values in `backend/.env`. |
| Demo data looks edited | As Owner, open **Parts -> Reset demo data** to restore the original Buea sample records. |
