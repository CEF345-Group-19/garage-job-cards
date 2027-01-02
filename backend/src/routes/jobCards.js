import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { badRequest, parseId } from '../middleware/garageAccess.js';

const router = Router();
const stages = ['received', 'diagnosing', 'waiting_for_approval', 'in_progress', 'waiting_for_parts', 'completed', 'quality_check', 'ready_for_collection', 'collected'];
const allStatuses = [...stages, 'cancelled'];
const departments = ['electrical', 'mechanical', 'painting_panel'];

// GET /api/v1/job-cards — FR-056 search & filter (tenant isolated, FR-042 mechanic phone masking)
router.get('/', requireAuthenticatedUser, async (req, res, next) => {
  const { role, garageId, customerId, id: userId } = req.user;
  if (role === 'service_admin' || !garageId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Service administrators cannot view internal job cards.' } });
  }

  const params = [garageId];
  const where = ['j.garage_id = $1'];

  if (role === 'customer') {
    params.push(customerId);
    where.push(`j.customer_id = $${params.length}`);
  } else if (role === 'mechanic') {
    params.push(userId);
    where.push(`EXISTS (
      SELECT 1 FROM job_card_assignments a
      WHERE a.garage_id = j.garage_id AND a.job_card_id = j.id
        AND a.mechanic_user_id = $${params.length} AND a.released_at IS NULL
    )`);
  }

  if (req.query.status && allStatuses.includes(req.query.status)) {
    params.push(req.query.status);
    where.push(`j.status = $${params.length}`);
  }
  if (req.query.department && departments.includes(req.query.department)) {
    params.push(req.query.department);
    where.push(`j.department = $${params.length}`);
  }
  if (req.query.mechanicId && parseId(String(req.query.mechanicId))) {
    params.push(Number(req.query.mechanicId));
    where.push(`EXISTS (
      SELECT 1 FROM job_card_assignments a
      WHERE a.garage_id = j.garage_id AND a.job_card_id = j.id
        AND a.mechanic_user_id = $${params.length} AND a.released_at IS NULL
    )`);
  }
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    params.push(`%${req.query.search.trim()}%`);
    where.push(`(j.job_number ILIKE $${params.length} OR c.full_name ILIKE $${params.length} OR v.registration_number ILIKE $${params.length})`);
  }

  try {
    const { rows } = await pool.query(
      `SELECT j.id, j.public_id AS "publicId", j.job_number AS "jobNumber", j.status,
              j.department, j.mileage_km AS "mileageKm", j.fuel_level_percent AS "fuelLevelPercent",
              j.customer_complaint AS "customerComplaint",
              j.expected_completion_at AS "expectedCompletionAt",
              j.created_at AS "createdAt", j.updated_at AS "updatedAt",
              c.full_name AS "customerName", c.phone_number AS "customerPhone",
              v.registration_number AS "registrationNumber",
              CONCAT(v.brand, ' ', v.model) AS "vehicleLabel"
       FROM job_cards j
       JOIN customers c ON c.garage_id = j.garage_id AND c.id = j.customer_id
       JOIN vehicles v ON v.garage_id = j.garage_id AND v.id = j.vehicle_id
       WHERE ${where.join(' AND ')}
       ORDER BY j.created_at DESC, j.id DESC`,
      params,
    );
    return res.json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

// GET /api/v1/job-cards/:jobCardId — detail with reception, assignments, history, FR-042 phone guard
router.get('/:jobCardId', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  const { role, garageId, customerId, id: userId } = req.user;
  if (role === 'service_admin' || !garageId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Service administrators cannot view internal job cards.' } });
  }
  try {
    const jobRes = await pool.query(
      `SELECT j.id, j.public_id AS "publicId", j.job_number AS "jobNumber", j.status,
              j.department, j.customer_id AS "customerId", j.vehicle_id AS "vehicleId",
              j.mileage_km AS "mileageKm", j.fuel_level_percent AS "fuelLevelPercent",
              j.customer_complaint AS "customerComplaint",
              j.expected_completion_at AS "expectedCompletionAt",
              j.created_at AS "createdAt", j.updated_at AS "updatedAt",
              c.full_name AS "customerName", c.phone_number AS "customerPhone",
              v.registration_number AS "registrationNumber",
              CONCAT(v.brand, ' ', v.model) AS "vehicleLabel",
              vr.visible_damage AS "visibleDamage", vr.available_accessories AS "availableAccessories",
              ru.full_name AS "receivedByName"
       FROM job_cards j
       JOIN customers c ON c.garage_id = j.garage_id AND c.id = j.customer_id
       JOIN vehicles v ON v.garage_id = j.garage_id AND v.id = j.vehicle_id
       LEFT JOIN vehicle_receptions vr ON vr.garage_id = j.garage_id AND vr.job_card_id = j.id
       LEFT JOIN users ru ON ru.garage_id = vr.garage_id AND ru.id = vr.received_by_user_id
       WHERE j.garage_id = $1 AND j.id = $2`,
      [garageId, jobCardId],
    );
    if (!jobRes.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    const job = jobRes.rows[0];
    if (role === 'customer' && String(job.customerId) !== String(customerId)) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    }

    const mechRes = await pool.query(
      `SELECT u.id, u.full_name AS "fullName", u.department
       FROM job_card_assignments a
       JOIN users u ON u.garage_id = a.garage_id AND u.id = a.mechanic_user_id
       WHERE a.garage_id = $1 AND a.job_card_id = $2 AND a.released_at IS NULL`,
      [garageId, jobCardId],
    );
    const assignedMechanicIds = mechRes.rows.map((m) => m.id);
    // FR-042: Mechanics see customer phone ONLY on jobs assigned to them
    if (role === 'mechanic' && !assignedMechanicIds.map(String).includes(String(userId))) {
      job.customerPhone = null;
    }

    const histRes = await pool.query(
      `SELECT h.id, h.previous_status AS "previousStatus", h.new_status AS "newStatus",
              h.reason, h.changed_at AS "changedAt", u.full_name AS "changedByName"
       FROM job_card_status_changes h
       JOIN users u ON u.garage_id = h.garage_id AND u.id = h.changed_by_user_id
       WHERE h.garage_id = $1 AND h.job_card_id = $2
       ORDER BY h.changed_at DESC`,
      [garageId, jobCardId],
    );

    return res.json({
      data: {
        ...job,
        assignedMechanicIds,
        mechanics: mechRes.rows,
        statusHistory: histRes.rows,
      },
    });
  } catch (error) {
    return next(error);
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

