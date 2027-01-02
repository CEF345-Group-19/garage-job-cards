# WrenchCard API Reference

Base URL: `/api` (same origin as the static front end served from `public/`).

All protected routes require:

```http
Authorization: Bearer <token>
```

---

## Error Format

Every error response uses the same JSON shape:

```json
{
  "error": "INSUFFICIENT_STOCK",
  "message": "Only 3 in stock"
}
```

| HTTP Status | Meaning | Example `error` codes |
| --- | --- | --- |
| `400` | Bad / invalid input | `VALIDATION_ERROR`, `INVALID_STATUS_TRANSITION` |
| `401` | Not signed in / wrong credentials | `UNAUTHORIZED`, `INVALID_CREDENTIALS` |
| `403` | Signed in, wrong role | `FORBIDDEN` |
| `404` | Record does not exist | `NOT_FOUND` |
| `409` | Conflict with current state | `INSUFFICIENT_STOCK`, `UNBILLED_PARTS` |
| `500` | Unexpected server error | `INTERNAL` |

---

## Endpoint Summary

| Method | Path | Role | Status |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | **implemented** |
| `POST` | `/api/auth/login` | Public | planned |
| `POST` | `/api/auth/logout` | Any | planned |
| `GET` | `/api/users?role=mechanic` | Any | planned |
| `GET` | `/api/jobs` | Any | planned |
| `POST` | `/api/jobs` | Any | planned |
| `GET` | `/api/jobs/:id` | Any | planned |
| `PATCH` | `/api/jobs/:id/status` | Any | planned |
| `PATCH` | `/api/jobs/:id/labour` | Any | planned |
| `POST` | `/api/jobs/:id/parts` | Any | planned |
| `PATCH` | `/api/jobs/:id/parts/:lineId` | Any | planned |
| `DELETE` | `/api/jobs/:id/parts/:lineId` | Any | planned |
| `GET` | `/api/parts` | Any | planned |
| `POST` | `/api/parts` | `owner` | planned |
| `PATCH` | `/api/parts/:id` | `owner` | planned |
| `POST` | `/api/parts/:id/restock` | `owner` | planned |
| `GET` | `/api/reports/daily?date=YYYY-MM-DD` | `owner` | planned |

---

## Implemented Endpoint

### `GET /api/health` — **implemented**

- **Who may call it:** Public
- **Response `200 OK`:**

```json
{ "status": "ok" }
```

Implemented in `backend/src/app.js`.

---

## Planned Endpoints (Mocked in `public/js/api.js`)

### `POST /api/auth/login` — **planned**

- **Who may call it:** Public
- **Request body:**

```json
{
  "phone": "670000001",
  "password": "owner123"
}
```

- **Response `200 OK`:**

```json
{
  "token": "a1b2c3d4...",
  "user": {
    "id": 1,
    "name": "Pa Tanyi Fon",
    "phone": "670000001",
    "role": "owner"
  }
}
```

- **Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`.

---

### `POST /api/auth/logout` — **planned**

- **Who may call it:** Any authenticated user
- **Response `200 OK`:** `{ "ok": true }`
- **Errors:** `401 UNAUTHORIZED`.

---

### `GET /api/users?role=mechanic` — **planned**

- **Who may call it:** Any authenticated user
- **Purpose:** Populate the "Assigned mechanic" dropdown on the New Job Card screen.
- **Response `200 OK`:**

```json
[
  { "id": 2, "name": "Emmanuel Ngwa", "phone": "677112233", "role": "mechanic" },
  { "id": 3, "name": "Brice Tabi", "phone": "678445566", "role": "mechanic" }
]
```

- **Errors:** `401 UNAUTHORIZED`.

---

### `GET /api/jobs` — **planned**

- **Who may call it:** Any authenticated user
- **Query params (optional):**
  - `status`: `received` | `diagnosed` | `in_repair` | `completed` | `collected`
  - `search`: vehicle registration substring (case-insensitive)
  - `mechanicId`: numeric user ID (for a mechanic's "My open jobs" view)
- **Sorting:** Newest first (`id DESC` or `created_at DESC`).
- **Response `200 OK`:** Array of job card objects (same shape as `GET /api/jobs/:id`).

---

### `POST /api/jobs` — **planned**

- **Who may call it:** Any authenticated user (`owner` or `mechanic`)
- **Request body:**

```json
{
  "customerName": "Mami Grace Ashu",
  "customerPhone": "677 234 510",
  "vehicleReg": "SW 219 BC",
  "vehicleModel": "Honda CR-V 2016",
  "problem": "Squeaking front brakes and slight pulling when stopping.",
  "mechanicId": 2,
  "labourCharge": 10000
}
```

- **Response `201 Created`:** Job card object starting in status `"received"`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND` (mechanic not found).

