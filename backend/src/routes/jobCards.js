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


router.post('/:jobCardId/assignments', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  const mechanicId = parseId(String(req.body?.mechanic_user_id ?? ''));
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!mechanicId) return badRequest(res, 'mechanic_user_id must be a positive integer.');
  if (!['garage_admin', 'secretary'].includes(req.user.role) || !req.user.garageId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage administrator or secretary permission is required to assign a mechanic.' } });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const card = await client.query(
      'SELECT id, status FROM job_cards WHERE garage_id = $1 AND id = $2 FOR UPDATE',
      [req.user.garageId, jobCardId],
    );
    if (!card.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    }
    if (['collected', 'cancelled'].includes(card.rows[0].status)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: { code: 'JOB_CARD_CLOSED', message: 'A collected or cancelled job card cannot be assigned.' } });
    }
    const mechanic = await client.query(
      "SELECT id, full_name FROM users WHERE garage_id = $1 AND id = $2 AND role = 'mechanic' AND is_active = TRUE",
      [req.user.garageId, mechanicId],
    );
    if (!mechanic.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: { code: 'MECHANIC_NOT_FOUND', message: 'Active mechanic not found in this garage.' } });
    }

    const current = await client.query(
      'SELECT id, mechanic_user_id FROM job_card_assignments WHERE garage_id = $1 AND job_card_id = $2 AND released_at IS NULL FOR UPDATE',
      [req.user.garageId, jobCardId],
    );
    if (current.rows[0] && String(current.rows[0].mechanic_user_id) === String(mechanicId)) {
      const unchanged = await client.query(
        `SELECT a.id, a.job_card_id, a.mechanic_user_id, u.full_name AS mechanic_name, a.assigned_by_user_id, a.assigned_at
         FROM job_card_assignments a JOIN users u ON u.garage_id = a.garage_id AND u.id = a.mechanic_user_id
         WHERE a.id = $1`,
        [current.rows[0].id],
      );
      await client.query('COMMIT');
      return res.json({ data: unchanged.rows[0] });
    }
    if (current.rowCount) {
      await client.query(
        "UPDATE job_card_assignments SET released_at = CURRENT_TIMESTAMP, release_reason = 'Reassigned to another mechanic' WHERE garage_id = $1 AND job_card_id = $2 AND released_at IS NULL",
        [req.user.garageId, jobCardId],
      );
    }
    const assigned = await client.query(
      `INSERT INTO job_card_assignments (garage_id, job_card_id, mechanic_user_id, assigned_by_user_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, job_card_id, mechanic_user_id, assigned_by_user_id, assigned_at`,
      [req.user.garageId, jobCardId, mechanicId, req.user.id],
    );
    await client.query('COMMIT');
    return res.status(201).json({ data: { ...assigned.rows[0], mechanic_name: mechanic.rows[0].full_name } });
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally {
    client.release();
  }
});

