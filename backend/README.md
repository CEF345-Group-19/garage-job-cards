# GARCARD backend skeleton

This folder contains the Express API and PostgreSQL schema migrations for GARCARD. The separate backend folder at the repository root is not modified by these files.

## Requirements

- Node.js 20 or newer
- PostgreSQL 12 or newer

## Configure

Copy `.env.example` to `.env` in this folder. Create a development database and account in PostgreSQL, for example:

    CREATE DATABASE garcard_dev;
    CREATE USER garcard_app WITH PASSWORD 'choose-a-local-password';
    GRANT ALL PRIVILEGES ON DATABASE garcard_dev TO garcard_app;
    GRANT ALL PRIVILEGES ON SCHEMA public TO garcard_app;

Run the schema grant while connected to `garcard_dev`. Set DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, and DB_NAME in `.env`. Keep `.env` private.

## Install and run migrations

    npm install
    npm run db:migrate
    npm run dev

The runner applies numbered SQL files in `src/db/migrations` and records completed files in `schema_migrations`. Each migration is run in a PostgreSQL transaction. Do not edit an applied migration; add a new numbered file for later changes.

## Initial schema notes

Tenant-owned tables carry `garage_id`. Composite foreign keys keep branches, customers, vehicles, and users tied to the same garage. The API scopes each customer and vehicle query to the authenticated user's garage and enforces staff roles.

Money amounts are stored as whole XAF values. VAT settings are stored per garage. Part and labour entries are line records; stock inventory is outside this MVP schema.

Stable public UUIDs and `sync_mutations.client_mutation_id` support idempotent synchronization; the actual offline queue remains on the staff device.

## Authentication

`POST /api/v1/auth/login` verifies an active user's email and password and returns a random bearer access token. Passwords are verified against scrypt hashes; session tokens are stored only as SHA-256 hashes in `auth_sessions`. Tokens expire after seven days. Send the token as `Authorization: Bearer <accessToken>` on protected requests. `GET /api/v1/auth/me` returns the authenticated user, and `POST /api/v1/auth/logout` revokes the current token.

The login route uses existing rows in `users`; account creation and password reset are separate workflows. Password hashes must be generated with the exported `hashPassword` function in `src/auth/credentials.js` when an account creation workflow is added. Never store plaintext passwords or access tokens in the database.

## Customer and vehicle API routes

The customer and vehicle routes allow `garage_admin` and `secretary` roles and automatically scope records to the authenticated user's garage.

- `GET /api/v1/customers?search=&limit=25&offset=0` — list/search customers by name or phone
- `POST /api/v1/customers` — create a customer (`full_name`, `phone_number`, optional `email`, `alternative_phone`)
- `GET /api/v1/customers/:customerId` and `PATCH /api/v1/customers/:customerId` — read/update customer details
- `GET /api/v1/customers/:customerId/vehicles` — list a customer's vehicles
- `POST /api/v1/customers/:customerId/vehicles` — register a vehicle (`registration_number`, `brand`, `model`; optional chassis, engine, and year)
- `GET /api/v1/vehicles?registrationNumber=&limit=25&offset=0` — list/search vehicles by registration
- `GET /api/v1/vehicles/:vehicleId` and `PATCH /api/v1/vehicles/:vehicleId` — read/update vehicle details
- `GET /api/v1/vehicles/:vehicleId/service-history` — list the vehicle's job cards

All list endpoints accept `limit` from 1 to 100 and a non-negative `offset`. Customer and vehicle records are not deleted by these routes so service history can remain connected.

## Estimate approval API

Garage admins, secretaries, and mechanics can create draft estimates for job cards in their garage. Prices and totals are calculated by the API from the line items and the garage VAT settings; the client cannot set the subtotal, tax, or total. Staff can send a draft for customer approval. A customer account linked to the job card can approve or reject an estimate while it is waiting for approval. Decisions are recorded and staff notifications are created.