---

### `GET /api/jobs/:id` — **planned**

- **Who may call it:** Any authenticated user
- **Response `200 OK`:**

```json
{
  "id": 1006,
  "ref": "JC-1006",
  "customerName": "Mami Grace Ashu",
  "customerPhone": "677 234 510",
  "vehicleReg": "SW 219 BC",
  "vehicleModel": "Honda CR-V 2016",
  "problem": "Squeaking front brakes and slight pulling when stopping.",
  "mechanicId": 2,
  "mechanicName": "Emmanuel Ngwa",
  "status": "in_repair",
  "createdAt": "2026-12-24",
  "updatedAt": "2026-12-24",
  "labourCharge": 10000,
  "parts": [
    {
      "id": 1,
      "partId": 1,
      "name": "Brake Pads (Front)",
      "unit": "set",
      "quantity": 1,
      "unitPrice": 18500,
      "billed": false
    }
  ],
  "partsTotal": 18500,
  "total": 28500,
  "unbilledPartsCount": 1
}
```

- **Errors:** `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

### `PATCH /api/jobs/:id/status` — **planned**

- **Who may call it:** Any authenticated user
- **Request body:**

```json
{ "status": "completed" }
```

- **Business rules:**
  - Strict status order (no skipping): `received` -> `diagnosed` -> `in_repair` -> `completed` -> `collected`.
  - Cannot move to `completed` or `collected` while any part line has `billed: false`. Return `409 UNBILLED_PARTS` naming the missing part(s).
- **Response `200 OK`:** Updated job card object.
- **Errors:** `400 INVALID_STATUS_TRANSITION`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `409 UNBILLED_PARTS`.

---

### `PATCH /api/jobs/:id/labour` — **planned**

- **Who may call it:** Any authenticated user
- **Request body:**

```json
{ "labourCharge": 12000 }
```

- **Validation:** `labourCharge` must be a whole integer `>= 0` (XAF).
- **Response `200 OK`:** Updated job card object with recalculated `total`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

### `POST /api/jobs/:id/parts` — **planned**

- **Who may call it:** Any authenticated user
- **Request body:**

```json
{
  "partId": 1,
  "quantity": 1,
  "billed": true
}
```

- **Transaction rules:**
  1. Check part exists (`404`) and `quantity` is a positive integer (`400`).
  2. Check `quantity <= part.quantity`. If short, roll back and return `409` with `{ "error": "INSUFFICIENT_STOCK", "message": "Only N in stock" }`.
  3. Copy `part.unitPrice` into the job-part row so later price edits do not rewrite past bills.
  4. Insert job-part row and decrease `parts.quantity` in one database transaction.
- **Response `201 Created`:** Updated job card object.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `409 INSUFFICIENT_STOCK`.

---

### `PATCH /api/jobs/:id/parts/:lineId` — **planned**

- **Who may call it:** Any authenticated user
- **Request body:**

```json
{ "billed": true }
```

- **Response `200 OK`:** Updated job card object.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

### `DELETE /api/jobs/:id/parts/:lineId` — **planned**

- **Who may call it:** Any authenticated user
- **Transaction rule:** Deletes the job-part row and adds `quantity` back to `parts.quantity` in one transaction.
- **Response `200 OK`:** Updated job card object.
- **Errors:** `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

### `GET /api/parts` — **planned**

- **Who may call it:** Any authenticated user
- **Query params:** `?low=true` returns only parts where `quantity <= minQuantity`.
- **Response `200 OK`:**

```json
[
  {
    "id": 1,
    "name": "Brake Pads (Front)",
    "unit": "set",
    "unitPrice": 18500,
    "quantity": 3,
    "minQuantity": 4
  }
]
```

---

### `POST /api/parts` — **planned**

- **Who may call it:** `owner` only
- **Request body:**

