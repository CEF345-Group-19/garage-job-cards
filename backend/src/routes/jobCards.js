import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { badRequest, parseId } from '../middleware/garageAccess.js';

const router = Router();
const stages = ['received', 'diagnosing', 'waiting_for_approval', 'in_progress', 'waiting_for_parts', 'completed', 'quality_check', 'ready_for_collection', 'collected'];


router.post('/', requireAuthenticatedUser, async (req, res, next) => {
  if (!['garage_admin', 'secretary'].includes(req.user.role) || !req.user.garageId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage administrator or secretary permission is required.' } });
  }
  const customerId = parseId(String(req.body?.customer_id ?? ''));
  const vehicleId = parseId(String(req.body?.vehicle_id ?? ''));
  if (!customerId) return badRequest(res, 'customer_id must be a positive integer.');
  if (!vehicleId) return badRequest(res, 'vehicle_id must be a positive integer.');
  const complaint = req.body?.customer_complaint;
  if (typeof complaint !== 'string' || !complaint.trim() || complaint.trim().length > 4000) {
    return badRequest(res, 'customer_complaint is required and must be at most 4000 characters.');
  }
  const mileage = req.body?.mileage_km ?? null;
  if (mileage !== null && (!Number.isInteger(mileage) || mileage < 0 || mileage > 2147483647)) {
    return badRequest(res, 'mileage_km must be a non-negative whole number, or null.');
  }
  const fuel = req.body?.fuel_level_percent ?? null;
  if (fuel !== null && (!Number.isInteger(fuel) || fuel < 0 || fuel > 100)) {
    return badRequest(res, 'fuel_level_percent must be a whole number between 0 and 100, or null.');
  }
  const visibleDamage = req.body?.visible_damage ?? null;
  if (visibleDamage !== null && (typeof visibleDamage !== 'string' || visibleDamage.trim().length > 4000)) {
    return badRequest(res, 'visible_damage must be text with at most 4000 characters, or null.');
  }
  const accessories = req.body?.available_accessories ?? [];
  if (!Array.isArray(accessories) || accessories.length > 50 || accessories.some((item) => typeof item !== 'string' || !item.trim() || item.trim().length > 120)) {
    return badRequest(res, 'available_accessories must be a list of up to 50 non-empty text items, each at most 120 characters.');
  }
  const expectedCompletionAt = req.body?.expected_completion_at ?? null;
  if (expectedCompletionAt !== null && (typeof expectedCompletionAt !== 'string' || !Number.isFinite(Date.parse(expectedCompletionAt)))) {
    return badRequest(res, 'expected_completion_at must be a valid date and time, or null.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const vehicle = await client.query(
      `SELECT v.id FROM vehicles v
       JOIN customers c ON c.garage_id = v.garage_id AND c.id = v.customer_id
       WHERE v.garage_id = $1 AND c.id = $2 AND v.id = $3`,
      [req.user.garageId, customerId, vehicleId],
    );
    if (!vehicle.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: { code: 'CUSTOMER_VEHICLE_NOT_FOUND', message: 'The vehicle was not found for this customer in this garage.' } });
    }
    // Lock the garage row so job-number allocation is serialized with request acceptance.
    await client.query('SELECT id FROM garages WHERE id = $1 FOR UPDATE', [req.user.garageId]);
    const clock = await client.query('SELECT EXTRACT(YEAR FROM CURRENT_DATE)::integer AS year');
    const prefix = `JC-${clock.rows[0].year}-`;
    const sequence = await client.query(
      'SELECT COUNT(*)::integer + 1 AS next_number FROM job_cards WHERE garage_id = $1 AND job_number LIKE $2',
      [req.user.garageId, `${prefix}%`],
    );
    const jobNumber = `${prefix}${String(sequence.rows[0].next_number).padStart(4, '0')}`;
    const created = await client.query(
      `INSERT INTO job_cards
         (garage_id, branch_id, customer_id, vehicle_id, created_by_user_id, public_id, job_number, status,
          mileage_km, fuel_level_percent, customer_complaint, expected_completion_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'received', $8, $9, $10, $11)
       RETURNING id, public_id, job_number, status, customer_id, vehicle_id, mileage_km,
                 fuel_level_percent, customer_complaint, expected_completion_at, created_at`,
      [req.user.garageId, req.user.branchId ?? null, customerId, vehicleId, req.user.id, randomUUID(), jobNumber, mileage, fuel, complaint.trim(), expectedCompletionAt ? new Date(expectedCompletionAt).toISOString() : null],
    );
    const card = created.rows[0];
    const reception = await client.query(
      `INSERT INTO vehicle_receptions (garage_id, job_card_id, received_by_user_id, visible_damage, available_accessories)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING id, job_card_id, received_by_user_id, received_at, visible_damage, available_accessories`,
      [req.user.garageId, card.id, req.user.id, visibleDamage?.trim() || null, JSON.stringify(accessories.map((item) => item.trim()))],
    );
    await client.query('COMMIT');
    return res.status(201).json({ data: { jobCard: card, reception: reception.rows[0] } });
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally {
    client.release();
  }
});

