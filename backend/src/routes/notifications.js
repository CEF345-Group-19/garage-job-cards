import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { badRequest, parseId } from '../middleware/garageAccess.js';

const router = Router();

router.get('/', requireAuthenticatedUser, async (req, res, next) => {
  if (!req.user.garageId) {
    return res.json({ data: [] });
  }
  try {
    const { rows } = await pool.query(
      `SELECT id, notification_type AS "notificationType", payload,
              read_at AS "readAt", created_at AS "createdAt"
       FROM notifications
       WHERE garage_id = $1 AND recipient_user_id = $2
       ORDER BY created_at DESC LIMIT 50`,
      [req.user.garageId, req.user.id],
    );
    return res.json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:notificationId/read', requireAuthenticatedUser, async (req, res, next) => {
  const id = parseId(req.params.notificationId);
  if (!id) return badRequest(res, 'notificationId must be a positive integer.');
  try {
    const { rows } = await pool.query(
      `UPDATE notifications
       SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
       WHERE garage_id = $1 AND recipient_user_id = $2 AND id = $3
       RETURNING id, notification_type AS "notificationType", payload, read_at AS "readAt", created_at AS "createdAt"`,
      [req.user.garageId, req.user.id, id],
    );
    if (!rows[0]) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Notification not found.' } });
    return res.json({ data: rows[0] });
  } catch (error) {
    return next(error);
  }
});

export default router;