router.patch('/:jobCardId/status', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!req.user.garageId || !['garage_admin', 'secretary', 'mechanic'].includes(req.user.role)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage staff permission is required to advance a job card.' } });
  }
  const targetStatus = req.body?.target_status;
  if (typeof targetStatus !== 'string' || !stages.includes(targetStatus) || targetStatus === 'collected') {
    return badRequest(res, 'target_status must be a valid next stage. Use the collection workflow to mark a card collected.');
  }
  const reason = req.body?.reason;
  if (reason !== undefined && (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000)) {
    return badRequest(res, 'reason must be text with 1 to 1000 characters when provided.');
  }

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
    if (req.user.role === 'mechanic') {
      const assignment = await client.query(
        'SELECT 1 FROM job_card_assignments WHERE garage_id = $1 AND job_card_id = $2 AND mechanic_user_id = $3 AND released_at IS NULL',
        [req.user.garageId, jobCardId, req.user.id],
      );
      if (!assignment.rowCount) {
        await client.query('ROLLBACK');
        return res.status(403).json({ error: { code: 'NOT_ASSIGNED', message: 'Only the assigned mechanic can advance this job card.' } });
      }
    }
    const previousStatus = current.rows[0].status;
    const previousIndex = stages.indexOf(previousStatus);
    const targetIndex = stages.indexOf(targetStatus);
    if (previousIndex < 0 || targetIndex !== previousIndex + 1 || previousStatus === 'collected') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: { code: 'INVALID_STAGE_MOVE', message: 'A job card can only advance exactly one stage at a time.' } });
    }
    if (targetStatus === 'in_progress') {
      const latestEstimate = await client.query(
        'SELECT status FROM estimates WHERE garage_id = $1 AND job_card_id = $2 ORDER BY version_number DESC LIMIT 1',
        [req.user.garageId, jobCardId],
      );
      if (latestEstimate.rows[0]?.status !== 'approved') {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: { code: 'APPROVAL_REQUIRED', message: 'The latest estimate must be approved before work can start.' } });
      }
    }
    const changed = await client.query(
      'UPDATE job_cards SET status = $3, updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2 RETURNING id, public_id, job_number, status, updated_at',
      [req.user.garageId, jobCardId, targetStatus],
    );
    await client.query(
      'INSERT INTO job_card_status_changes (garage_id, job_card_id, changed_by_user_id, previous_status, new_status, reason) VALUES ($1, $2, $3, $4, $5, $6)',
      [req.user.garageId, jobCardId, req.user.id, previousStatus, targetStatus, reason?.trim() || `Advanced to ${targetStatus}`],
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


async function isMechanicAssigned(db, garageId, jobCardId, userId) {
  const result = await db.query(
    'SELECT 1 FROM job_card_assignments WHERE garage_id = $1 AND job_card_id = $2 AND mechanic_user_id = $3 AND released_at IS NULL',
    [garageId, jobCardId, userId],
  );
  return result.rowCount > 0;
}

router.get('/:jobCardId/notes', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!req.user.garageId || !['garage_admin', 'secretary', 'mechanic', 'customer'].includes(req.user.role)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage staff or the job card customer is required.' } });
  }
  try {
    const card = await pool.query('SELECT id, customer_id FROM job_cards WHERE garage_id = $1 AND id = $2', [req.user.garageId, jobCardId]);
    if (!card.rowCount || (req.user.role === 'customer' && String(card.rows[0].customer_id) !== String(req.user.customerId))) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    }
    if (req.user.role === 'mechanic' && !(await isMechanicAssigned(pool, req.user.garageId, jobCardId, req.user.id))) {
      return res.status(403).json({ error: { code: 'NOT_ASSIGNED', message: 'Only the assigned mechanic can view these job card notes.' } });
    }
    const result = await pool.query(
      'SELECT n.id, n.job_card_id, n.note_type, n.note_text, n.customer_visible, n.created_at, ' +
      'u.id AS author_user_id, u.full_name AS author_name FROM job_card_notes n ' +
      'JOIN users u ON u.garage_id = n.garage_id AND u.id = n.author_user_id ' +
      'WHERE n.garage_id = $1 AND n.job_card_id = $2 AND ($3::boolean = FALSE OR n.customer_visible = TRUE) ' +
      'ORDER BY n.created_at, n.id',
      [req.user.garageId, jobCardId, req.user.role === 'customer'],
    );
    return res.json({ data: result.rows });
  } catch (error) { return next(error); }
});

router.post('/:jobCardId/notes', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!req.user.garageId || !['garage_admin', 'secretary', 'mechanic'].includes(req.user.role)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage staff permission is required to add job card notes.' } });
  }
  const { note_type: noteType, note_text: noteText } = req.body ?? {};
  const allowedTypes = req.user.role === 'mechanic'
    ? ['diagnosis', 'repair', 'recommendation', 'mechanic_note']
    : ['diagnosis', 'repair', 'recommendation', 'mechanic_note', 'quality_check'];
  if (typeof noteType !== 'string' || !allowedTypes.includes(noteType)) return badRequest(res, 'note_type must be a valid note category for your role.');
  if (typeof noteText !== 'string' || !noteText.trim() || noteText.trim().length > 5000) return badRequest(res, 'note_text is required and must be at most 5000 characters.');
  const customerVisible = req.body?.customer_visible ?? false;
  if (typeof customerVisible !== 'boolean') return badRequest(res, 'customer_visible must be true or false.');
  if (req.user.role === 'mechanic' && customerVisible) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Mechanics cannot publish customer-visible notes.' } });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const card = await client.query('SELECT status FROM job_cards WHERE garage_id = $1 AND id = $2 FOR UPDATE', [req.user.garageId, jobCardId]);
    if (!card.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    }
    if (['collected', 'cancelled'].includes(card.rows[0].status)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: { code: 'JOB_CARD_CLOSED', message: 'Notes cannot be added to a collected or cancelled job card.' } });
    }
    if (req.user.role === 'mechanic' && !(await isMechanicAssigned(client, req.user.garageId, jobCardId, req.user.id))) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: { code: 'NOT_ASSIGNED', message: 'Only the assigned mechanic can add notes to this job card.' } });
    }
    const result = await client.query(
      'INSERT INTO job_card_notes (garage_id, job_card_id, author_user_id, note_type, note_text, customer_visible) ' +
      'VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, job_card_id, note_type, note_text, customer_visible, created_at',
      [req.user.garageId, jobCardId, req.user.id, noteType, noteText.trim(), req.user.role === 'mechanic' ? false : customerVisible],
    );
    await client.query('COMMIT');
    return res.status(201).json({ data: { ...result.rows[0], author_user_id: req.user.id, author_name: req.user.fullName } });
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally { client.release(); }
});

