import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { badRequest, parseId, parsePagination } from '../middleware/garageAccess.js';

const router = Router();
const STAFF_ROLES = new Set(['garage_admin', 'secretary', 'mechanic']);
const MAX_BIGINT = 9_223_372_036_854_775_807n;

function isGarageStaff(user) {
  return STAFF_ROLES.has(user.role) && Boolean(user.garageId);
}

function canReadCustomerRecords(user) {
  return Boolean(user.garageId) && (isGarageStaff(user) || (user.role === 'customer' && user.customerId));
}

function parseEstimate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'A JSON object is required.' };
  if (!Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 100) return { error: 'lines must contain between 1 and 100 estimate items.' };
  const discount = body.discount_xaf ?? 0;
  if (!Number.isSafeInteger(discount) || discount < 0) return { error: 'discount_xaf must be a non-negative whole number of XAF.' };

  const lines = [];
  let subtotal = 0n;
  for (const line of body.lines) {
    if (!line || typeof line !== 'object' || Array.isArray(line)) return { error: 'Each estimate line must be a JSON object.' };
    if (!['part', 'labour'].includes(line.line_type)) return { error: 'Each line_type must be part or labour.' };
    if (typeof line.description !== 'string' || !line.description.trim() || line.description.trim().length > 255) return { error: 'Each line description is required and must be at most 255 characters.' };
    if (typeof line.quantity !== 'number' || !Number.isFinite(line.quantity) || line.quantity <= 0 || line.quantity > 99_999_999.99) return { error: 'Each quantity must be a positive number with at most two decimal places.' };
    const quantityHundredthsNumber = Math.round(line.quantity * 100);
    if (Math.abs(line.quantity * 100 - quantityHundredthsNumber) > 0.000001) return { error: 'Each quantity must have at most two decimal places.' };
    if (!Number.isSafeInteger(line.unit_price_xaf) || line.unit_price_xaf < 0) return { error: 'Each unit_price_xaf must be a non-negative whole number.' };
    const quantityHundredths = BigInt(quantityHundredthsNumber);
    const unitPrice = BigInt(line.unit_price_xaf);
    const lineTotal = (quantityHundredths * unitPrice + 50n) / 100n;
    if (lineTotal > MAX_BIGINT) return { error: 'An estimate line is too large.' };
    subtotal += lineTotal;
    if (subtotal > MAX_BIGINT) return { error: 'The estimate subtotal is too large.' };
    lines.push({
      line_type: line.line_type,
      description: line.description.trim(),
      quantity: `${quantityHundredths / 100n}.${String(quantityHundredths % 100n).padStart(2, '0')}`,
      unit_price_xaf: String(unitPrice),
      line_total_xaf: String(lineTotal),
    });
  }
  if (BigInt(discount) > subtotal) return { error: 'discount_xaf cannot be greater than the estimate subtotal.' };
  return { value: { lines, discount: BigInt(discount), subtotal } };
}

function totalsFor(subtotal, discount, vatEnabled, vatRate) {
  const taxable = subtotal - discount;
  const rateHundredths = vatEnabled ? BigInt(Math.round(Number(vatRate) * 100)) : 0n;
  const vat = (taxable * rateHundredths + 5_000n) / 10_000n;
  const total = taxable + vat;
  if (total > MAX_BIGINT) throw new RangeError('The estimate total is too large.');
  return { vat, total };
}

async function runTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const value = await work(client);
    await client.query('COMMIT');
    return value;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const estimateProjection = `
  e.id, e.public_id, e.job_card_id, j.job_number, j.customer_id, e.version_number, e.status,
  e.subtotal_xaf, e.discount_xaf, e.vat_amount_xaf, e.total_amount_xaf, e.sent_at, e.created_at, e.updated_at,
  COALESCE((SELECT jsonb_agg(jsonb_build_object(
    'id', el.id, 'line_type', el.line_type, 'description', el.description, 'quantity', el.quantity,
    'unit_price_xaf', el.unit_price_xaf, 'line_total_xaf', el.line_total_xaf, 'created_at', el.created_at, 'entered_by_user_id', el.entered_by_user_id
  ) ORDER BY el.id) FROM estimate_lines el WHERE el.garage_id = e.garage_id AND el.estimate_id = e.id), '[]'::jsonb) AS lines,
  (SELECT jsonb_build_object('decision', d.decision, 'customer_note', d.customer_note, 'decided_at', d.decided_at)
   FROM estimate_decisions d WHERE d.garage_id = e.garage_id AND d.estimate_id = e.id) AS customer_decision`;

