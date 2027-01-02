/**
 * Single source of truth for GARCARD job card statuses and transition rules.
 *
 * Decision (docs/decisions.md — D-02):
 * The SRS contradicts itself between FR-025 (7 statuses) and page 8's workflow
 * diagram/clarification (adding Diagnosing, Quality Check, Ready for Collection).
 * This module implements the unified workflow:
 *   received -> diagnosing -> waiting_for_approval -> in_progress
 *     (waiting_for_parts loops back to in_progress)
 *   -> completed -> quality_check -> ready_for_collection -> collected
 *   cancelled happens when the customer rejects an estimate.
 */

export const JOB_STATUS = Object.freeze({
  RECEIVED: 'received',
  DIAGNOSING: 'diagnosing',
  WAITING_FOR_APPROVAL: 'waiting_for_approval',
  IN_PROGRESS: 'in_progress',
  WAITING_FOR_PARTS: 'waiting_for_parts',
  COMPLETED: 'completed',
  QUALITY_CHECK: 'quality_check',
  READY_FOR_COLLECTION: 'ready_for_collection',
  COLLECTED: 'collected',
  CANCELLED: 'cancelled',
});

/** Main linear progression shown in the ticket stepper. */
export const MAIN_FLOW = Object.freeze([
  JOB_STATUS.RECEIVED,
  JOB_STATUS.DIAGNOSING,
  JOB_STATUS.WAITING_FOR_APPROVAL,
  JOB_STATUS.IN_PROGRESS,
  JOB_STATUS.COMPLETED,
  JOB_STATUS.QUALITY_CHECK,
  JOB_STATUS.READY_FOR_COLLECTION,
  JOB_STATUS.COLLECTED,
]);

/** Every valid status including the pause branch and cancellation. */
export const ALL_STATUSES = Object.freeze([
  JOB_STATUS.RECEIVED,
  JOB_STATUS.DIAGNOSING,
  JOB_STATUS.WAITING_FOR_APPROVAL,
  JOB_STATUS.IN_PROGRESS,
  JOB_STATUS.WAITING_FOR_PARTS,
  JOB_STATUS.COMPLETED,
  JOB_STATUS.QUALITY_CHECK,
  JOB_STATUS.READY_FOR_COLLECTION,
  JOB_STATUS.COLLECTED,
  JOB_STATUS.CANCELLED,
]);

/** Bay board columns on desktop (in workshop order). */
export const BAY_COLUMNS = Object.freeze([
  JOB_STATUS.RECEIVED,
  JOB_STATUS.DIAGNOSING,
  JOB_STATUS.WAITING_FOR_APPROVAL,
  JOB_STATUS.IN_PROGRESS,
  JOB_STATUS.WAITING_FOR_PARTS,
  JOB_STATUS.COMPLETED,
  JOB_STATUS.QUALITY_CHECK,
  JOB_STATUS.READY_FOR_COLLECTION,
]);

/** Map of exact allowed forward moves (not counting owner move-back or FR-039 re-approval). */
const FORWARD_TRANSITIONS = Object.freeze({
  [JOB_STATUS.RECEIVED]: [JOB_STATUS.DIAGNOSING],
  [JOB_STATUS.DIAGNOSING]: [JOB_STATUS.WAITING_FOR_APPROVAL],
  [JOB_STATUS.WAITING_FOR_APPROVAL]: [JOB_STATUS.IN_PROGRESS, JOB_STATUS.CANCELLED],
  [JOB_STATUS.IN_PROGRESS]: [JOB_STATUS.WAITING_FOR_PARTS, JOB_STATUS.COMPLETED],
  [JOB_STATUS.WAITING_FOR_PARTS]: [JOB_STATUS.IN_PROGRESS],
  [JOB_STATUS.COMPLETED]: [JOB_STATUS.QUALITY_CHECK],
  [JOB_STATUS.QUALITY_CHECK]: [JOB_STATUS.READY_FOR_COLLECTION],
  [JOB_STATUS.READY_FOR_COLLECTION]: [JOB_STATUS.COLLECTED],
  [JOB_STATUS.COLLECTED]: [],
  [JOB_STATUS.CANCELLED]: [],
});