router.get('/:jobCardId/items', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!req.user.garageId || !['garage_admin', 'secretary', 'mechanic'].includes(req.user.role)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage staff permission is required to view job card items.' } });
  }
  try {
    const card = await pool.query('SELECT id FROM job_cards WHERE garage_id = $1 AND id = $2', [req.user.garageId, jobCardId]);
    if (!card.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    if (req.user.role === 'mechanic' && !(await isMechanicAssigned(pool, req.user.garageId, jobCardId, req.user.id))) {
      return res.status(403).json({ error: { code: 'NOT_ASSIGNED', message: 'Only the assigned mechanic can view these job card items.' } });
    }
    const result = await pool.query(
      'SELECT i.id, i.job_card_id, i.item_type, i.description, i.quantity, i.unit_price_xaf, i.line_total_xaf, ' +
      'i.reason_after_completion, i.created_at, u.id AS entered_by_user_id, u.full_name AS entered_by_name ' +
      'FROM job_card_items i JOIN users u ON u.garage_id = i.garage_id AND u.id = i.entered_by_user_id ' +
      'WHERE i.garage_id = $1 AND i.job_card_id = $2 ORDER BY i.created_at, i.id',
      [req.user.garageId, jobCardId],
    );
    return res.json({ data: result.rows });
  } catch (error) { return next(error); }
});

router.post('/:jobCardId/items', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!req.user.garageId || !['garage_admin', 'secretary', 'mechanic'].includes(req.user.role)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage staff permission is required to record job card work items.' } });
  }
  const { item_type: itemType, description, quantity = 1, unit_price_xaf: unitPrice } = req.body ?? {};
  if (!['part', 'labour'].includes(itemType)) return badRequest(res, 'item_type must be part or labour.');
  if (typeof description !== 'string' || !description.trim() || description.trim().length > 255) return badRequest(res, 'description is required and must be at most 255 characters.');
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0 || quantity > 99_999_999.99) return badRequest(res, 'quantity must be positive and have at most two decimal places.');
  const quantityHundredths = Math.round(quantity * 100);
  if (Math.abs(quantity * 100 - quantityHundredths) > 0.000001) return badRequest(res, 'quantity must have at most two decimal places.');
  if (!Number.isSafeInteger(unitPrice) || unitPrice < 0) return badRequest(res, 'unit_price_xaf must be a non-negative whole number.');
  const lineTotal = (BigInt(quantityHundredths) * BigInt(unitPrice) + 50n) / 100n;
  if (lineTotal > 9_223_372_036_854_775_807n) return badRequest(res, 'The item line total is too large.');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const card = await client.query('SELECT status FROM job_cards WHERE garage_id = $1 AND id = $2 FOR UPDATE', [req.user.garageId, jobCardId]);
    if (!card.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    }
    if (['completed', 'quality_check', 'ready_for_collection', 'collected', 'cancelled'].includes(card.rows[0].status)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: { code: 'JOB_CARD_CLOSED', message: 'Work items can only be recorded before the job reaches completion.' } });
    }
    if (req.user.role === 'mechanic' && !(await isMechanicAssigned(client, req.user.garageId, jobCardId, req.user.id))) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: { code: 'NOT_ASSIGNED', message: 'Only the assigned mechanic can record items on this job card.' } });
    }
    const result = await client.query(
      'INSERT INTO job_card_items (garage_id, job_card_id, entered_by_user_id, item_type, description, quantity, unit_price_xaf, line_total_xaf) ' +
      'VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ' +
      'RETURNING id, job_card_id, item_type, description, quantity, unit_price_xaf, line_total_xaf, created_at',
      [req.user.garageId, jobCardId, req.user.id, itemType, description.trim(), (quantityHundredths / 100).toFixed(2), String(unitPrice), String(lineTotal)],
    );
    await client.query('COMMIT');
    return res.status(201).json({ data: { ...result.rows[0], entered_by_user_id: req.user.id, entered_by_name: req.user.fullName } });
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally { client.release(); }
});