function presentEstimate(row, user) {
  const estimate = { ...row };
  const mechanic = user.role === 'mechanic';
  estimate.lines = (estimate.lines ?? [])
    .filter((line) => !mechanic || String(line.entered_by_user_id) === String(user.id))
    .map(({ entered_by_user_id, ...line }) => line);
  if (mechanic) {
    delete estimate.subtotal_xaf;
    delete estimate.discount_xaf;
    delete estimate.vat_amount_xaf;
    delete estimate.total_amount_xaf;
  }
  return estimate;
}

router.get('/job-cards/:jobCardId', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  const paging = parsePagination(req.query);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!paging) return badRequest(res, 'limit must be 1–100 and offset must be a non-negative integer.');
  if (!canReadCustomerRecords(req.user)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You do not have permission to view estimates.' } });
  const customerClause = isGarageStaff(req.user) ? '' : " AND j.customer_id = $3 AND e.status <> 'draft'";
  const values = isGarageStaff(req.user)
    ? [jobCardId, req.user.garageId, paging.limit, paging.offset]
    : [jobCardId, req.user.garageId, req.user.customerId, paging.limit, paging.offset];
  const limitIndex = isGarageStaff(req.user) ? 3 : 4;
  const offsetIndex = limitIndex + 1;
  try {
    const result = await pool.query(
      `SELECT ${estimateProjection} FROM estimates e JOIN job_cards j ON j.garage_id = e.garage_id AND j.id = e.job_card_id
       WHERE e.job_card_id = $1 AND e.garage_id = $2${customerClause}
       ORDER BY e.version_number DESC LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
      values,
    );
    return res.json({ data: result.rows.map((row) => presentEstimate(row, req.user)), pagination: paging });
  } catch (error) { return next(error); }
});

router.post('/job-cards/:jobCardId', requireAuthenticatedUser, async (req, res, next) => {
  const jobCardId = parseId(req.params.jobCardId);
  if (!jobCardId) return badRequest(res, 'jobCardId must be a positive integer.');
  if (!isGarageStaff(req.user)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage staff permission is required to create an estimate.' } });
  const parsed = parseEstimate(req.body);
  if (parsed.error) return badRequest(res, parsed.error);
  const { lines, discount, subtotal } = parsed.value;
  try {
    const created = await runTransaction(async (client) => {
      const job = await client.query(
        `SELECT j.id, j.job_number, j.customer_id, j.status, g.vat_enabled, g.vat_rate
         FROM job_cards j JOIN garages g ON g.id = j.garage_id
         WHERE j.id = $1 AND j.garage_id = $2 FOR UPDATE OF j`,
        [jobCardId, req.user.garageId],
      );
      if (!job.rowCount) return null;
      const jobRow = job.rows[0];
      if (jobRow.status === 'cancelled') return { cancelled: true };
      const previousResult = await client.query(
        'SELECT id, status FROM estimates WHERE garage_id = $1 AND job_card_id = $2 ORDER BY version_number DESC LIMIT 1',
        [req.user.garageId, jobCardId],
      );
      const previous = previousResult.rows[0] ?? null;
      if (previous?.status === 'waiting_for_approval') return { pending: true };
      const version = await client.query('SELECT COALESCE(MAX(version_number), 0) + 1 AS next_version FROM estimates WHERE garage_id = $1 AND job_card_id = $2', [req.user.garageId, jobCardId]);
      const { vat, total } = totalsFor(subtotal, discount, jobRow.vat_enabled, jobRow.vat_rate);
      const inserted = await client.query(
        `INSERT INTO estimates (garage_id, job_card_id, created_by_user_id, public_id, version_number, status, subtotal_xaf, discount_xaf, vat_amount_xaf, total_amount_xaf)
         VALUES ($1, $2, $3, $4, $5, 'draft', $6, $7, $8, $9) RETURNING id`,
        [req.user.garageId, jobCardId, req.user.id, randomUUID(), version.rows[0].next_version, String(subtotal), String(discount), String(vat), String(total)],
      );
      const estimateId = inserted.rows[0].id;
      if (previous?.status === 'approved') {
        await client.query("UPDATE estimates SET status = 'superseded', updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2", [req.user.garageId, previous.id]);
      }
      if (previous?.status === 'approved' || jobRow.status === 'in_progress') {
        await client.query("UPDATE job_cards SET status = 'waiting_for_approval', updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2", [req.user.garageId, jobCardId]);
      }
      for (const line of lines) {
        await client.query(
          `INSERT INTO estimate_lines (garage_id, estimate_id, entered_by_user_id, line_type, description, quantity, unit_price_xaf, line_total_xaf)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [req.user.garageId, estimateId, req.user.id, line.line_type, line.description, line.quantity, line.unit_price_xaf, line.line_total_xaf],
        );
      }
      const result = await client.query(`SELECT ${estimateProjection} FROM estimates e JOIN job_cards j ON j.garage_id = e.garage_id AND j.id = e.job_card_id WHERE e.garage_id = $1 AND e.id = $2`, [req.user.garageId, estimateId]);
      return { estimate: result.rows[0] };
    });
    if (!created) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job card not found.' } });
    if (created.cancelled) return res.status(409).json({ error: { code: 'JOB_CANCELLED', message: 'An estimate cannot be added to a cancelled job card.' } });
    if (created.pending) return res.status(409).json({ error: { code: 'APPROVAL_PENDING', message: 'Decide the pending estimate before creating another version.' } });
    return res.status(201).json({ data: presentEstimate(created.estimate, req.user) });
  } catch (error) { return next(error); }
});

