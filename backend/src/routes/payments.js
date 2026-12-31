import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { pool } from '../db/pool.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { requireGarageRoles, badRequest, parseId } from '../middleware/garageAccess.js';
import { issueReceipt } from './billing.js';

const router = Router();
const methods = ['cash', 'mtn_momo', 'orange_money', 'bank_transfer'];
const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

router.post('/:invoiceId/payments', requireAuthenticatedUser,
  requireGarageRoles('garage_admin', 'secretary'), async (req, res) => {
    const invoiceId = parseId(req.params.invoiceId);
    const { amountXaf, paymentMethod, transactionId } = req.body ?? {};
    const reference = typeof transactionId === 'string' ? transactionId.trim() : '';
    if (!invoiceId) return badRequest(res, 'invoiceId must be a positive integer.');
    if (!Number.isSafeInteger(amountXaf) || amountXaf <= 0) return badRequest(res, 'amountXaf must be a whole number above 0.');
    if (!methods.includes(paymentMethod)) return badRequest(res, `paymentMethod must be one of: ${methods.join(', ')}.`);
    if (paymentMethod !== 'cash' && !reference) return badRequest(res, 'transactionId is required for non-cash payments.');
    if (reference.length > 120) return badRequest(res, 'transactionId is too long.');

    const { garageId, id: userId } = req.user;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const invoice = (await client.query(
        'SELECT job_card_id FROM invoices WHERE garage_id = $1 AND id = $2', [garageId, invoiceId],
      )).rows[0];
      if (!invoice) throw httpError(404, 'Invoice not found.');
      // Lock the job card so two payments cannot both spend the same balance.
      await client.query('SELECT id FROM job_cards WHERE garage_id = $1 AND id = $2 FOR UPDATE', [garageId, invoice.job_card_id]);
      const latest = (await client.query(
        `SELECT id, billing_status, total_amount_xaf FROM invoices
         WHERE garage_id = $1 AND job_card_id = $2 ORDER BY revision_number DESC LIMIT 1`,
        [garageId, invoice.job_card_id],
      )).rows[0];
      if (String(latest.id) !== String(invoiceId)) throw httpError(409, 'Pay against the latest invoice revision.');
      if (latest.billing_status !== 'current') throw httpError(409, 'The bill is out of date. Re-bill first.');
      const paid = (await client.query(
        `SELECT COALESCE(SUM(p.amount_xaf), 0) AS paid FROM payments p
         JOIN invoices i ON i.id = p.invoice_id WHERE i.garage_id = $1 AND i.job_card_id = $2`,
        [garageId, invoice.job_card_id],
      )).rows[0].paid;
      if (amountXaf > Number(latest.total_amount_xaf) - Number(paid)) throw httpError(409, 'Amount is more than the balance.');

      const payment = (await client.query(
        `INSERT INTO payments (garage_id, invoice_id, recorded_by_user_id, public_id, amount_xaf, payment_method, transaction_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, public_id AS "publicId"`,
        [garageId, invoiceId, userId, randomUUID(), amountXaf, paymentMethod, reference || null],
      )).rows[0];
      const receipt = await issueReceipt(client, { garageId, paymentId: payment.id, userId });
      await client.query('COMMIT');
      return res.status(201).json({ data: { payment, receipt } });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });

export default router;
