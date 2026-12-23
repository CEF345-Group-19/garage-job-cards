const db = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const {
  isUuid, normalizePlate, validateVehicle, parsePaging, paged, escapeLike, qs,
} = require('../utils/validators');

const COLS = `v.id, v.customer_id, (c.first_name || ' ' || c.last_name) AS owner_name,
  v.make, v.model, v.year, v.plate_number, v.color, v.chassis_number, v.engine_number,
  v.registered_at, v.updated_at`;
const FROM = 'FROM vehicles v JOIN customers c ON c.id = v.customer_id';

const garageOf = (req) => req.user.garage_id ?? null;
const isVehicleId = (id) => /^[1-9]\d{0,8}$/.test(id);

// Same garage only; a logged-in customer only ever sees vehicles of their own customer record.
function scope(req) {
  const params = [garageOf(req)];
  const where = ['v.garage_id IS NOT DISTINCT FROM $1'];
  if (req.user.role === 'customer') {
    params.push(req.user.id);
    where.push(`c.user_id = $${params.length}`);
  }
  return { params, where };
}

async function fetchVehicle(req, id) {
  if (!isVehicleId(String(id))) return null;
  const { params, where } = scope(req);
  params.push(id);
  const { rows } = await db.query(
    `SELECT ${COLS} ${FROM} WHERE ${where.join(' AND ')} AND v.id = $${params.length}`,
    params
  );
  return rows[0] || null;
}

async function resolveCustomer(req, id) {
  if (!isUuid(id)) {
    throw httpError(400, 'Validation failed', [
      { field: 'customer_id', message: 'customer_id is required and must be a valid customer id' },
    ]);
  }
  const { rows } = await db.query(
    'SELECT id FROM customers WHERE id = $1 AND garage_id IS NOT DISTINCT FROM $2',
    [id, garageOf(req)]
  );
  if (!rows[0]) {
    throw httpError(400, 'Validation failed', [
      { field: 'customer_id', message: 'customer not found' },
    ]);
  }
  return id;
}

async function listVehicles(req, res, customerId) {
  const paging = parsePaging(req.query);
  const { params, where } = scope(req);
  const bind = (v) => {
    params.push(v);
    return `$${params.length}`;
  };
  const like = (s) => `%${escapeLike(s)}%`;

  const wanted = customerId || qs(req.query.customer_id);
  if (wanted) {
    if (!isUuid(wanted)) {
      throw httpError(400, 'Validation failed', [
        { field: 'customer_id', message: 'customer_id must be a valid customer id' },
      ]);
    }
    where.push(`v.customer_id = ${bind(wanted)}`);
  }
  if (qs(req.query.plate)) {
    where.push(`v.plate_number ILIKE ${bind(like(normalizePlate(qs(req.query.plate))))}`);
  }
  if (qs(req.query.search)) {
    const p = bind(like(qs(req.query.search)));
    where.push(
      `(v.plate_number ILIKE ${p} OR v.make ILIKE ${p} OR v.model ILIKE ${p}
        OR (c.first_name || ' ' || c.last_name) ILIKE ${p})`
    );
  }

  const clause = where.join(' AND ');
  const total = (
    await db.query(`SELECT count(*)::int AS n ${FROM} WHERE ${clause}`, params)
  ).rows[0].n;
  const { rows } = await db.query(
    `SELECT ${COLS} ${FROM} WHERE ${clause}
     ORDER BY v.registered_at DESC, v.id DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, paging.limit, paging.offset]
  );
  res.json(paged(rows, total, paging));
}

exports.list = asyncHandler((req, res) => listVehicles(req, res, null));

exports.listByCustomer = asyncHandler(async (req, res) => {
  if (!isUuid(req.params.id)) throw httpError(404, 'Customer not found');
  const { rows } = await db.query(
    'SELECT id FROM customers WHERE id = $1 AND garage_id IS NOT DISTINCT FROM $2',
    [req.params.id, garageOf(req)]
  );
  if (!rows[0]) throw httpError(404, 'Customer not found');
  return listVehicles(req, res, req.params.id);
});

exports.get = asyncHandler(async (req, res) => {
  const vehicle = await fetchVehicle(req, req.params.id);
  if (!vehicle) throw httpError(404, 'Vehicle not found');
  res.json(vehicle);
});

exports.create = asyncHandler(async (req, res) => {
  const d = validateVehicle(req.body);
  const customerId = await resolveCustomer(req, req.body && req.body.customer_id);
  const { rows } = await db.query(
    `INSERT INTO vehicles
       (garage_id, customer_id, make, model, year, plate_number, color, chassis_number, engine_number)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [
      garageOf(req), customerId, d.make, d.model, d.year, d.plate_number, d.color,
      d.chassis_number ?? null, d.engine_number ?? null,
    ]
  );
  res.status(201).json(await fetchVehicle(req, rows[0].id));
});

exports.update = asyncHandler(async (req, res) => {
  const existing = await fetchVehicle(req, req.params.id);
  if (!existing) throw httpError(404, 'Vehicle not found');

  const data = validateVehicle(req.body, { partial: true });
  if (req.body && req.body.customer_id !== undefined) {
    data.customer_id = await resolveCustomer(req, req.body.customer_id);
  }
  const keys = Object.keys(data);
  if (!keys.length) throw httpError(400, 'No fields to update');

  const sets = keys.map((k, i) => `${k} = $${i + 1}`);
  await db.query(
    `UPDATE vehicles SET ${sets.join(', ')}, updated_at = now() WHERE id = $${keys.length + 1}`,
    [...keys.map((k) => data[k]), existing.id]
  );
  res.json(await fetchVehicle(req, existing.id));
});

exports.remove = asyncHandler(async (req, res) => {
  const existing = await fetchVehicle(req, req.params.id);
  if (!existing) throw httpError(404, 'Vehicle not found');
  // A vehicle with job cards is refused by the database (ON DELETE RESTRICT) -> 409.
  await db.query('DELETE FROM vehicles WHERE id = $1', [existing.id]);
  res.json({ message: 'Vehicle deleted' });
});

// Every past job on the vehicle, newest first.
exports.history = asyncHandler(async (req, res) => {
  const vehicle = await fetchVehicle(req, req.params.id);
  if (!vehicle) throw httpError(404, 'Vehicle not found');
  const { rows } = await db.query(
    `SELECT id, status, complaint, work_done, mileage, created_at, completed_at
     FROM job_cards WHERE vehicle_id = $1 ORDER BY created_at DESC, id DESC`,
    [vehicle.id]
  );
  res.json({ vehicle, total_jobs: rows.length, jobs: rows });
});