router.post('/:jobCardId/move-back', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (req.user.role !== 'garage_admin' || !req.user.garageId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only the garage administrator can move a job card back a stage.' } });
  }

  const { target_status: targetStatus, reason } = req.body ?? {};
  if (typeof targetStatus !== 'string' || !stages.includes(targetStatus)) return badRequest(res, 'target_status must be a valid job card stage.');
  if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000) return badRequest(res, 'A reason of 1 to 1000 characters is required.');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query(
      'SELECT status FROM job_cards WHERE garage_id = $1 AND id = $2 FOR UPDATE',
      [req.user.garageId, jobCardId],
    );
    if (!current.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    }
    const previousStatus = current.rows[0].status;
    const previousIndex = stages.indexOf(previousStatus);
    const targetIndex = stages.indexOf(targetStatus);
    if (previousIndex < 0 || targetIndex !== previousIndex - 1) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: { code: 'INVALID_STAGE_MOVE', message: 'The garage administrator can move a job card back exactly one stage.' } });
    }
    if (targetStatus === 'in_progress') {
      const latestEstimate = await client.query(
        'SELECT status FROM estimates WHERE garage_id = $1 AND job_card_id = $2 ORDER BY version_number DESC LIMIT 1',
        [req.user.garageId, jobCardId],
      );
      if (latestEstimate.rows[0]?.status !== 'approved') {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: { code: 'APPROVAL_REQUIRED', message: 'The latest estimate must be approved before work can resume.' } });
      }
    }

    const changed = await client.query(
      'UPDATE job_cards SET status = $3, updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2 RETURNING id, public_id, job_number, status, updated_at',
      [req.user.garageId, jobCardId, targetStatus],
    );
    await client.query(
      'INSERT INTO job_card_status_changes (garage_id, job_card_id, changed_by_user_id, previous_status, new_status, reason) VALUES ($1, $2, $3, $4, $5, $6)',
      [req.user.garageId, jobCardId, req.user.id, previousStatus, targetStatus, reason.trim()],
    );
    await client.query('COMMIT');
    return res.json({ data: changed.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally {
    client.release();
  }
});

router.get('/:jobCardId/reception', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!['garage_admin', 'secretary'].includes(req.user.role) || !req.user.garageId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage administrator or secretary permission is required.' } });
  }
  try {
    const result = await pool.query(
      `SELECT vr.id, vr.job_card_id, vr.received_at, vr.visible_damage, vr.available_accessories,
              u.id AS received_by_user_id, u.full_name AS received_by_name
       FROM vehicle_receptions vr
       JOIN job_cards j ON j.garage_id = vr.garage_id AND j.id = vr.job_card_id
       JOIN users u ON u.garage_id = vr.garage_id AND u.id = vr.received_by_user_id
       WHERE vr.garage_id = $1 AND vr.job_card_id = $2`,
      [req.user.garageId, jobCardId],
    );
    if (!result.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Vehicle reception record not found.' } });
    return res.json({ data: result.rows[0] });
  } catch (error) { return next(error); }
});

export default router;


