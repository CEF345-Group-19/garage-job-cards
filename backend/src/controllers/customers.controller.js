const crypto = require('crypto');
const db = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { FINISHED_STATUSES } = require('../config/constants');
const {
  isUuid, cleanPhone, validateCustomer, parsePaging, paged, escapeLike, qs,
} = require('../utils/validators');

const COLS = 'id, first_name, last_name, phone, email, address, registered_at, updated_at';
const garageOf = (req) => req.user.garage_id ?? null;

async function findCustomer(req, id) {
  if (!isUuid(id)) return null;
  const { rows } = await db.query(
    `SELECT ${COLS} FROM customers WHERE id = $1 AND garage_id IS NOT DISTINCT FROM $2`,
    [id, garageOf(req)]
  );
  return rows[0] || null;
}

exports.create = asyncHandler(async (req, res) => {
  const d = validateCustomer(req.body);
  const { rows } = await db.query(
    `INSERT INTO customers (id, garage_id, first_name, last_name, phone, email, address)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${COLS}`,
    [crypto.randomUUID(), garageOf(req), d.first_name, d.last_name, d.phone, d.email, d.address]
  );
  res.status(201).json(rows[0]);
});

// Filters: ?search= (name, phone or email), ?name=, ?phone=, ?email=; paging: ?page=&limit=
exports.list = asyncHandler(async (req, res) => {
  const paging = parsePaging(req.query);
  const params = [garageOf(req)];
  const where = ['garage_id IS NOT DISTINCT FROM $1'];
  const bind = (v) => {
    params.push(v);
    return `$${params.length}`;
  };
  const like = (s) => `%${escapeLike(s)}%`;
  const nameSql = (p) =>
    `((first_name || ' ' || last_name) ILIKE ${p} OR (last_name || ' ' || first_name) ILIKE ${p})`;

  const { search, name, phone, email } = req.query;
  if (qs(search)) {
    const p = bind(like(qs(search)));
    const ph = bind(like(cleanPhone(qs(search))));
    where.push(`(${nameSql(p)} OR email ILIKE ${p} OR phone LIKE ${ph})`);
  }
  if (qs(name)) where.push(nameSql(bind(like(qs(name)))));
  if (qs(phone)) where.push(`phone LIKE ${bind(like(cleanPhone(qs(phone))))}`);
  if (qs(email)) where.push(`email ILIKE ${bind(like(qs(email)))}`);

  const clause = where.join(' AND ');
  const total = (
    await db.query(`SELECT count(*)::int AS n FROM customers WHERE ${clause}`, params)
  ).rows[0].n;
  const { rows } = await db.query(
    `SELECT ${COLS} FROM customers WHERE ${clause}
     ORDER BY last_name, first_name, id
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, paging.limit, paging.offset]
  );
  res.json(paged(rows, total, paging));
});

exports.get = asyncHandler(async (req, res) => {
  const customer = await findCustomer(req, req.params.id);
  if (!customer) throw httpError(404, 'Customer not found');
  res.json(customer);
});

exports.update = asyncHandler(async (req, res) => {
  const existing = await findCustomer(req, req.params.id);
  if (!existing) throw httpError(404, 'Customer not found');

  const data = validateCustomer(req.body, { partial: true });
  const keys = Object.keys(data);
  if (!keys.length) throw httpError(400, 'No fields to update');

  const sets = keys.map((k, i) => `${k} = $${i + 1}`);
  const { rows } = await db.query(
    `UPDATE customers SET ${sets.join(', ')}, updated_at = now()
     WHERE id = $${keys.length + 1} RETURNING ${COLS}`,
    [...keys.map((k) => data[k]), existing.id]
  );
  res.json(rows[0]);
});

exports.remove = asyncHandler(async (req, res) => {
  const existing = await findCustomer(req, req.params.id);
  if (!existing) throw httpError(404, 'Customer not found');

  const active = await db.query(
    `SELECT count(*)::int AS n FROM job_cards
     WHERE customer_id = $1 AND NOT (status = ANY($2::text[]))`,
    [existing.id, FINISHED_STATUSES]
  );
  if (active.rows[0].n > 0) {
    throw httpError(409, 'Customer has jobs in progress and cannot be deleted until they are complete');
  }

  // Vehicles and finished job cards still reference the customer (ON DELETE RESTRICT),
  // so a customer with vehicles or service history is refused by the database (409).
  await db.query('DELETE FROM customers WHERE id = $1', [existing.id]);
  res.json({ message: 'Customer deleted' });
});
