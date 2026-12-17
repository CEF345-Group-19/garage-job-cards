# Garage Job Cards API

## Setup
```
npm install
cp .env.example .env   # then edit values
npm run dev
```
Database (PostgreSQL): create an empty database, set DATABASE_URL in .env, then
```
npm run migrate
npm run seed   # optional dev admin
```
To change the schema, add a NEW file like `migrations/003_something.sql`; never edit an applied one.

Check: GET http://localhost:4000/api/health

## Structure
- `src/routes` – URL definitions and role guards
- `src/controllers` – request handlers (currently 501 stubs)
- `src/middleware` – JWT auth, role checks, error handling
- `src/db` – pg pool, migration runner (`migrate.js`) and dev seed (`seed.js`)
- `migrations/` – numbered .sql files, applied in order

Roles: customer, receptionist, garage, admin
