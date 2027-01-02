import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';

const router = Router();

/**
 * GET /api/v1/dashboard
 * Role-scoped overview:
 *  - service_admin: garage counts & status only (never internal job cards — NFR-004)
 *  - garage_admin / hod / secretary: open garage job cards + today's collected revenue
 *  - mechanic: assigned job cards only, revenue hidden (FR-041)
 *  - customer: own job cards only
 */
router.get('/', requireAuthenticatedUser, async (req, res, next) => {
  const { role, garageId, customerId, id: userId } = req.user;
  try {
    if (role === 'service_admin') {
      const { rows } = await pool.query(
        `SELECT id, public_id AS "publicId", name, address, contact_number AS "contactNumber",
                email, subscription_plan AS "subscriptionPlan", is_suspended AS "isSuspended",
                subscription_expires_at AS "subscriptionExpiresAt"
         FROM garages ORDER BY name`,
      );
      return res.json({
        data: {
          totalGarages: rows.length,
          activeGarages: rows.filter((g) => !g.isSuspended).length,
          suspendedGarages: rows.filter((g) => g.isSuspended).length,
          garages: rows,
        },
      });
    }

    const params = [garageId];
    let scopeSql = '';
    if (role === 'customer') {
      params.push(customerId);
      scopeSql = ` AND j.customer_id = $${params.length}`;
    } else if (role === 'mechanic') {
      params.push(userId);
      scopeSql = ` AND EXISTS (
        SELECT 1 FROM job_card_assignments a
        WHERE a.garage_id = j.garage_id AND a.job_card_id = j.id
          AND a.mechanic_user_id = $${params.length} AND a.released_at IS NULL
      )`;
    }

    const jobsResult = await pool.query(
      `SELECT j.id, j.public_id AS "publicId", j.job_number AS "jobNumber", j.status,
              j.department, j.customer_complaint AS "customerComplaint",
              j.expected_completion_at AS "expectedCompletionAt",
              j.created_at AS "createdAt", j.updated_at AS "updatedAt",
              c.full_name AS "customerName", c.phone_number AS "customerPhone",
              v.registration_number AS "registrationNumber",
              CONCAT(v.brand, ' ', v.model) AS "vehicleLabel"
       FROM job_cards j
       JOIN customers c ON c.garage_id = j.garage_id AND c.id = j.customer_id
       JOIN vehicles v ON v.garage_id = j.garage_id AND v.id = j.vehicle_id
       WHERE j.garage_id = $1${scopeSql}
       ORDER BY j.created_at DESC, j.id DESC`,
      params,
    );

    let collectedTodayXaf = null;
    if (role !== 'mechanic' && role !== 'customer') {
      const rev = await pool.query(
        `SELECT COALESCE(SUM(amount_xaf), 0)::bigint AS total
         FROM payments
         WHERE garage_id = $1
           AND (paid_at AT TIME ZONE 'Africa/Douala')::date = (CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Douala')::date`,
        [garageId],
      );
      collectedTodayXaf = Number(rev.rows[0].total);
    }

    const garage = (
      await pool.query(
        `SELECT id, name, vat_enabled AS "vatEnabled", vat_rate AS "vatRate", currency
         FROM garages WHERE id = $1`,
        [garageId],
      )
    ).rows[0] ?? null;

    return res.json({
      data: {
        jobCards: jobsResult.rows,
        collectedTodayXaf,
        garage,
      },
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