```json
{
  "name": "Brake Pads (Front)",
  "unit": "set",
  "unitPrice": 18500,
  "quantity": 5,
  "minQuantity": 4
}
```

- **Response `201 Created`:** Created part object.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`.

---

### `PATCH /api/parts/:id` — **planned**

- **Who may call it:** `owner` only
- **Request body:** `{ "unitPrice"?: int>=0, "minQuantity"?: int>=0 }` (at least one required).
- **Response `200 OK`:** Updated part object.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

---

### `POST /api/parts/:id/restock` — **planned**

- **Who may call it:** `owner` only
- **Request body:** `{ "quantity": 5 }` (positive whole integer).
- **Response `200 OK`:** Updated part object with increased stock.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

---

### `GET /api/reports/daily?date=YYYY-MM-DD` — **planned**

- **Who may call it:** `owner` only
- **Response `200 OK`:**

```json
{
  "date": "2026-12-24",
  "jobCount": 1,
  "partsTotal": 36000,
  "labourTotal": 7500,
  "total": 43500,
  "history": [
    {
      "date": "2026-12-24",
      "jobCount": 1,
      "partsTotal": 36000,
      "labourTotal": 7500,
      "total": 43500
    }
  ],
  "lowStockParts": [
    {
      "id": 9,
      "name": "Fuel Filter",
      "unit": "piece",
      "unitPrice": 6000,
      "quantity": 1,
      "minQuantity": 4
    }
  ]
}
```

- **Errors:** `401 UNAUTHORIZED`, `403 FORBIDDEN`.

---

## Needs from the Back End

Everything the WrenchCard front end already calls in `public/js/api.js` (currently backed by the mock layer):

1. **Static serving & database alignment:**
   - Mount `app.use(express.static(path.join(__dirname, '..', '..', 'public')))` in Express so one server serves both pages and `/api` (no CORS needed).
   - Current `backend/src/config/db.js` uses `mysql2`, `cors`, and `helmet` — confirm with the group whether v1.0 stays on SQLite (`node:sqlite`, per course rules) or MySQL, and record the decision in `docs/decisions.md`.
2. **Authentication & roles:**
   - `POST /api/auth/login` returning `{ token, user: { id, name, phone, role } }` with roles `'owner'` and `'mechanic'`.
   - `POST /api/auth/logout` and Bearer token middleware returning `401` when missing/invalid and `403` when wrong role.
   - `GET /api/users?role=mechanic` so New Job Card can list mechanics.
3. **Job cards:**
   - `GET /api/jobs` (supporting optional `status`, `search`, `mechanicId`, newest first).
   - `POST /api/jobs`, `GET /api/jobs/:id`.
   - `PATCH /api/jobs/:id/status` enforcing no-skip transitions and `409 UNBILLED_PARTS` before `completed` / `collected`.
   - `PATCH /api/jobs/:id/labour` enforcing whole XAF integers `>= 0`.
4. **Job card parts (transactions):**
   - `POST /api/jobs/:id/parts` decreasing stock atomically, returning `409` with `"Only N in stock"` if short, and snapshotting `unitPrice`.
   - `PATCH /api/jobs/:id/parts/:lineId` toggling `billed` boolean.
   - `DELETE /api/jobs/:id/parts/:lineId` returning stock atomically.
5. **Parts & stock (owner only for writes):**
   - `GET /api/parts` (with `?low=true` where `quantity <= minQuantity`).
   - `POST /api/parts`, `PATCH /api/parts/:id` (`unitPrice`, `minQuantity`), `POST /api/parts/:id/restock` (`quantity`).
6. **Daily report (owner only):**
   - `GET /api/reports/daily?date=YYYY-MM-DD` returning `{ date, jobCount, partsTotal, labourTotal, total, history, lowStockParts }` using local **`Africa/Douala` (UTC+1)** date boundaries so late-night jobs (00:00–00:59) land on the right day.
7. **Seed script & `.http` tests:**
   - Seed demo owner, mechanics, parts (some at/below alert level), and sample job cards for the class demo.
   - Keep `requests/*.http` covering success and failure cases for every endpoint.
8. **Error shape:**
   - Always return `{ "error": "CODE", "message": "Human text" }` with HTTP `400`, `401`, `403`, `404`, or `409`.
   - For insufficient stock, format `message` as `"Only N in stock"`.