/** Previous single stage for Garage Admin move-back (FR-037). */
const MOVE_BACK_MAP = Object.freeze({
  [JOB_STATUS.DIAGNOSING]: JOB_STATUS.RECEIVED,
  [JOB_STATUS.WAITING_FOR_APPROVAL]: JOB_STATUS.DIAGNOSING,
  [JOB_STATUS.IN_PROGRESS]: JOB_STATUS.WAITING_FOR_APPROVAL,
  [JOB_STATUS.COMPLETED]: JOB_STATUS.IN_PROGRESS,
  [JOB_STATUS.QUALITY_CHECK]: JOB_STATUS.COMPLETED,
  [JOB_STATUS.READY_FOR_COLLECTION]: JOB_STATUS.QUALITY_CHECK,
  [JOB_STATUS.COLLECTED]: JOB_STATUS.READY_FOR_COLLECTION,
});

export function isTerminalStatus(status) {
  return status === JOB_STATUS.COLLECTED || status === JOB_STATUS.CANCELLED;
}

export function isOpenStatus(status) {
  return !isTerminalStatus(status);
}

/** Position inside MAIN_FLOW (Waiting for Parts maps visually to In Progress). */
export function mainFlowIndex(status) {
  if (status === JOB_STATUS.WAITING_FOR_PARTS) {
    return MAIN_FLOW.indexOf(JOB_STATUS.IN_PROGRESS);
  }
  return MAIN_FLOW.indexOf(status);
}

/** Returns the exact previous stage allowed for FR-037 move-back, or null. */
export function getMoveBackTarget(status) {
  return MOVE_BACK_MAP[status] || null;
}

/**
 * Returns the next allowed forward statuses given the current status and role/context.
 * Enforces:
 * - FR-038: work starts (in_progress) only after customer approves the estimate.
 * - FR-020/FR-044: rejection cancels the job (customer action).
 * - FR-035/FR-048: collected requires zero balance & current bill (or owner override on current bill).
 * - FR-037: only garage_admin moves back a stage, with a reason.
 */
export function getAllowedForwardTransitions(currentStatus) {
  return FORWARD_TRANSITIONS[currentStatus] ? [...FORWARD_TRANSITIONS[currentStatus]] : [];
}

/**
 * Validates whether a specific status transition is allowed.
 * @param {object} params
 * @param {string} params.from - current status
 * @param {string} params.to - target status
 * @param {string} params.role - user role
 * @param {boolean} [params.estimateApproved] - FR-038 latest estimate approved
 * @param {boolean} [params.isCustomerDecision] - FR-020/FR-044 approval/rejection action
 * @param {boolean} [params.hasAddedLineAfterApproval] - FR-039 re-approval loop
 * @param {number} [params.balanceXaf] - current invoice balance (whole XAF)
 * @param {string} [params.billingStatus] - 'current' | 'out_of_date' | null
 * @param {boolean} [params.ownerOverride] - FR-048 owner override to collect unpaid
 * @param {string} [params.reason] - FR-037 reason for moving back
 */
