import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { badRequest, handleDatabaseError, parseId, parsePagination, requireGarageRoles } from '../middleware/garageAccess.js';

const router = Router();
const staffAccess = requireGarageRoles('garage_admin', 'secretary');
const fields = 'id, public_id, full_name, phone_number, email, alternative_phone, created_at, updated_at';

function optionalText(value, name, maxLength) {
  if (value === undefined || value === null || value === '') return { value: null };
  if (typeof value !== 'string' || value.trim().length > maxLength) return { error: `${name} must be text with at most ${maxLength} characters.` };
  return { value: value.trim() };
}

function validateCustomer(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'A JSON object is required.' };
  const result = {};
  if (!partial || Object.hasOwn(body, 'full_name')) {
    if (typeof body.full_name !== 'string' || !body.full_name.trim() || body.full_name.trim().length > 180) return { error: 'full_name is required and must be at most 180 characters.' };
    result.full_name = body.full_name.trim();
  }
  if (!partial || Object.hasOwn(body, 'phone_number')) {
    if (typeof body.phone_number !== 'string' || !body.phone_number.trim() || body.phone_number.trim().length > 30) return { error: 'phone_number is required and must be at most 30 characters.' };
    result.phone_number = body.phone_number.trim();
  }
  for (const [key, label, max] of [['email', 'email', 255], ['alternative_phone', 'alternative_phone', 30]]) {
    if (Object.hasOwn(body, key)) {
      const parsed = optionalText(body[key], label, max);
      if (parsed.error) return parsed;
      if (key === 'email' && parsed.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsed.value)) return { error: 'email must be a valid email address.' };
      result[key] = parsed.value;
    } else if (!partial) result[key] = null;
  }
  if (partial && Object.keys(result).length === 0) return { error: 'Provide at least one customer field to update.' };
  return { value: result };
}

function validateVehicle(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'A JSON object is required.' };
  const result = {};
  for (const [key, max] of [['registration_number', 40], ['brand', 100], ['model', 100]]) {
    if (typeof body[key] !== 'string' || !body[key].trim() || body[key].trim().length > max) return { error: `${key} is required and must be at most ${max} characters.` };
    result[key] = body[key].trim();
  }
  for (const [key, max] of [['chassis_number', 80], ['engine_number', 80]]) {
    const parsed = optionalText(body[key], key, max);
    if (parsed.error) return parsed;
    result[key] = parsed.value;
  }
  if (body.model_year === undefined || body.model_year === null || body.model_year === '') result.model_year = null;
  else if (!Number.isInteger(body.model_year) || body.model_year < 1886 || body.model_year > 2200) return { error: 'model_year must be a whole year between 1886 and 2200.' };
  else result.model_year = body.model_year;
  return { value: result };
}

router.get('/', staffAccess, async (req, res) => {
  const paging = parsePagination(req.query);
  if (!paging) return badRequest(res, 'limit must be 1–100 and offset must be a non-negative integer.');
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  try {
    const result = await pool.query(
      `SELECT ${fields} FROM customers WHERE garage_id = $1 AND ($2 = '' OR full_name ILIKE '%' || $2 || '%' OR phone_number ILIKE '%' || $2 || '%') ORDER BY full_name, id LIMIT $3 OFFSET $4`,
      [req.user.garageId, search, paging.limit, paging.offset],
    );
    return res.json({ data: result.rows, pagination: paging });
  } catch (error) { return handleDatabaseError(error, res); }
});

router.post('/', staffAccess, async (req, res) => {
  const parsed = validateCustomer(req.body);
  if (parsed.error) return badRequest(res, parsed.error);
  const c = parsed.value;
  try {
    const result = await pool.query(
      `INSERT INTO customers (garage_id, public_id, full_name, phone_number, email, alternative_phone) VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${fields}`,
      [req.user.garageId, randomUUID(), c.full_name, c.phone_number, c.email, c.alternative_phone],
    );
    return res.status(201).json({ data: result.rows[0] });
  } catch (error) { return handleDatabaseError(error, res); }
});

router.get('/:customerId', staffAccess, async (req, res) => {
  const id = parseId(req.params.customerId);
  if (!id) return badRequest(res, 'customerId must be a positive integer.');
  try {
    const result = await pool.query(`SELECT ${fields} FROM customers WHERE garage_id = $1 AND id = $2`, [req.user.garageId, id]);
    if (!result.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Customer not found.' } });
    return res.json({ data: result.rows[0] });
  } catch (error) { return handleDatabaseError(error, res); }
});

router.patch('/:customerId', staffAccess, async (req, res) => {
  const id = parseId(req.params.customerId);
  if (!id) return badRequest(res, 'customerId must be a positive integer.');
  const parsed = validateCustomer(req.body, true);
  if (parsed.error) return badRequest(res, parsed.error);
  const entries = Object.entries(parsed.value);
  const setSql = entries.map(([key], i) => `${key} = $${i + 3}`).join(', ');
  try {
    const result = await pool.query(`UPDATE customers SET ${setSql}, updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2 RETURNING ${fields}`, [req.user.garageId, id, ...entries.map(([, value]) => value)]);
    if (!result.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Customer not found.' } });
    return res.json({ data: result.rows[0] });
  } catch (error) { return handleDatabaseError(error, res); }
});

router.get('/:customerId/vehicles', staffAccess, async (req, res) => {
  const id = parseId(req.params.customerId);
  const paging = parsePagination(req.query);
  if (!id) return badRequest(res, 'customerId must be a positive integer.');
  if (!paging) return badRequest(res, 'limit must be 1–100 and offset must be a non-negative integer.');
  try {
    const result = await pool.query('SELECT id, public_id, customer_id, registration_number, chassis_number, engine_number, brand, model, model_year, created_at, updated_at FROM vehicles WHERE garage_id = $1 AND customer_id = $2 ORDER BY registration_number, id LIMIT $3 OFFSET $4', [req.user.garageId, id, paging.limit, paging.offset]);
    return res.json({ data: result.rows, pagination: paging });
  } catch (error) { return handleDatabaseError(error, res); }
});

router.post('/:customerId/vehicles', staffAccess, async (req, res) => {
  const customerId = parseId(req.params.customerId);
  if (!customerId) return badRequest(res, 'customerId must be a positive integer.');
  const parsed = validateVehicle(req.body);
  if (parsed.error) return badRequest(res, parsed.error);
  const v = parsed.value;
  try {
    const result = await pool.query('INSERT INTO vehicles (garage_id, customer_id, public_id, registration_number, chassis_number, engine_number, brand, model, model_year) SELECT $1, c.id, $2, $3, $4, $5, $6, $7, $8 FROM customers c WHERE c.garage_id = $1 AND c.id = $9 RETURNING id, public_id, customer_id, registration_number, chassis_number, engine_number, brand, model, model_year, created_at, updated_at', [req.user.garageId, randomUUID(), v.registration_number, v.chassis_number, v.engine_number, v.brand, v.model, v.model_year, customerId]);
    if (!result.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Customer not found.' } });
    return res.status(201).json({ data: result.rows[0] });
  } catch (error) { return handleDatabaseError(error, res); }
});

export default router;
