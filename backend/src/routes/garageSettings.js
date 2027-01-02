import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { badRequest, requireGarageRoles } from '../middleware/garageAccess.js';

const router = Router();
const fields = `id, public_id AS "publicId", name, address, contact_number AS "contactNumber",
  email, subscription_plan AS "subscriptionPlan", vat_enabled AS "vatEnabled",
  vat_rate AS "vatRate", currency, is_suspended AS "isSuspended",
  subscription_expires_at AS "subscriptionExpiresAt"`;

// FR-045: Per-garage VAT configuration (owner only)
router.get('/', requireAuthenticatedUser, requireGarageRoles('garage_admin', 'hod', 'secretary'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT ${fields} FROM garages WHERE id = $1`, [req.user.garageId]);
    if (!rows[0]) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Garage not found.' } });
    return res.json({ data: rows[0] });
  } catch (error) {
    return next(error);
  }
});

router.patch('/', requireAuthenticatedUser, requireGarageRoles('garage_admin'), async (req, res, next) => {
  const { vatEnabled, vatRate, name, address, contactNumber } = req.body ?? {};
  const updates = [];
  const values = [req.user.garageId];

  if (vatEnabled !== undefined) {
    if (typeof vatEnabled !== 'boolean') return badRequest(res, 'vatEnabled must be true or false.');
    values.push(vatEnabled);
    updates.push(`vat_enabled = $${values.length}`);
  }
  if (vatRate !== undefined) {
    const rate = Number(vatRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) return badRequest(res, 'vatRate must be a number between 0 and 100.');
    values.push(rate);
    updates.push(`vat_rate = $${values.length}`);
  }
  for (const [col, val, label] of [
    ['name', name, 'name'],
    ['address', address, 'address'],
    ['contact_number', contactNumber, 'contactNumber'],
  ]) {
    if (val !== undefined) {
      if (typeof val !== 'string' || !val.trim() || val.trim().length > 180) {
        return badRequest(res, `${label} must be non-empty text of at most 180 characters.`);
      }
      values.push(val.trim());
      updates.push(`${col} = $${values.length}`);
    }
  }

  if (updates.length === 0) return badRequest(res, 'Provide at least one setting to update.');
  try {
    const { rows } = await pool.query(
      `UPDATE garages SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 RETURNING ${fields}`,
      values,
    );
    return res.json({ data: rows[0] });
  } catch (error) {
    return next(error);
  }
});

export default router;
