import { Router } from 'express';
import { pool } from '../db/pool.js';
import { badRequest, handleDatabaseError, parseId, parsePagination, requireGarageRoles } from '../middleware/garageAccess.js';

const router = Router();
const staffAccess = requireGarageRoles('garage_admin', 'secretary');
const fields = 'id, public_id, customer_id, registration_number, chassis_number, engine_number, brand, model, model_year, created_at, updated_at';

router.get('/', staffAccess, async (req, res) => {
  const paging = parsePagination(req.query);
  if (!paging) return badRequest(res, 'limit must be 1–100 and offset must be a non-negative integer.');
  const registration = typeof req.query.registrationNumber === 'string' ? req.query.registrationNumber.trim() : '';
  try {
    const result = await pool.query(`SELECT ${fields} FROM vehicles WHERE garage_id = $1 AND ($2 = '' OR registration_number ILIKE '%' || $2 || '%') ORDER BY registration_number, id LIMIT $3 OFFSET $4`, [req.user.garageId, registration, paging.limit, paging.offset]);
    return res.json({ data: result.rows, pagination: paging });
  } catch (error) { return handleDatabaseError(error, res); }
});

router.get('/:vehicleId', staffAccess, async (req, res) => {
  const id = parseId(req.params.vehicleId);
  if (!id) return badRequest(res, 'vehicleId must be a positive integer.');
  try {
    const result = await pool.query(`SELECT ${fields} FROM vehicles WHERE garage_id = $1 AND id = $2`, [req.user.garageId, id]);
    if (!result.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Vehicle not found.' } });
    return res.json({ data: result.rows[0] });
  } catch (error) { return handleDatabaseError(error, res); }
});

router.patch('/:vehicleId', staffAccess, async (req, res) => {
  const id = parseId(req.params.vehicleId);
  if (!id) return badRequest(res, 'vehicleId must be a positive integer.');
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return badRequest(res, 'A JSON object is required.');
  const allowed = { registration_number: 40, chassis_number: 80, engine_number: 80, brand: 100, model: 100, model_year: null };
  const entries = [];
  for (const [key, value] of Object.entries(body)) {
    if (!Object.hasOwn(allowed, key)) return badRequest(res, `Field ${key} cannot be updated.`);
    if (key === 'model_year') {
      if (value !== null && (!Number.isInteger(value) || value < 1886 || value > 2200)) return badRequest(res, 'model_year must be null or a whole year between 1886 and 2200.');
      entries.push([key, value]);
    } else if (key === 'registration_number' || key === 'brand' || key === 'model') {
      if (typeof value !== 'string' || !value.trim() || value.trim().length > allowed[key]) return badRequest(res, `${key} must be non-empty text with at most ${allowed[key]} characters.`);
      entries.push([key, value.trim()]);
    } else {
      if (value !== null && (typeof value !== 'string' || value.trim().length > allowed[key])) return badRequest(res, `${key} must be text with at most ${allowed[key]} characters, or null.`);
      entries.push([key, typeof value === 'string' ? value.trim() || null : value]);
    }
  }
  if (!entries.length) return badRequest(res, 'Provide at least one vehicle field to update.');
  const setSql = entries.map(([key], i) => `${key} = $${i + 3}`).join(', ');
  try {
    const result = await pool.query(`UPDATE vehicles SET ${setSql}, updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2 RETURNING ${fields}`, [req.user.garageId, id, ...entries.map(([, value]) => value)]);
    if (!result.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Vehicle not found.' } });
    return res.json({ data: result.rows[0] });
  } catch (error) { return handleDatabaseError(error, res); }
});

router.get('/:vehicleId/service-history', staffAccess, async (req, res) => {
  const id = parseId(req.params.vehicleId);
  const paging = parsePagination(req.query);
  if (!id) return badRequest(res, 'vehicleId must be a positive integer.');
  if (!paging) return badRequest(res, 'limit must be 1–100 and offset must be a non-negative integer.');
  try {
    const result = await pool.query(`SELECT j.id, j.public_id, j.job_number, j.status, j.mileage_km, j.customer_complaint, j.expected_completion_at, j.created_at, j.updated_at FROM job_cards j JOIN vehicles v ON v.garage_id = j.garage_id AND v.id = j.vehicle_id AND v.customer_id = j.customer_id WHERE j.garage_id = $1 AND v.id = $2 ORDER BY j.created_at DESC, j.id DESC LIMIT $3 OFFSET $4`, [req.user.garageId, id, paging.limit, paging.offset]);
    return res.json({ data: result.rows, pagination: paging });
  } catch (error) { return handleDatabaseError(error, res); }
});

export default router;