export function evaluateTransition({
  from,
  to,
  role,
  estimateApproved = false,
  isCustomerDecision = false,
  hasAddedLineAfterApproval = false,
  balanceXaf = 0,
  billingStatus = 'current',
  ownerOverride = false,
  reason = '',
}) {
  if (!ALL_STATUSES.includes(from) || !ALL_STATUSES.includes(to)) {
    return { allowed: false, code: 'INVALID_STATUS', message: 'Unknown job card status.' };
  }
  if (from === to) {
    return { allowed: false, code: 'NO_CHANGE', message: 'Job card is already in that status.' };
  }
  if (isTerminalStatus(from) && !(role === 'garage_admin' && MOVE_BACK_MAP[from] === to)) {
    return { allowed: false, code: 'JOB_CLOSED', message: 'A closed job card cannot advance further.' };
  }

  // FR-039: Adding a labour or part line after approval returns job to Waiting for Approval.
  if (hasAddedLineAfterApproval && to === JOB_STATUS.WAITING_FOR_APPROVAL) {
    if (from === JOB_STATUS.IN_PROGRESS || from === JOB_STATUS.WAITING_FOR_PARTS) {
      return { allowed: true, kind: 'reapproval' };
    }
  }

  // FR-037: Owner-only move back exactly one stage, with a non-empty reason.
  if (MOVE_BACK_MAP[from] === to) {
    if (role !== 'garage_admin') {
      return {
        allowed: false,
        code: 'OWNER_ONLY_MOVE_BACK',
        message: 'Only the Garage Administrator can move a job card back a stage.',
      };
    }
    if (!String(reason || '').trim()) {
      return {
        allowed: false,
        code: 'REASON_REQUIRED',
        message: 'A reason is required to move a job card back a stage.',
      };
    }
    if (to === JOB_STATUS.IN_PROGRESS && !estimateApproved) {
      return {
        allowed: false,
        code: 'APPROVAL_REQUIRED',
        message: 'The latest estimate must be approved before resuming work.',
      };
    }
    return { allowed: true, kind: 'move_back' };
  }

  const forward = FORWARD_TRANSITIONS[from] || [];
  if (!forward.includes(to)) {
    return {
      allowed: false,
      code: 'SKIP_NOT_ALLOWED',
      message: `Cannot move directly from ${from} to ${to}.`,
    };
  }

  // Role-specific guards
  if (to === JOB_STATUS.CANCELLED) {
    if (role !== 'customer' && role !== 'garage_admin') {
      return {
        allowed: false,
        code: 'CUSTOMER_REJECTION_ONLY',
        message: 'A job card is cancelled when the customer rejects the estimate.',
      };
    }
    if (!isCustomerDecision && role === 'customer') {
      return {
        allowed: false,
        code: 'CUSTOMER_REJECTION_ONLY',
        message: 'Use the estimate rejection action to cancel the job card.',
      };
    }
  }

  // FR-038: Work starts only after customer approves the estimate.
  if (from === JOB_STATUS.WAITING_FOR_APPROVAL && to === JOB_STATUS.IN_PROGRESS && !estimateApproved) {
    return {
      allowed: false,
      code: 'APPROVAL_REQUIRED',
      message: 'Work can start only after the customer approves the estimate.',
    };
  }

  // Mechanic may update In Progress / Waiting for Parts / Completed only (SRS Section 2.2)
  if (role === 'mechanic') {
    const mechanicAllowed = [
      JOB_STATUS.DIAGNOSING,
      JOB_STATUS.IN_PROGRESS,
      JOB_STATUS.WAITING_FOR_PARTS,
      JOB_STATUS.COMPLETED,
    ];
    if (!mechanicAllowed.includes(to)) {
      return {
        allowed: false,
        code: 'ROLE_FORBIDDEN',
        message: 'Mechanics can update diagnosing, in progress, waiting for parts, or completed.',
      };
    }
  }

  // Secretary cannot collect with unpaid balance unless owner overrides (FR-035, FR-048)
  if (to === JOB_STATUS.COLLECTED) {
    if (billingStatus === 'out_of_date') {
      return {
        allowed: false,
        code: 'BILL_OUT_OF_DATE',
        message: 'The bill is Out-of-Date. Re-bill before collecting the vehicle.',
      };
    }
    if (Number(balanceXaf) > 0) {
      if (!ownerOverride) {
        return {
          allowed: false,
          code: 'UNPAID_BALANCE',
          message: 'Balance must be zero before collection unless the owner overrides.',
        };
      }
      if (role !== 'garage_admin') {
        return {
          allowed: false,
          code: 'OWNER_ONLY_OVERRIDE',
          message: 'Only the Garage Administrator can override an unpaid balance.',
        };
      }
    }
  }

  // FR-031: Automatic invoice generation trigger when reaching Completed.
  const triggersInvoice = to === JOB_STATUS.COMPLETED;

  return { allowed: true, kind: 'forward', triggersInvoice };
}

/** Convenience helper returning the primary next button status in linear workflow. */
export function getPrimaryNextStatus(status) {
  if (status === JOB_STATUS.WAITING_FOR_PARTS) return JOB_STATUS.IN_PROGRESS;
  if (status === JOB_STATUS.IN_PROGRESS) return JOB_STATUS.COMPLETED;
  const list = FORWARD_TRANSITIONS[status] || [];
  return list[0] || null;
}