- `POST /api/v1/estimates/job-cards/:jobCardId` — create a draft estimate with `lines` and optional `discount_xaf`
- `GET /api/v1/estimates/job-cards/:jobCardId` — list estimate versions visible to the garage staff or linked customer
- `GET /api/v1/estimates/:estimateId` — view an estimate and its lines
- `POST /api/v1/estimates/:estimateId/send` — send a draft for approval
- `POST /api/v1/estimates/:estimateId/decision` — customer submits `{ "decision": "approved" }` or `{ "decision": "rejected", "customer_note": "..." }`

Each estimate line contains `line_type` (`part` or `labour`), `description`, positive `quantity` (up to two decimals), and whole-number `unit_price_xaf`. Only draft estimates can be sent, and only estimates waiting for approval can receive a customer decision. Revisions are created as new estimate versions.

## Approval rules

These routes follow the approval rules in the SRS: estimate decisions are limited to the linked customer and are timestamped; rejection cancels the job card; approval allows the job to move to `in_progress`; adding a new estimate version after approval returns the job to `waiting_for_approval`; and a garage administrator can move a job card back exactly one stage by giving a reason. That reason and both status values are recorded in `job_card_status_changes`.

Garage administrators and secretaries can see all estimate prices and totals. Mechanics receive only their own estimate lines and never receive estimate totals. Customers do not receive draft estimates and can see only estimates for their own job cards.

- `POST /api/v1/job-cards/:jobCardId/move-back` — garage administrator moves a job one stage back using `{ "target_status": "diagnosing", "reason": "..." }`

Run `npm run db:migrate` from this folder to create the status-change history table before using this endpoint.

## Owner password reset

Only a garage administrator can reset passwords for a secretary, mechanic, or customer account in the same garage. The owner supplies a new password; the API stores a scrypt hash and revokes all of that user's active sessions. The password is never returned by the API.

- `POST /api/v1/users/:userId/password-reset` — body: `{ "new_password": "..." }`

The new password must contain at least 8 characters. The reset endpoint does not change another garage's users or other garage administrator accounts.

## Customer service requests and vehicle reception

Customers can request service for a vehicle already registered to their own account. The request stays pending until a garage administrator or secretary reviews it. Accepting a request creates a job card in `received` status, records mileage and fuel from the request, and creates a vehicle reception record with the current time, the receiving staff member, visible damage, and available accessories. Photos remain optional and are not uploaded by these routes.

- `POST /api/v1/job-requests` — customer submits `vehicle_id`, `customer_complaint`, and optional `mileage_km` and `fuel_level_percent`
- `GET /api/v1/job-requests` — customer sees own requests; garage staff see requests for their garage; optional `status` filter
- `GET /api/v1/job-requests/:requestId` — view a request within the same customer or garage boundary
- `POST /api/v1/job-requests/:requestId/accept` — staff accepts and creates the job card and reception record; optional body fields are `visible_damage`, `available_accessories`, and `expected_completion_at`
- `POST /api/v1/job-requests/:requestId/reject` — staff rejects a pending request with an optional `review_note`
- `GET /api/v1/job-cards/:jobCardId/reception` — garage administrator or secretary views recorded reception details

Run `npm run db:migrate` from this folder to create the customer request table before using these routes.


## Printable job card data

- `GET /api/v1/job-cards/:jobCardId/print` — garage administrator or secretary gets the print data; an assigned mechanic can also get it, with item prices removed.

The response includes garage and branch details, customer and vehicle details, job-card and reception details, the current mechanic assignment, notes, work items, status history, and a generation timestamp. The endpoint returns JSON for the frontend to render and print; it does not generate a PDF.

## Vehicle collection

- `POST /api/v1/job-cards/:jobCardId/collect` — garage administrator or secretary records `collecting_person_name` and `handover_confirmation`; the job card must be ready for collection and its latest invoice must be current and fully paid.

The collection and handover record are saved together with the `collected` status and status-history entry. Unpaid collection remains the separate garage-administrator override workflow.
