import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { hashPassword } from '../auth/credentials.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { badRequest, handleDatabaseError, parseId, requireGarageRoles } from '../middleware/garageAccess.js';

const router = Router();
const resettableRoles = new Set(['hod', 'secretary', 'mechanic', 'customer']);
const creatableRoles = new Set(['hod', 'secretary', 'mechanic', 'customer']);
const validDepartments = new Set(['electrical', 'mechanical', 'painting_panel']);

// GET /api/v1/users — staff may query ?role=mechanic for assignment; garage_admin lists all
router.get('/', requireAuthenticatedUser, requireGarageRoles('garage_admin', 'hod', 'secretary'), async (req, res, next) => {
  const roleFilter = typeof req.query.role === 'string' ? req.query.role.trim() : '';
  if (roleFilter && !creatableRoles.has(roleFilter) && roleFilter !== 'garage_admin') {
    return badRequest(res, 'Invalid role filter.');
  }
  if (req.user.role !== 'garage_admin' && roleFilter !== 'mechanic' && roleFilter !== 'hod') {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only the garage administrator can list all users.' } });
  }
  try {
    const params = [req.user.garageId];
    let sql = `SELECT id, public_id AS "publicId", role, department, customer_id AS "customerId",
                      full_name AS "fullName", email, phone_number AS "phoneNumber",
                      is_active AS "isActive", created_at AS "createdAt"
               FROM users WHERE garage_id = $1`;
    if (roleFilter) {
      params.push(roleFilter);
      sql += ` AND role = $${params.length}`;
    }
    sql += ' ORDER BY full_name, id';
    const { rows } = await pool.query(sql, params);
    return res.json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

// POST /api/v1/users — FR-001 owner creates staff/customer accounts for own garage only
router.post('/', requireAuthenticatedUser, requireGarageRoles('garage_admin'), async (req, res) => {
  const { role, fullName, email, password, phoneNumber = null, department = null, customerId = null } = req.body ?? {};
  if (!creatableRoles.has(role)) return badRequest(res, 'role must be hod, secretary, mechanic, or customer.');
  if (typeof fullName !== 'string' || !fullName.trim() || fullName.trim().length > 180) return badRequest(res, 'fullName is required.');
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return badRequest(res, 'A valid email is required.');
  if (typeof password !== 'string' || password.length < 8 || password.length > 1024) return badRequest(res, 'password must be 8 to 1024 characters.');
  if (department !== null && !validDepartments.has(department)) return badRequest(res, 'department must be electrical, mechanical, or painting_panel.');
  if (role === 'customer' && !parseId(String(customerId ?? ''))) return badRequest(res, 'customerId is required for customer accounts.');

  try {
    const passwordHash = await hashPassword(password);
    const { rows } = await pool.query(
      `INSERT INTO users (public_id, garage_id, customer_id, role, department, full_name, email, password_hash, phone_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, public_id AS "publicId", role, department, customer_id AS "customerId",
                 full_name AS "fullName", email, phone_number AS "phoneNumber", is_active AS "isActive"`,
      [
        randomUUID(),
        req.user.garageId,
        role === 'customer' ? Number(customerId) : null,
        role,
        role === 'customer' ? null : department,
        fullName.trim(),
        email.trim().toLowerCase(),
        passwordHash,
        phoneNumber ? String(phoneNumber).trim() : null,
      ],
    );
    return res.status(201).json({ data: rows[0] });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
});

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
