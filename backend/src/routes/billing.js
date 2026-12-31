import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { pool } from '../db/pool.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { requireGarageRoles, badRequest, parseId } from '../middleware/garageAccess.js';

const router = Router();
const notFound = (res, message) => res.status(404).json({ error: { code: 'NOT_FOUND', message } });
const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

// Latest invoice total minus everything paid on any revision of that job's invoice.
async function balanceOf(db, garageId, jobCardId) {
  const { rows } = await db.query(
    `SELECT i.id, i.billing_status,
       i.total_amount_xaf - COALESCE((SELECT SUM(p.amount_xaf) FROM payments p
         JOIN invoices x ON x.id = p.invoice_id
         WHERE x.garage_id = $1 AND x.job_card_id = $2), 0) AS balance
     FROM invoices i WHERE i.garage_id = $1 AND i.job_card_id = $2
     ORDER BY i.revision_number DESC LIMIT 1`,
    [garageId, jobCardId],
  );
  return rows[0] && { ...rows[0], balance: Number(rows[0].balance) };
}

// Payments code: call this right after inserting a payment, inside the same transaction.
export async function issueReceipt(db, { garageId, paymentId, userId }) {
  const found = await db.query(
    `SELECT i.job_card_id FROM payments p JOIN invoices i ON i.id = p.invoice_id
     WHERE p.garage_id = $1 AND p.id = $2`,
    [garageId, paymentId],
  );
  if (!found.rows[0]) throw httpError(404, 'Payment not found.');
  const jobCardId = found.rows[0].job_card_id;
  const { balance } = await balanceOf(db, garageId, jobCardId);
  const owed = Math.max(balance, 0);
  await db.query(
    `UPDATE debts SET outstanding_amount_xaf = $3::bigint,
       status = CASE WHEN $3::bigint = 0 THEN 'settled' ELSE 'open' END,
       settled_at = CASE WHEN $3::bigint = 0 THEN CURRENT_TIMESTAMP END
     WHERE garage_id = $1 AND status = 'open'
       AND invoice_id IN (SELECT id FROM invoices WHERE garage_id = $1 AND job_card_id = $2)`,
    [garageId, jobCardId, owed],
  );
  const receipt = await db.query(
    `INSERT INTO receipts (garage_id, payment_id, issued_by_user_id, receipt_number)
     VALUES ($1,$2,$3,$4) RETURNING id, receipt_number AS "receiptNumber", issued_at AS "issuedAt"`,
    [garageId, paymentId, userId, `RC-${paymentId}`],
  );
  return { ...receipt.rows[0], balanceXaf: owed };
}

router.get('/receipts/:receiptId', requireAuthenticatedUser,
  requireGarageRoles('garage_admin', 'secretary', 'customer'), async (req, res) => {
    const id = parseId(req.params.receiptId);
    if (!id) return badRequest(res, 'receiptId must be a positive integer.');
    const { rows } = await pool.query(
      `SELECT r.receipt_number AS "receiptNumber", r.issued_at AS "issuedAt", g.name AS "garageName",
         j.job_number AS "jobNumber", p.amount_xaf AS "amountXaf", p.payment_method AS "paymentMethod",
         p.transaction_id AS "transactionId"
       FROM receipts r
       JOIN payments p ON p.id = r.payment_id
       JOIN invoices i ON i.id = p.invoice_id
       JOIN job_cards j ON j.id = i.job_card_id
       JOIN garages g ON g.id = r.garage_id
       WHERE r.garage_id = $1 AND r.id = $2 AND ($3::bigint IS NULL OR j.customer_id = $3)`,
      [req.user.garageId, id, req.user.role === 'customer' ? req.user.customerId : null],
    );
    return rows[0] ? res.json({ data: rows[0] }) : notFound(res, 'Receipt not found.');
  });

router.get('/debts', requireAuthenticatedUser, requireGarageRoles('garage_admin', 'secretary'), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT d.public_id AS "publicId", j.job_number AS "jobNumber", d.override_reason AS "reason",
       d.original_amount_xaf AS "originalAmountXaf", d.outstanding_amount_xaf AS "outstandingAmountXaf",
       d.created_at AS "createdAt"
     FROM debts d JOIN invoices i ON i.id = d.invoice_id JOIN job_cards j ON j.id = i.job_card_id
     WHERE d.garage_id = $1 AND d.status = 'open' ORDER BY d.created_at`,
    [req.user.garageId],
  );
  res.json({ data: rows });
});

router.post('/job-cards/:jobCardId/override-collect', requireAuthenticatedUser,
  requireGarageRoles('garage_admin'), async (req, res) => {
    const id = parseId(req.params.jobCardId);
    const { reason, collectorName, handoverConfirmation } = req.body ?? {};
    if (!id || ![reason, collectorName, handoverConfirmation].every((v) => typeof v === 'string' && v.trim() && v.length <= 180)) {
      return badRequest(res, 'reason, collectorName and handoverConfirmation are required.');
    }
    const { garageId, id: userId } = req.user;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const card = (await client.query(
        'SELECT status FROM job_cards WHERE garage_id = $1 AND id = $2 FOR UPDATE', [garageId, id],
      )).rows[0];
      if (!card) throw httpError(404, 'Job card not found.');
      if (card.status !== 'ready_for_collection') throw httpError(409, 'The vehicle is not ready for collection.');
      const bill = await balanceOf(client, garageId, id);
      if (!bill) throw httpError(409, 'There is no invoice yet.');
      if (bill.billing_status !== 'current') throw httpError(409, 'The bill is out of date. Re-bill first.');
      if (bill.balance <= 0) throw httpError(409, 'Nothing is owed. Use normal collection.');
      const debt = (await client.query(
        `INSERT INTO debts (garage_id, invoice_id, owner_user_id, public_id, override_reason,
           original_amount_xaf, outstanding_amount_xaf)
         VALUES ($1,$2,$3,$4,$5,$6,$6) RETURNING public_id AS "publicId", outstanding_amount_xaf AS "outstandingAmountXaf"`,
        [garageId, bill.id, userId, randomUUID(), reason.trim(), bill.balance],
      )).rows[0];
      await client.query(
        `INSERT INTO vehicle_handovers (garage_id, job_card_id, released_by_user_id, collecting_person_name, handover_confirmation)
         VALUES ($1,$2,$3,$4,$5)`,
        [garageId, id, userId, collectorName.trim(), handoverConfirmation.trim()],
      );
      await client.query(
        "UPDATE job_cards SET status = 'collected', updated_at = CURRENT_TIMESTAMP WHERE garage_id = $1 AND id = $2",
        [garageId, id],
      );
      await client.query(
        `INSERT INTO job_card_status_changes (garage_id, job_card_id, changed_by_user_id, previous_status, new_status, reason)
         VALUES ($1,$2,$3,'ready_for_collection','collected',$4)`,
        [garageId, id, userId, reason.trim()],
      );
      await client.query('COMMIT');
      return res.status(201).json({ data: debt });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });

export default router;