router.get('/:jobCardId/print', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!req.user.garageId || !['garage_admin', 'secretary', 'mechanic'].includes(req.user.role)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage staff permission is required to print a job card.' } });
  }

  try {
    const result = await pool.query(
      'SELECT j.id, j.public_id, j.job_number, j.status, j.mileage_km, j.fuel_level_percent, ' +
      'j.customer_complaint, j.expected_completion_at, j.created_at, j.updated_at, ' +
      'g.name AS garage_name, g.address AS garage_address, g.contact_number AS garage_contact_number, g.email AS garage_email, ' +
      'b.name AS branch_name, c.id AS customer_id, c.full_name AS customer_name, c.phone_number AS customer_phone_number, ' +
      'c.alternative_phone AS customer_alternative_phone, c.email AS customer_email, ' +
      'v.id AS vehicle_id, v.registration_number, v.chassis_number, v.engine_number, v.brand, v.model, v.model_year ' +
      'FROM job_cards j JOIN garages g ON g.id = j.garage_id ' +
      'JOIN customers c ON c.garage_id = j.garage_id AND c.id = j.customer_id ' +
      'JOIN vehicles v ON v.garage_id = j.garage_id AND v.id = j.vehicle_id AND v.customer_id = j.customer_id ' +
      'LEFT JOIN branches b ON b.garage_id = j.garage_id AND b.id = j.branch_id ' +
      'WHERE j.garage_id = $1 AND j.id = $2',
      [req.user.garageId, jobCardId],
    );
    if (!result.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    if (req.user.role === 'mechanic' && !(await isMechanicAssigned(pool, req.user.garageId, jobCardId, req.user.id))) {
      return res.status(403).json({ error: { code: 'NOT_ASSIGNED', message: 'Only the assigned mechanic can print this job card.' } });
    }

    const [receptionResult, assignmentResult, notesResult, itemsResult, statusResult] = await Promise.all([
      pool.query(
        'SELECT vr.received_at, vr.visible_damage, vr.available_accessories, u.full_name AS received_by_name ' +
        'FROM vehicle_receptions vr JOIN users u ON u.garage_id = vr.garage_id AND u.id = vr.received_by_user_id ' +
        'WHERE vr.garage_id = $1 AND vr.job_card_id = $2',
        [req.user.garageId, jobCardId],
      ),
      pool.query(
        'SELECT u.full_name AS mechanic_name, a.assigned_at FROM job_card_assignments a ' +
        'JOIN users u ON u.garage_id = a.garage_id AND u.id = a.mechanic_user_id ' +
        'WHERE a.garage_id = $1 AND a.job_card_id = $2 AND a.released_at IS NULL ORDER BY a.assigned_at DESC LIMIT 1',
        [req.user.garageId, jobCardId],
      ),
      pool.query(
        'SELECT n.note_type, n.note_text, n.customer_visible, n.created_at, u.full_name AS author_name ' +
        'FROM job_card_notes n JOIN users u ON u.garage_id = n.garage_id AND u.id = n.author_user_id ' +
        'WHERE n.garage_id = $1 AND n.job_card_id = $2 ORDER BY n.created_at, n.id',
        [req.user.garageId, jobCardId],
      ),
      pool.query(
        'SELECT i.item_type, i.description, i.quantity, i.unit_price_xaf, i.line_total_xaf, i.created_at, u.full_name AS entered_by_name ' +
        'FROM job_card_items i JOIN users u ON u.garage_id = i.garage_id AND u.id = i.entered_by_user_id ' +
        'WHERE i.garage_id = $1 AND i.job_card_id = $2 ORDER BY i.created_at, i.id',
        [req.user.garageId, jobCardId],
      ),
      pool.query(
        'SELECT previous_status, new_status, reason, changed_at, u.full_name AS changed_by_name ' +
        'FROM job_card_status_changes s JOIN users u ON u.garage_id = s.garage_id AND u.id = s.changed_by_user_id ' +
        'WHERE s.garage_id = $1 AND s.job_card_id = $2 ORDER BY s.changed_at, s.id',
        [req.user.garageId, jobCardId],
      ),
    ]);

    const row = result.rows[0];
    const items = req.user.role === 'mechanic'
      ? itemsResult.rows.map(({ unit_price_xaf, line_total_xaf, ...item }) => item)
      : itemsResult.rows;
    return res.json({
      data: {
        jobCard: {
          id: row.id, public_id: row.public_id, job_number: row.job_number, status: row.status,
          mileage_km: row.mileage_km, fuel_level_percent: row.fuel_level_percent,
          customer_complaint: row.customer_complaint, expected_completion_at: row.expected_completion_at,
          created_at: row.created_at, updated_at: row.updated_at,
        },
        garage: {
          name: row.garage_name, address: row.garage_address,
          contact_number: row.garage_contact_number, email: row.garage_email, branch_name: row.branch_name,
        },
        customer: {
          id: row.customer_id, full_name: row.customer_name, phone_number: row.customer_phone_number,
          alternative_phone: row.customer_alternative_phone, email: row.customer_email,
        },
        vehicle: {
          id: row.vehicle_id, registration_number: row.registration_number, chassis_number: row.chassis_number,
          engine_number: row.engine_number, brand: row.brand, model: row.model, model_year: row.model_year,
        },
        reception: receptionResult.rows[0] ?? null,
        assigned_mechanic: assignmentResult.rows[0] ?? null,
        notes: notesResult.rows,
        items,
        status_history: statusResult.rows,
        generated_at: new Date().toISOString(),
      },
    });
  } catch (error) { return next(error); }
});