router.get('/:estimateId', requireAuthenticatedUser, async (req, res, next) => {
  const estimateId = parseId(req.params.estimateId);
  if (!estimateId) return badRequest(res, 'estimateId must be a positive integer.');
  if (!canReadCustomerRecords(req.user)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You do not have permission to view estimates.' } });
  const customerClause = isGarageStaff(req.user) ? '' : " AND j.customer_id = $3 AND e.status <> 'draft'";
  const values = isGarageStaff(req.user) ? [estimateId, req.user.garageId] : [estimateId, req.user.garageId, req.user.customerId];
  try {
    const result = await pool.query(
      `SELECT ${estimateProjection} FROM estimates e JOIN job_cards j ON j.garage_id = e.garage_id AND j.id = e.job_card_id
       WHERE e.id = $1 AND e.garage_id = $2${customerClause}`,
      values,
    );
    if (!result.rowCount) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Estimate not found.' } });
    return res.json({ data: presentEstimate(result.rows[0], req.user) });
  } catch (error) { return next(error); }
});

router.post('/:estimateId/send', requireAuthenticatedUser, async (req, res, next) => {
  const estimateId = parseId(req.params.estimateId);
  if (!estimateId) return badRequest(res, 'estimateId must be a positive integer.');
  if (!isGarageStaff(req.user)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Garage staff permission is required to send an estimate.' } });
  try {
    const sent = await runTransaction(async (client) => {
      const locked = await client.query(
        `SELECT e.id, e.public_id, e.job_card_id, e.status, e.total_amount_xaf, j.job_number, j.customer_id
         FROM estimates e JOIN job_cards j ON j.garage_id = e.garage_id AND j.id = e.job_card_id
         WHERE e.garage_id = $1 AND e.id = $2 FOR UPDATE OF e`,
        [req.user.garageId, estimateId],
      );
      if (!locked.rowCount) return { missing: true };
      const estimate = locked.rows[0];
      if (estimate.status !== 'draft') return { conflict: true };
      const lines = await client.query('SELECT 1 FROM estimate_lines WHERE garage_id = $1 AND estimate_id = $2 LIMIT 1', [req.user.garageId, estimateId]);
      if (!lines.rowCount) return { empty: true };
      const updated = await client.query("UPDATE estimates SET status = 'waiting_for_approval', sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2 RETURNING id, public_id, status, sent_at", [req.user.garageId, estimateId]);
      await client.query("UPDATE job_cards SET status = 'waiting_for_approval', updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2", [req.user.garageId, estimate.job_card_id]);
      await client.query(
        `INSERT INTO notifications (garage_id, recipient_user_id, notification_type, payload)
         SELECT $1, u.id, 'estimate_approval_requested', jsonb_build_object('estimatePublicId', $2, 'jobNumber', $3, 'totalAmountXaf', $4)
         FROM users u WHERE u.garage_id = $1 AND u.customer_id = $5 AND u.role = 'customer' AND u.is_active = TRUE`,
        [req.user.garageId, estimate.public_id, estimate.job_number, estimate.total_amount_xaf, estimate.customer_id],
      );
      return { estimate: updated.rows[0] };
    });
    if (sent.missing) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Estimate not found.' } });
    if (sent.conflict) return res.status(409).json({ error: { code: 'INVALID_ESTIMATE_STATE', message: 'Only a draft estimate can be sent for approval.' } });
    if (sent.empty) return badRequest(res, 'An estimate must contain at least one line before it can be sent.');
    return res.json({ data: sent.estimate });
  } catch (error) { return next(error); }
});

router.post('/:estimateId/decision', requireAuthenticatedUser, async (req, res, next) => {
  const estimateId = parseId(req.params.estimateId);
  if (!estimateId) return badRequest(res, 'estimateId must be a positive integer.');
  if (req.user.role !== 'customer' || !req.user.customerId || !req.user.garageId) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'A customer account is required to decide on an estimate.' } });
  const { decision, customer_note: customerNote = null } = req.body ?? {};
  if (!['approved', 'rejected'].includes(decision)) return badRequest(res, 'decision must be approved or rejected.');
  if (customerNote !== null && (typeof customerNote !== 'string' || customerNote.trim().length > 2000)) return badRequest(res, 'customer_note must be text with at most 2000 characters, or null.');
  try {
    const result = await runTransaction(async (client) => {
      const locked = await client.query(
        `SELECT e.id, e.public_id, e.job_card_id, e.status, j.job_number FROM estimates e
         JOIN job_cards j ON j.garage_id = e.garage_id AND j.id = e.job_card_id
         WHERE e.garage_id = $1 AND e.id = $2 AND j.customer_id = $3 FOR UPDATE OF e`,
        [req.user.garageId, estimateId, req.user.customerId],
      );
      if (!locked.rowCount) return { missing: true };
      if (locked.rows[0].status !== 'waiting_for_approval') return { conflict: true };
      const estimate = locked.rows[0];
      await client.query(
        `INSERT INTO estimate_decisions (garage_id, estimate_id, customer_id, customer_user_id, decision, customer_note)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [req.user.garageId, estimateId, req.user.customerId, req.user.id, decision, customerNote?.trim() || null],
      );
      await client.query('UPDATE estimates SET status = $3, updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2', [req.user.garageId, estimateId, decision]);
      if (decision === 'approved') {
        await client.query("UPDATE job_cards SET status = 'in_progress', updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2 AND status = 'waiting_for_approval'", [req.user.garageId, estimate.job_card_id]);
      } else {
        await client.query("UPDATE job_cards SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2", [req.user.garageId, estimate.job_card_id]);
      }
      await client.query(
        `INSERT INTO notifications (garage_id, recipient_user_id, notification_type, payload)
         SELECT $1, u.id, 'estimate_decision_received', jsonb_build_object('estimatePublicId', $2, 'jobNumber', $3, 'decision', $4)
         FROM users u WHERE u.garage_id = $1 AND u.role IN ('garage_admin', 'secretary') AND u.is_active = TRUE`,
        [req.user.garageId, estimate.public_id, estimate.job_number, decision],
      );
      return { decision, status: decision };
    });
    if (result.missing) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Estimate not found.' } });
    if (result.conflict) return res.status(409).json({ error: { code: 'INVALID_ESTIMATE_STATE', message: 'Only an estimate waiting for approval can receive a decision.' } });
    return res.json({ data: result });
  } catch (error) { return next(error); }
});

export default router;

