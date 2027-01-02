import { describe, expect, it } from 'vitest';
import {
  evaluateTransition,
  getMoveBackTarget,
  getPrimaryNextStatus,
  JOB_STATUS,
  MAIN_FLOW,
} from './jobStatus.js';

describe('jobStatus module (Decision 5)', () => {
  it('follows the exact 8-step main workflow order', () => {
    expect(MAIN_FLOW).toEqual([
      'received',
      'diagnosing',
      'waiting_for_approval',
      'in_progress',
      'completed',
      'quality_check',
      'ready_for_collection',
      'collected',
    ]);
  });

  it('FR-025/clarification: allows forward moves step by step including waiting_for_parts loop', () => {
    expect(
      evaluateTransition({ from: JOB_STATUS.RECEIVED, to: JOB_STATUS.DIAGNOSING, role: 'secretary' }).allowed,
    ).toBe(true);
    expect(
      evaluateTransition({ from: JOB_STATUS.DIAGNOSING, to: JOB_STATUS.WAITING_FOR_APPROVAL, role: 'garage_admin' }).allowed,
    ).toBe(true);
    expect(
      evaluateTransition({ from: JOB_STATUS.IN_PROGRESS, to: JOB_STATUS.WAITING_FOR_PARTS, role: 'mechanic' }).allowed,
    ).toBe(true);
    expect(
      evaluateTransition({ from: JOB_STATUS.WAITING_FOR_PARTS, to: JOB_STATUS.IN_PROGRESS, role: 'mechanic', estimateApproved: true }).allowed,
    ).toBe(true);
    const toCompleted = evaluateTransition({ from: JOB_STATUS.IN_PROGRESS, to: JOB_STATUS.COMPLETED, role: 'mechanic' });
    expect(toCompleted.allowed).toBe(true);
    // FR-031: triggers automatic invoice generation
    expect(toCompleted.triggersInvoice).toBe(true);
    expect(
      evaluateTransition({ from: JOB_STATUS.COMPLETED, to: JOB_STATUS.QUALITY_CHECK, role: 'hod' }).allowed,
    ).toBe(true);
    expect(
      evaluateTransition({ from: JOB_STATUS.QUALITY_CHECK, to: JOB_STATUS.READY_FOR_COLLECTION, role: 'garage_admin' }).allowed,
    ).toBe(true);
  });

  it('rejects skipping stages', () => {
    const res = evaluateTransition({ from: JOB_STATUS.RECEIVED, to: JOB_STATUS.IN_PROGRESS, role: 'garage_admin', estimateApproved: true });
    expect(res.allowed).toBe(false);
    expect(res.code).toBe('SKIP_NOT_ALLOWED');
  });

  it('FR-038: work starts only after customer approves estimate', () => {
    const blocked = evaluateTransition({
      from: JOB_STATUS.WAITING_FOR_APPROVAL,
      to: JOB_STATUS.IN_PROGRESS,
      role: 'mechanic',
      estimateApproved: false,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.code).toBe('APPROVAL_REQUIRED');

    const allowed = evaluateTransition({
      from: JOB_STATUS.WAITING_FOR_APPROVAL,
      to: JOB_STATUS.IN_PROGRESS,
      role: 'mechanic',
      estimateApproved: true,
    });
    expect(allowed.allowed).toBe(true);
  });

  it('FR-039: adding a line after approval sends job back to waiting_for_approval', () => {
    const res = evaluateTransition({
      from: JOB_STATUS.IN_PROGRESS,
      to: JOB_STATUS.WAITING_FOR_APPROVAL,
      role: 'mechanic',
      hasAddedLineAfterApproval: true,
    });
    expect(res.allowed).toBe(true);
    expect(res.kind).toBe('reapproval');
  });

  it('FR-020/FR-044: customer rejection cancels the job card', () => {
    const ok = evaluateTransition({
      from: JOB_STATUS.WAITING_FOR_APPROVAL,
      to: JOB_STATUS.CANCELLED,
      role: 'customer',
      isCustomerDecision: true,
    });
    expect(ok.allowed).toBe(true);

    const blocked = evaluateTransition({
      from: JOB_STATUS.WAITING_FOR_APPROVAL,
      to: JOB_STATUS.CANCELLED,
      role: 'secretary',
    });
    expect(blocked.allowed).toBe(false);
  });

  it('FR-037: only garage_admin moves a job back one stage, with a reason', () => {
    expect(getMoveBackTarget(JOB_STATUS.QUALITY_CHECK)).toBe(JOB_STATUS.COMPLETED);

    const wrongRole = evaluateTransition({
      from: JOB_STATUS.QUALITY_CHECK,
      to: JOB_STATUS.COMPLETED,
      role: 'secretary',
      reason: 'Need rework',
    });
    expect(wrongRole.allowed).toBe(false);
    expect(wrongRole.code).toBe('OWNER_ONLY_MOVE_BACK');

    const noReason = evaluateTransition({
      from: JOB_STATUS.QUALITY_CHECK,
      to: JOB_STATUS.COMPLETED,
      role: 'garage_admin',
      reason: '   ',
    });
    expect(noReason.allowed).toBe(false);
    expect(noReason.code).toBe('REASON_REQUIRED');

    const ok = evaluateTransition({
      from: JOB_STATUS.QUALITY_CHECK,
      to: JOB_STATUS.COMPLETED,
      role: 'garage_admin',
      reason: 'Brake pedal still soft',
    });
    expect(ok.allowed).toBe(true);
    expect(ok.kind).toBe('move_back');
  });

  it('FR-035/FR-048: collected requires zero balance & current bill, or owner override on current bill', () => {
    expect(
      evaluateTransition({
        from: JOB_STATUS.READY_FOR_COLLECTION,
        to: JOB_STATUS.COLLECTED,
        role: 'secretary',
        balanceXaf: 0,
        billingStatus: 'current',
      }).allowed,
    ).toBe(true);

    expect(
      evaluateTransition({
        from: JOB_STATUS.READY_FOR_COLLECTION,
        to: JOB_STATUS.COLLECTED,
        role: 'secretary',
        balanceXaf: 15000,
        billingStatus: 'current',
      }).code,
    ).toBe('UNPAID_BALANCE');

    expect(
      evaluateTransition({
        from: JOB_STATUS.READY_FOR_COLLECTION,
        to: JOB_STATUS.COLLECTED,
        role: 'secretary',
        balanceXaf: 15000,
        billingStatus: 'current',
        ownerOverride: true,
      }).code,
    ).toBe('OWNER_ONLY_OVERRIDE');

    expect(
      evaluateTransition({
        from: JOB_STATUS.READY_FOR_COLLECTION,
        to: JOB_STATUS.COLLECTED,
        role: 'garage_admin',
        balanceXaf: 15000,
        billingStatus: 'current',
        ownerOverride: true,
      }).allowed,
    ).toBe(true);

    expect(
      evaluateTransition({
        from: JOB_STATUS.READY_FOR_COLLECTION,
        to: JOB_STATUS.COLLECTED,
        role: 'garage_admin',
        balanceXaf: 15000,
        billingStatus: 'out_of_date',
        ownerOverride: true,
      }).code,
    ).toBe('BILL_OUT_OF_DATE');
  });

  it('returns the expected primary next step', () => {
    expect(getPrimaryNextStatus(JOB_STATUS.WAITING_FOR_PARTS)).toBe(JOB_STATUS.IN_PROGRESS);
    expect(getPrimaryNextStatus(JOB_STATUS.IN_PROGRESS)).toBe(JOB_STATUS.COMPLETED);
    expect(getPrimaryNextStatus(JOB_STATUS.COLLECTED)).toBeNull();
  });
});