router.post('/:jobCardId/collect', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!req.user.garageId || !['garage_admin', 'secretary'].includes(req.user.role)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage administrator or secretary permission is required to record vehicle collection.' } });
  }
  const collectingPersonName = req.body?.collecting_person_name;
  const handoverConfirmation = req.body?.handover_confirmation;
  if (typeof collectingPersonName !== 'string' || !collectingPersonName.trim() || collectingPersonName.trim().length > 180) {
    return badRequest(res, 'collecting_person_name is required and must be at most 180 characters.');
  }
  if (typeof handoverConfirmation !== 'string' || !handoverConfirmation.trim() || handoverConfirmation.trim().length > 1000) {
    return badRequest(res, 'handover_confirmation is required and must be at most 1000 characters.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const card = await client.query(
      'SELECT status FROM job_cards WHERE garage_id = $1 AND id = $2 FOR UPDATE',
      [req.user.garageId, jobCardId],
    );
    if (!card.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    }
    if (card.rows[0].status !== 'ready_for_collection') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: { code: 'NOT_READY_FOR_COLLECTION', message: 'The job card must be ready for collection first.' } });
    }

    const bill = await client.query(
      'SELECT i.id, i.billing_status, ' +
      'i.total_amount_xaf - COALESCE((SELECT SUM(p.amount_xaf) FROM payments p ' +
      'JOIN invoices paid_invoice ON paid_invoice.garage_id = p.garage_id AND paid_invoice.id = p.invoice_id ' +
      'WHERE p.garage_id = $1 AND paid_invoice.job_card_id = $2), 0) AS balance_xaf ' +
      'FROM invoices i WHERE i.garage_id = $1 AND i.job_card_id = $2 ' +
      'ORDER BY i.revision_number DESC LIMIT 1',
      [req.user.garageId, jobCardId],
    );
    if (!bill.rowCount) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: { code: 'INVOICE_REQUIRED', message: 'A current invoice is required before normal collection.' } });
    }
    if (bill.rows[0].billing_status !== 'current') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: { code: 'INVOICE_OUT_OF_DATE', message: 'The invoice must be current before collection.' } });
    }
    if (BigInt(bill.rows[0].balance_xaf) > 0n) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: { code: 'BALANCE_DUE', message: 'The outstanding invoice balance must be paid before normal collection.' },
        balance_xaf: bill.rows[0].balance_xaf,
      });
    }

    const handover = await client.query(
      'INSERT INTO vehicle_handovers (garage_id, job_card_id, released_by_user_id, collecting_person_name, handover_confirmation) ' +
      'VALUES ($1, $2, $3, $4, $5) ' +
      'RETURNING id, job_card_id, collecting_person_name, handover_confirmation, released_at',
      [req.user.garageId, jobCardId, req.user.id, collectingPersonName.trim(), handoverConfirmation.trim()],
    );
    const changed = await client.query(
      "UPDATE job_cards SET status = 'collected', updated_at = CURRENT_TIMESTAMP " +
      'WHERE garage_id = $1 AND id = $2 RETURNING id, public_id, job_number, status, updated_at',
      [req.user.garageId, jobCardId],
    );
    await client.query(
      'INSERT INTO job_card_status_changes (garage_id, job_card_id, changed_by_user_id, previous_status, new_status, reason) ' +
      "VALUES ($1, $2, $3, 'ready_for_collection', 'collected', $4)",
      [req.user.garageId, jobCardId, req.user.id, 'Normal collection completed after full payment.'],
    );
    await client.query('COMMIT');
    return res.status(201).json({ data: { jobCard: changed.rows[0], handover: handover.rows[0] } });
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







