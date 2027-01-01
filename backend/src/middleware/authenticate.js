import { createHash } from 'node:crypto';
import { pool } from '../db/pool.js';

const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function hashAccessToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export async function authenticateRequest(req, res, next) {
  req.user = null;
  req.authTokenHash = null;
  const header = req.get('authorization');
  if (!header) return next();

  const match = /^Bearer ([A-Za-z0-9_-]+)$/.exec(header);
  if (!match || !tokenPattern.test(match[1])) {
    return res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'The access token is invalid or expired.' } });
  }

  const tokenHash = hashAccessToken(match[1]);
  try {
    const result = await pool.query(
      `SELECT u.id, u.public_id AS "publicId", u.garage_id AS "garageId", u.branch_id AS "branchId", u.customer_id AS "customerId", u.role, u.full_name AS "fullName", u.email
       FROM auth_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > CURRENT_TIMESTAMP AND u.is_active = TRUE
 AND NOT EXISTS (SELECT 1 FROM garages g WHERE g.id = u.garage_id AND g.is_suspended)`,
      [tokenHash],
    );
    if (!result.rowCount) {
      return res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'The access token is invalid or expired.' } });
    }
    req.user = result.rows[0];
    req.authTokenHash = tokenHash;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAuthenticatedUser(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in is required.' } });
  }
  return next();
}

