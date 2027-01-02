# GARCARD API Reference

Base URL: `/api/v1` (proxied from Vite in development; served by Express in production).

All protected endpoints require:
```http
Authorization: Bearer <accessToken>
```

Standard response & error envelopes (matching `backend/src/app.js`):
- **Success:** `{ "data": ... }` (lists may include `"pagination": { "limit": 25, "offset": 0 }`)
- **Error:** `{ "error": { "code": "VALIDATION_ERROR", "message": "Human readable message" } }`

---

## Endpoint Status Matrix (Synced with `upstream/main` `71981c2`)

| Method | Path | Roles | Backend Status | Frontend Adapter |
| --- | --- | --- | --- | --- |
| `GET` | `/health` | Public | **implemented** | ready |
| `POST` | `/auth/login` | Public | **implemented** | `real` + `mock` |
| `GET` | `/auth/me` | Any | **implemented** | `real` + `mock` |
| `POST` | `/auth/logout` | Any | **implemented** | `real` + `mock` |
| `POST` | `/garages` | `service_admin` | **implemented** | Phase 4 |
| `GET` | `/garages` | `service_admin` | **implemented** | `real` + `mock` |
| `PATCH` | `/garages/:garageId/suspension` | `service_admin` | **implemented** | `real` + `mock` |
| `POST` | `/users/:userId/password-reset` | `garage_admin` | **implemented** | Phase 4 |
| `GET` | `/customers?search=&limit=&offset=` | `garage_admin`, `secretary` | **implemented** | `real` + `mock` |
| `POST` | `/customers` | `garage_admin`, `secretary` | **implemented** | `real` + `mock` |
| `GET`/`PATCH` | `/customers/:customerId` | `garage_admin`, `secretary` | **implemented** | `real` + `mock` |
| `GET`/`POST` | `/customers/:customerId/vehicles` | `garage_admin`, `secretary` | **implemented** | `real` + `mock` |
| `GET` | `/vehicles?registrationNumber=&limit=&offset=` | `garage_admin`, `secretary` | **implemented** | `real` + `mock` |
| `GET`/`PATCH` | `/vehicles/:vehicleId` | `garage_admin`, `secretary` | **implemented** | `real` + `mock` |
| `GET` | `/vehicles/:vehicleId/service-history` | `garage_admin`, `secretary` | **implemented** | `real` + `mock` |
| `POST` | `/job-cards/:jobCardId/move-back` | `garage_admin` | **implemented** | `real` + `mock` |
| `GET` | `/job-cards/:jobCardId/reception` | `garage_admin`, `secretary` | **implemented** | Phase 2 |
| `POST`/`GET` | `/job-requests` | `customer`, staff | **implemented** | Phase 2 |
| `GET` | `/job-requests/:requestId` | `customer`, staff | **implemented** | Phase 2 |
| `POST` | `/job-requests/:requestId/accept` | `garage_admin`, `secretary` | **implemented** | Phase 2 |
| `POST` | `/job-requests/:requestId/reject` | `garage_admin`, `secretary` | **implemented** | Phase 2 |
| `GET`/`POST` | `/estimates/job-cards/:jobCardId` | staff, owning customer | **implemented** | Phase 2 |
| `GET` | `/estimates/:estimateId` | staff, owning customer | **implemented** | Phase 2 |
| `POST` | `/estimates/:estimateId/send` | staff | **implemented** | Phase 2 |
| `POST` | `/estimates/:estimateId/decision` | `customer` | **implemented** | Phase 2 |
| `POST` | `/invoices/:invoiceId/payments` | `garage_admin`, `secretary` | **implemented** | Phase 3 |
| `GET` | `/receipts/:receiptId` | `garage_admin`, `secretary`, `customer` | **implemented** | Phase 3 |
| `GET` | `/debts` | `garage_admin`, `secretary` | **implemented** | Phase 3 |
| `POST` | `/job-cards/:jobCardId/override-collect` | `garage_admin` | **implemented** | Phase 3 |
| `POST` | `/job-cards` | `garage_admin`, `hod`, `secretary` | **PR #23 (unmerged)** / **mocked** | `real` + `mock` |
| `PATCH` | `/job-cards/:jobCardId/status` | staff | **PR #23 (unmerged)** / **mocked** | `real` + `mock` |
| `POST` | `/job-cards/:jobCardId/assignments` | `garage_admin`, `hod`, `secretary` | **PR #23 (unmerged)** / **mocked** | Phase 2 |
| `GET`/`POST` | `/job-cards/:jobCardId/notes` | staff, customer (read visible) | **PR #23 (unmerged)** / **mocked** | Phase 2 |
| `GET`/`POST` | `/job-cards/:jobCardId/items` | staff (sec cannot edit) | **PR #23 (unmerged)** / **mocked** | Phase 2 |
| `GET` | `/job-cards/:jobCardId/print` | staff | **PR #23 (unmerged)** / **mocked** | Phase 3 |
| `POST` | `/job-cards/:jobCardId/collect` | `garage_admin`, `hod`, `secretary` | **PR #23 (unmerged)** / **mocked** | Phase 3 |
| `GET` | `/dashboard` | Any authenticated | **missing / mocked** | `mock` |
| `GET` | `/job-cards` | staff, customer (own) | **missing / mocked** | `mock` |
| `GET` | `/job-cards/:jobCardId` | staff, customer (own) | **missing / mocked** | `mock` |
| `DELETE` | `/job-cards/:jobCardId/assignments/:userId` | `garage_admin`, `hod`, `secretary` | **missing** | Phase 2 |
| `GET`/`POST`/`PATCH` | `/users` | `garage_admin` (list mechanics: staff) | **missing / mocked** | `mock` (`?role=mechanic`) |
| `GET`/`PATCH` | `/garage/settings` | `garage_admin` | **missing** | Phase 4 |
| `GET`/`POST` | `/job-cards/:jobCardId/invoices` & `/re-bill` | staff, customer | **missing** | Phase 3 |
| `GET` | `/invoices` & `/invoices/:id/payments` | staff, customer | **missing** | Phase 3 |
| `GET`/`POST` | `/job-cards/:jobCardId/attachments` | staff | **missing** | Phase 2 |
| `GET` | `/reports/*` (`revenue`, `debts`, `daily`, `performance`, `technicians`) | `garage_admin` | **missing** | Phase 4 |
| `GET`/`PATCH` | `/notifications` | Any authenticated | **missing** | Phase 4 |
| `POST` | `/sync/push` & `GET /sync/pull` | staff | **missing** | Phase 5 |

