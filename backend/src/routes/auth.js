import { Router } from 'express';
import { pool } from '../db/pool.js';
import { createAccessToken, verifyPassword } from '../auth/credentials.js';
import { hashAccessToken, requireAuthenticatedUser } from '../middleware/authenticate.js';

const router = Router();
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

router.post('/login', async (req, res, next) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || !email.trim() || email.trim().length > 255 || typeof password !== 'string' || !password || password.length > 1024) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'A valid email and password are required.' } });
  }
  try {
    const result = await pool.query(
      `SELECT id, public_id AS "publicId", garage_id AS "garageId", branch_id AS "branchId", customer_id AS "customerId", role, full_name AS "fullName", email, password_hash
       FROM users WHERE LOWER(email) = LOWER($1) AND is_active = TRUE
 AND NOT EXISTS (SELECT 1 FROM garages g WHERE g.id = users.garage_id AND g.is_suspended)`,
      [email.trim()],
    );
    const user = result.rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' } });
    }

    const token = createAccessToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await pool.query(
      'INSERT INTO auth_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, hashAccessToken(token), expiresAt],
    );
    delete user.password_hash;
    return res.json({
      data: {
        accessToken: token,
        tokenType: 'Bearer',
        expiresAt: expiresAt.toISOString(),
        user,
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', requireAuthenticatedUser, (req, res) => res.json({ data: { user: req.user } }));

router.post('/logout', requireAuthenticatedUser, async (req, res, next) => {
  try {
    await pool.query('UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE token_hash = $1 AND revoked_at IS NULL', [req.authTokenHash]);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;


