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

## Customers (receptionist, admin; delete = admin)
| Method | Path | Notes |
|---|---|---|
| POST | /api/customers | all fields required: first_name, last_name, phone, email, address |
| GET | /api/customers | paginated (?page=&limit=); find with ?search= or ?name= ?phone= ?email= |
| GET | /api/customers/:id | |
| PATCH | /api/customers/:id | any subset of the fields |
| DELETE | /api/customers/:id | refused while the customer has a job in progress, vehicles or job history |
| GET | /api/customers/:id/vehicles | that customer's vehicles (paginated) |

## Vehicles (any logged-in role can read; customers only see their own)
| Method | Path | Notes |
|---|---|---|
| POST | /api/vehicles | receptionist, admin. Needs customer_id, make, model, year, plate_number, color (chassis_number, engine_number optional) |
| GET | /api/vehicles | paginated; ?plate= (partial plate search), ?search=, ?customer_id= |
| GET | /api/vehicles/:id | |
| GET | /api/vehicles/:id/history | every past job on the vehicle, newest first |
| PATCH | /api/vehicles/:id | receptionist, admin; customer_id can move it to another customer |
| DELETE | /api/vehicles/:id | admin; refused if the vehicle has job cards |

List responses look like `{ data: [...], page, limit, total, totalPages }`.
Errors look like `{ error: "...", details: [{ field, message }] }`.

## Tests
```
npm test
```
`test/validators.test.js` runs anywhere. `test/api.test.js` (all endpoints) needs an empty PostgreSQL
database that is used ONLY for tests, because it is wiped between tests:
```
# PowerShell
$env:TEST_DATABASE_URL="postgres://postgres:yourpassword@localhost:5432/garage_job_cards_test"
npm test
```
Without TEST_DATABASE_URL the endpoint tests are skipped.