---

## Questions for the Analyst (SRS Contradictions & Gaps)

1. **Job card status list:** FR-025 lists 7 statuses (`Received`, `Waiting for Approval`, `In Progress`, `Waiting for Parts`, `Completed`, `Collected`, `Cancelled`). Page 8's diagram/clarification adds `Diagnosing`, `Quality Check`, and `Ready for Collection`. **Decision D-02** adopts the unified 8-stage main flow + `waiting_for_parts` loop + `cancelled`. Please confirm this becomes the official SRS text.
2. **Secretary vs. Head of Department (HOD):** Section 2.2 groups both under one heading, yet states *Secretary shall not edit diagnosis or change parts used*, while *HOD can*. The PostgreSQL `users.role` CHECK currently has no `'hod'` role. Should `'hod'` be added as a distinct role?
3. **Bank transfer payment method:** Database CHECK in `002_estimates_billing_sync.sql` allows `'bank_transfer'`, whereas SRS Section 7 lists it as a future enhancement. Confirm whether the UI should offer only Cash, MTN MoMo, and Orange Money in v1.0.
4. **Numbering & layout errors in SRS:** FR-005–FR-007 and FR-033 are skipped; NFR-012 appears before NFR-011; the heading "Localization" sits above security rules (NFR-002 to NFR-004).
5. **Parts stock catalog:** The earlier prototype had stock quantity tracking, while the MVP Implementation Note states stock inventory is out of scope for v1.0 (only line items entered on job cards/estimates).

---

## Needs from the Back End

*(These are also being prepared on a separate proposal branch `be-gaps-ofe` for the team to review and accept or reject.)*

1. **Static serving of React build:** serve `client/dist` from Express (`backend/src/app.js`) so production runs as one service.
2. **Add `hod` role & `department` column:** add `'hod'` to `users.role` CHECK and `department` (`electrical`, `mechanical`, `painting_panel`) to `job_cards` (and optionally `users`).
3. **`GET /api/v1/dashboard`:** role-scoped KPIs + active jobs (never exposing internal jobs to `service_admin`, hiding totals from `mechanic`).
4. **`GET /api/v1/job-cards`** (filters: `search`, `status`, `department`, `mechanicId`, `date`) and **`GET /api/v1/job-cards/:jobCardId`** (enforcing **FR-042**: mask customer phone for mechanics on unassigned jobs; **FR-041**: hide totals from mechanics).
5. **`GET /api/v1/users`** (with `?role=mechanic` allowed for staff assignment dropdowns) and **`POST /api/v1/users`** (`garage_admin` only).
6. **`GET`/`PATCH /api/v1/garage/settings`** for per-garage `vat_enabled` and `vat_rate` (FR-045).
7. **Notifications endpoints:** `GET /api/v1/notifications` and `PATCH /api/v1/notifications/:id/read`.
8. **Invoice & re-billing routes** (auto-generate at `completed` per FR-031, mark `out_of_date` on post-bill line additions per FR-046, list payments per invoice).
9. **Reporting routes** (revenue, debt, daily service, garage performance, technician productivity — FR-029).
10. **Relieve mechanic endpoint** (`POST /api/v1/job-cards/:jobCardId/assignments/:assignmentId/release` with reason — FR-024).
11. **Offline sync endpoints** (`POST /api/v1/sync/push`, `GET /api/v1/sync/pull` backed by `sync_mutations` — FR-060 to FR-066).
12. **Field casing consistency:** older routes return `snake_case` while newer routes return `camelCase`; standardizing on `camelCase` simplifies maintenance.
