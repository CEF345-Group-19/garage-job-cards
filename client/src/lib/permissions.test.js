import { describe, expect, it } from 'vitest';
import {
  canAccessGarageJobs,
  canCreateJobCard,
  canEditDiagnosis,
  canEditPartsUsed,
  canMoveJobBack,
  canOverrideCollect,
  canResetPasswords,
  canSeeCustomerPhone,
  canSeeLinePrice,
  canSeeTotals,
  maskPhone,
  ROLES,
} from './permissions.js';

describe('permissions per role', () => {
  it('NFR-004: service_admin cannot access internal garage job cards', () => {
    expect(canAccessGarageJobs(ROLES.SERVICE_ADMIN)).toBe(false);
    expect(canAccessGarageJobs(ROLES.GARAGE_ADMIN)).toBe(true);
  });

  it('FR-010/FR-037/FR-048: only garage_admin resets passwords, moves back, or overrides collect', () => {
    expect(canResetPasswords(ROLES.GARAGE_ADMIN)).toBe(true);
    expect(canResetPasswords(ROLES.SECRETARY)).toBe(false);
    expect(canMoveJobBack(ROLES.GARAGE_ADMIN)).toBe(true);
    expect(canMoveJobBack(ROLES.HOD)).toBe(false);
    expect(canOverrideCollect(ROLES.GARAGE_ADMIN)).toBe(true);
    expect(canOverrideCollect(ROLES.SECRETARY)).toBe(false);
  });

  it('Section 2.2: secretary cannot edit diagnosis or parts, HOD can', () => {
    expect(canEditDiagnosis(ROLES.SECRETARY)).toBe(false);
    expect(canEditPartsUsed(ROLES.SECRETARY)).toBe(false);
    expect(canEditDiagnosis(ROLES.HOD)).toBe(true);
    expect(canEditPartsUsed(ROLES.HOD)).toBe(true);
    expect(canEditDiagnosis(ROLES.MECHANIC)).toBe(true);
  });

  it('FR-041: mechanic never sees totals and only sees prices they typed', () => {
    const mech = { id: 5, role: ROLES.MECHANIC };
    expect(canSeeTotals(ROLES.MECHANIC)).toBe(false);
    expect(canSeeTotals(ROLES.SECRETARY)).toBe(true);
    expect(canSeeLinePrice(mech, { enteredByUserId: 5 })).toBe(true);
    expect(canSeeLinePrice(mech, { enteredByUserId: 2 })).toBe(false);
  });

  it('FR-042: mechanic sees customer phone only on assigned jobs', () => {
    const mech = { id: 5, role: ROLES.MECHANIC };
    expect(canSeeCustomerPhone(mech, { assignedMechanicIds: [5] })).toBe(true);
    expect(canSeeCustomerPhone(mech, { assignedMechanicIds: [6] })).toBe(false);
    expect(canSeeCustomerPhone({ id: 4, role: ROLES.SECRETARY }, { assignedMechanicIds: [] })).toBe(true);
    expect(maskPhone('677 234 510')).toBe('••• ••• 510');
  });

  it('customers cannot create job cards', () => {
    expect(canCreateJobCard(ROLES.CUSTOMER)).toBe(false);
    expect(canCreateJobCard(ROLES.SECRETARY)).toBe(true);
  });
});
