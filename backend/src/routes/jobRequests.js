import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { badRequest, parseId, parsePagination } from '../middleware/garageAccess.js';

const router = Router();
const STAFF_ROLES = new Set(['garage_admin', 'secretary']);

function isGarageStaff(user) {
  return STAFF_ROLES.has(user.role) && Boolean(user.garageId);
}

function parseOptionalInteger(value, name, max) {
  if (value === undefined || value === null || value === '') return { value: null };
  if (!Number.isInteger(value) || value < 0 || value > max) return { error: `${name} must be a whole number between 0 and ${max}.` };
  return { value };
}

function validateReception(body) {
  if (body === undefined) body = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'A JSON object is required.' };
  const visibleDamage = body.visible_damage ?? null;
  if (visibleDamage !== null && (typeof visibleDamage !== 'string' || visibleDamage.trim().length > 4000)) return { error: 'visible_damage must be text with at most 4000 characters, or null.' };
  const accessories = body.available_accessories ?? [];
  if (!Array.isArray(accessories) || accessories.length > 50 || accessories.some((item) => typeof item !== 'string' || !item.trim() || item.trim().length > 120)) {
    return { error: 'available_accessories must be a list of up to 50 non-empty text items, each at most 120 characters.' };
  }
  const expectedCompletionAt = body.expected_completion_at ?? null;
  if (expectedCompletionAt !== null && (typeof expectedCompletionAt !== 'string' || !Number.isFinite(Date.parse(expectedCompletionAt)))) {
    return { error: 'expected_completion_at must be a valid date and time, or null.' };
  }
  return { value: { visibleDamage: visibleDamage?.trim() || null, accessories: accessories.map((item) => item.trim()), expectedCompletionAt: expectedCompletionAt ? new Date(expectedCompletionAt).toISOString() : null } };
}

async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const requestProjection = `r.id, r.public_id, r.customer_id, r.vehicle_id, r.customer_complaint,
  r.mileage_km, r.fuel_level_percent, r.status, r.review_note, r.reviewed_at, r.job_card_id, r.created_at,
  v.registration_number, v.brand, v.model`;

router.post('/', requireAuthenticatedUser, async (req, res, next) => {
  if (req.user.role !== 'customer' || !req.user.customerId || !req.user.garageId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'A customer account is required to request service.' } });
  }
  const vehicleId = parseId(String(req.body?.vehicle_id ?? ''));
  if (!vehicleId) return badRequest(res, 'vehicle_id must be a positive integer.');
  const complaint = req.body?.customer_complaint;
  if (typeof complaint !== 'string' || !complaint.trim() || complaint.trim().length > 4000) return badRequest(res, 'customer_complaint is required and must be at most 4000 characters.');
  const mileage = parseOptionalInteger(req.body?.mileage_km, 'mileage_km', 2_147_483_647);
  if (mileage.error) return badRequest(res, mileage.error);
  const fuel = parseOptionalInteger(req.body?.fuel_level_percent, 'fuel_level_percent', 100);
  if (fuel.error) return badRequest(res, fuel.error);
  try {
    const result = await pool.query(
      `INSERT INTO customer_job_requests (garage_id, customer_id, vehicle_id, requested_by_user_id, public_id, customer_complaint, mileage_km, fuel_level_percent)
       SELECT $1, c.id, v.id, $4, $5, $6, $7, $8 FROM customers c JOIN vehicles v ON v.garage_id = c.garage_id AND v.customer_id = c.id
       WHERE c.garage_id = $1 AND c.id = $2 AND v.id = $3
       RETURNING id, public_id, customer_id, vehicle_id, customer_complaint, mileage_km, fuel_level_percent, status, created_at`,
      [req.user.garageId, req.user.customerId, vehicleId, req.user.id, randomUUID(), complaint.trim(), mileage.value, fuel.value],
    );
    if (!result.rowCount) return res.status(404).json({ error: { code: 'VEHICLE_NOT_FOUND', message: 'Vehicle not found in your garage account.' } });
    return res.status(201).json({ data: result.rows[0] });
  } catch (error) { return next(error); }
});

