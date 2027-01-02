# Appendix B: GARCARD Installation Guide (Windows 11 / PowerShell)

*Draft appendix for the CEF 345 Group 19 final report.*

## Prerequisites
- Node.js 20+ (`node -v`) and npm (`npm -v`)
- PostgreSQL 12+ (only required for live backend mode; mock mode requires no DB)

## Quick Start (React Client — Mock Mode)
```powershell
git clone https://github.com/CEF345-Group-19/garage-job-cards.git
cd garage-job-cards\client
npm install
Copy-Item .env.example .env
npm run dev
```
Open `http://localhost:5173` and use any demo account from the login screen drawer.

## Quick Start (PostgreSQL Backend)
```powershell
cd garage-job-cards\backend
npm install
Copy-Item .env.example .env
# Edit .env with local PostgreSQL credentials
npm run db:migrate
npm run dev
```
Switch the client to live mode by setting `VITE_API_MODE=real` in `client/.env`.

## Build & Verify
```powershell
npm run client:build
npm --prefix client test
npm run lint
```
