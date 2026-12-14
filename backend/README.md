# Garage Job Cards API

## Setup
```
npm install
cp .env.example .env   # then edit values
npm run dev
```
Check: GET http://localhost:4000/api/health

## Structure
- `src/routes` – URL definitions and role guards
- `src/controllers` – request handlers (currently 501 stubs)
- `src/middleware` – JWT auth, role checks, error handling
- `src/db` – pg pool and draft `schema.sql`

Roles: customer, receptionist, garage, admin