router.get('/', requireAuthenticatedUser, async (req, res, next) => {
  const paging = parsePagination(req.query);
  if (!paging) return badRequest(res, 'limit must be 1–100 and offset must be a non-negative integer.');
  const status = req.query.status === undefined ? null : req.query.status;
  if (status !== null && !['pending', 'accepted', 'rejected'].includes(status)) return badRequest(res, 'status must be pending, accepted, or rejected.');
  if (!isGarageStaff(req.user) && !(req.user.role === 'customer' && req.user.customerId && req.user.garageId)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You do not have permission to view service requests.' } });
  }
  const customerClause = isGarageStaff(req.user) ? '' : ' AND r.customer_id = $3';
  const values = isGarageStaff(req.user)
    ? [req.user.garageId, status, paging.limit, paging.offset]
    : [req.user.garageId, status, req.user.customerId, paging.limit, paging.offset];
  const limitSlot = isGarageStaff(req.user) ? 3 : 4;
  try {
    const result = await pool.query(
      `SELECT ${requestProjection} FROM customer_job_requests r JOIN vehicles v ON v.garage_id = r.garage_id AND v.id = r.vehicle_id
       WHERE r.garage_id = $1 AND ($2::varchar IS NULL OR r.status = $2)${customerClause}
       ORDER BY r.created_at DESC, r.id DESC LIMIT $${limitSlot} OFFSET $${limitSlot + 1}`,
      values,
    );
    return res.json({ data: result.rows, pagination: paging });
  } catch (error) { return next(error); }
});

