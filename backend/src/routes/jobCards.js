import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { badRequest, parseId } from '../middleware/garageAccess.js';

const router = Router();
const stages = ['received', 'diagnosing', 'waiting_for_approval', 'in_progress', 'waiting_for_parts', 'completed', 'quality_check', 'ready_for_collection', 'collected'];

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

export default router;
