import { Router } from 'express';
import { pool } from '../db/pool.js';
import { hashPassword } from '../auth/credentials.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { badRequest, parseId } from '../middleware/garageAccess.js';

const router = Router();
const resettableRoles = new Set(['secretary', 'mechanic', 'customer']);

router.post('/:userId/password-reset', requireAuthenticatedUser, async (req, res, next) => {
  const targetUserId = parseId(req.params.userId);
  if (!targetUserId) return badRequest(res, 'userId must be a positive integer.');
  if (req.user.role !== 'garage_admin' || !req.user.garageId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only the garage administrator can reset garage user passwords.' } });
  }
  if (String(targetUserId) === String(req.user.id)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Use the account password change flow to update your own password.' } });
  }

  const { new_password: newPassword } = req.body ?? {};
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 1024) {
    return badRequest(res, 'new_password must contain between 8 and 1024 characters.');
  }

  try {
    const passwordHash = await hashPassword(newPassword);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const target = await client.query(
        'SELECT id, role, email FROM users WHERE garage_id = $1 AND id = $2 FOR UPDATE',
        [req.user.garageId, targetUserId],
      );
      if (!target.rowCount || !resettableRoles.has(target.rows[0].role)) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Resettable user account not found in this garage.' } });
      }
      await client.query(
        'UPDATE users SET password_hash = $3, updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2',
        [req.user.garageId, targetUserId, passwordHash],
      );
      const revoked = await client.query(
        'UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL RETURNING id',
        [targetUserId],
      );
      await client.query('COMMIT');
      return res.json({
        data: {
          userId: targetUserId,
          email: target.rows[0].email,
          passwordReset: true,
          revokedSessionCount: revoked.rowCount,
        },
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return next(error);
  }
});

export default router;