router.get('/:requestId', requireAuthenticatedUser, async (req, res, next) => {
  const requestId = parseId(req.params.requestId);
  if (!requestId) return badRequest(res, 'requestId must be a positive integer.');
  if (!isGarageStaff(req.user) && !(req.user.role === 'customer' && req.user.customerId && req.user.garageId)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You do not have permission to view this request.' } });
  }
  const customerClause = isGarageStaff(req.user) ? '' : ' AND r.customer_id = $3';
  const values = isGarageStaff(req.user) ? [req.user.garageId, requestId] : [req.user.garageId, requestId, req.user.customerId];
  try {
    const result = await pool.query(
      `SELECT ${requestProjection} FROM customer_job_requests r JOIN vehicles v ON v.garage_id = r.garage_id AND v.id = r.vehicle_id
       WHERE r.garage_id = $1 AND r.id = $2${customerClause}`,
      values,
    );
    if (!result.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Service request not found.' } });
    return res.json({ data: result.rows[0] });
  } catch (error) { return next(error); }
});

router.post('/:requestId/accept', requireAuthenticatedUser, async (req, res, next) => {
  const requestId = parseId(req.params.requestId);
  if (!requestId) return badRequest(res, 'requestId must be a positive integer.');
  if (!isGarageStaff(req.user)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage administrator or secretary permission is required.' } });
  const reception = validateReception(req.body);
  if (reception.error) return badRequest(res, reception.error);
  try {
    const result = await inTransaction(async (client) => {
      const request = await client.query(
        `SELECT r.id, r.public_id, r.customer_id, r.vehicle_id, r.customer_complaint, r.mileage_km, r.fuel_level_percent, r.status
         FROM customer_job_requests r WHERE r.garage_id = $1 AND r.id = $2 FOR UPDATE`,
        [req.user.garageId, requestId],
      );
      if (!request.rowCount) return { missing: true };
      if (request.rows[0].status !== 'pending') return { conflict: true };
      await client.query('SELECT id FROM garages WHERE id = $1 FOR UPDATE', [req.user.garageId]);
      const clock = await client.query('SELECT EXTRACT(YEAR FROM CURRENT_DATE)::integer AS year');
      const prefix = `JC-${clock.rows[0].year}-`;
      const sequence = await client.query('SELECT COUNT(*)::integer + 1 AS next_number FROM job_cards WHERE garage_id = $1 AND job_number LIKE $2', [req.user.garageId, `${prefix}%`]);
      const jobNumber = `${prefix}${String(sequence.rows[0].next_number).padStart(4, '0')}`;
      const row = request.rows[0];
      const jobCard = await client.query(
        `INSERT INTO job_cards (garage_id, branch_id, customer_id, vehicle_id, created_by_user_id, public_id, job_number, status, mileage_km, fuel_level_percent, customer_complaint, expected_completion_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'received', $8, $9, $10, $11)
         RETURNING id, public_id, job_number, status, customer_id, vehicle_id, mileage_km, fuel_level_percent, customer_complaint, expected_completion_at, created_at`,
        [req.user.garageId, req.user.branchId ?? null, row.customer_id, row.vehicle_id, req.user.id, randomUUID(), jobNumber, row.mileage_km, row.fuel_level_percent, row.customer_complaint, reception.value.expectedCompletionAt],
      );
      const createdJob = jobCard.rows[0];
      const vehicleReception = await client.query(
        `INSERT INTO vehicle_receptions (garage_id, job_card_id, received_by_user_id, visible_damage, available_accessories)
         VALUES ($1, $2, $3, $4, $5::jsonb)
         RETURNING id, job_card_id, received_by_user_id, received_at, visible_damage, available_accessories`,
        [req.user.garageId, createdJob.id, req.user.id, reception.value.visibleDamage, JSON.stringify(reception.value.accessories)],
      );
      await client.query(
        "UPDATE customer_job_requests SET status = 'accepted', reviewed_by_user_id = $3, reviewed_at = CURRENT_TIMESTAMP, job_card_id = $4 WHERE garage_id = $1 AND id = $2",
        [req.user.garageId, requestId, req.user.id, createdJob.id],
      );
      await client.query(
        `INSERT INTO notifications (garage_id, recipient_user_id, notification_type, payload)
         SELECT $1, r.requested_by_user_id, 'customer_job_request_accepted', jsonb_build_object('requestPublicId', $2, 'jobNumber', $3)
         FROM customer_job_requests r WHERE r.garage_id = $1 AND r.id = $4`,
        [req.user.garageId, row.public_id, createdJob.job_number, requestId],
      );
      return { jobCard: createdJob, reception: vehicleReception.rows[0] };
    });
    if (result.missing) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Service request not found.' } });
    if (result.conflict) return res.status(409).json({ error: { code: 'REQUEST_ALREADY_REVIEWED', message: 'Only a pending request can be accepted.' } });
    return res.status(201).json({ data: result });
  } catch (error) { return next(error); }
});

router.post('/:requestId/reject', requireAuthenticatedUser, async (req, res, next) => {
  const requestId = parseId(req.params.requestId);
  if (!requestId) return badRequest(res, 'requestId must be a positive integer.');
  if (!isGarageStaff(req.user)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage administrator or secretary permission is required.' } });
  const note = req.body?.review_note ?? null;
  if (note !== null && (typeof note !== 'string' || note.trim().length > 1000)) return badRequest(res, 'review_note must be text with at most 1000 characters, or null.');
  try {
    const rejected = await inTransaction(async (client) => {
      const result = await client.query(
        `UPDATE customer_job_requests SET status = 'rejected', reviewed_by_user_id = $3, reviewed_at = CURRENT_TIMESTAMP, review_note = $4
         WHERE garage_id = $1 AND id = $2 AND status = 'pending' RETURNING id, public_id, status, review_note, reviewed_at`,
        [req.user.garageId, requestId, req.user.id, note?.trim() || null],
      );
      if (!result.rowCount) return null;
      await client.query(
        `INSERT INTO notifications (garage_id, recipient_user_id, notification_type, payload)
         SELECT $1, r.requested_by_user_id, 'customer_job_request_rejected', jsonb_build_object('requestPublicId', r.public_id, 'reviewNote', r.review_note)
         FROM customer_job_requests r WHERE r.garage_id = $1 AND r.id = $2`,
        [req.user.garageId, requestId],
      );
      return result.rows[0];
    });
    if (!rejected) return res.status(404).json({ error: { code: 'NOT_FOUND_OR_REVIEWED', message: 'Pending service request not found.' } });
    return res.json({ data: rejected });
  } catch (error) { return next(error); }
});

export default router;
