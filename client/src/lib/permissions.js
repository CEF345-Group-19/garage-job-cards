/**
 * Role-based permission checks matching GARCARD SRS Section 2.2 & FR-041/FR-042.
 *
 * Roles:
 * - service_admin: multi-garage SaaS admin (cannot view internal garage jobs)
 * - garage_admin: garage owner (full access within own garage)
 * - hod: head of department (secretary permissions + diagnosis & parts)
 * - secretary: reception, customers, vehicles, job creation, billing, handover
 *              (cannot edit diagnosis or change parts used)
 * - mechanic: assigned jobs only; never sees estimate/bill totals or other users' prices;
 *             sees customer phone only on assigned jobs
 * - customer: own jobs, estimates (approve/reject), invoices, receipts, repair notes
 */

export const ROLES = Object.freeze({
  SERVICE_ADMIN: 'service_admin',
  GARAGE_ADMIN: 'garage_admin',
  HOD: 'hod',
  SECRETARY: 'secretary',
  MECHANIC: 'mechanic',
  CUSTOMER: 'customer',
});

export const DEPARTMENTS = Object.freeze([
  { id: 'electrical', key: 'dept.electrical' },
  { id: 'mechanical', key: 'dept.mechanical' },
  { id: 'painting_panel', key: 'dept.painting_panel' },
]);

export function isStaffRole(role) {
  return [ROLES.GARAGE_ADMIN, ROLES.HOD, ROLES.SECRETARY, ROLES.MECHANIC].includes(role);
}

export function canAccessGarageJobs(role) {
  return role !== ROLES.SERVICE_ADMIN;
}

export function canManageGarages(role) {
  return role === ROLES.SERVICE_ADMIN;
}

export function canManageUsers(role) {
  return role === ROLES.GARAGE_ADMIN;
}

export function canResetPasswords(role) {
  return role === ROLES.GARAGE_ADMIN;
}

export function canManageSettings(role) {
  return role === ROLES.GARAGE_ADMIN;
}

export function canViewReports(role) {
  return role === ROLES.GARAGE_ADMIN;
}

export function canRegisterCustomerOrVehicle(role) {
  return [ROLES.GARAGE_ADMIN, ROLES.HOD, ROLES.SECRETARY].includes(role);
}

export function canCreateJobCard(role) {
  return [ROLES.GARAGE_ADMIN, ROLES.HOD, ROLES.SECRETARY].includes(role);
}

export function canAssignMechanics(role) {
  return [ROLES.GARAGE_ADMIN, ROLES.HOD, ROLES.SECRETARY].includes(role);
}

export function canEditDiagnosis(role) {
  return [ROLES.GARAGE_ADMIN, ROLES.HOD, ROLES.MECHANIC].includes(role);
}

export function canEditPartsUsed(role) {
  return [ROLES.GARAGE_ADMIN, ROLES.HOD, ROLES.MECHANIC].includes(role);
}

export function canSeeAllPrices(role) {
  return [ROLES.GARAGE_ADMIN, ROLES.HOD, ROLES.SECRETARY, ROLES.CUSTOMER].includes(role);
}

/** FR-041: Mechanics never see estimate or bill totals. */
export function canSeeTotals(role) {
  return role !== ROLES.MECHANIC && role !== ROLES.SERVICE_ADMIN;
}

/** FR-041: Mechanics see only the prices they typed. */
export function canSeeLinePrice(user, line) {
  if (!user) return false;
  if (user.role === ROLES.SERVICE_ADMIN) return false;
  if (user.role !== ROLES.MECHANIC) return true;
  if (!line) return false;
  return String(line.enteredByUserId) === String(user.id);
}

/** FR-042: Mechanics see a customer's phone number only on assigned job cards. */
export function canSeeCustomerPhone(user, job) {
  if (!user || !job) return false;
  if (user.role === ROLES.SERVICE_ADMIN) return false;
  if (user.role !== ROLES.MECHANIC) return true;
  const assignedIds = Array.isArray(job.assignedMechanicIds)
    ? job.assignedMechanicIds.map(String)
    : [];
  return assignedIds.includes(String(user.id));
}

export function isAssignedToJob(user, job) {
  if (!user || !job) return false;
  const assignedIds = Array.isArray(job.assignedMechanicIds)
    ? job.assignedMechanicIds.map(String)
    : [];
  return assignedIds.includes(String(user.id));
}

export function canMoveJobBack(role) {
  return role === ROLES.GARAGE_ADMIN;
}

export function canOverrideCollect(role) {
  return role === ROLES.GARAGE_ADMIN;
}

export function canCollectPayment(role) {
  return [ROLES.GARAGE_ADMIN, ROLES.HOD, ROLES.SECRETARY].includes(role);
}

export function canApproveEstimate(role) {
  return role === ROLES.CUSTOMER;
}

export function canReleaseVehicle(role) {
  return [ROLES.GARAGE_ADMIN, ROLES.HOD, ROLES.SECRETARY].includes(role);
}

export function maskPhone(phone) {
  if (!phone) return '—';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length < 4) return '•••';
  return '••• ••• ' + digits.slice(-3);
}

export function getNavItemsForRole(role) {
  if (role === ROLES.SERVICE_ADMIN) {
    return [
      { to: '/', key: 'nav.dashboard', icon: 'dashboard' },
      { to: '/garages', key: 'nav.garages', icon: 'building' },
    ];
  }
  if (role === ROLES.CUSTOMER) {
    return [
      { to: '/', key: 'nav.dashboard', icon: 'dashboard' },
      { to: '/job-cards', key: 'nav.myJobs', icon: 'ticket' },
      { to: '/invoices', key: 'nav.invoices', icon: 'receipt' },
    ];
  }
  if (role === ROLES.MECHANIC) {
    return [
      { to: '/', key: 'nav.dashboard', icon: 'dashboard' },
      { to: '/job-cards', key: 'nav.myJobs', icon: 'ticket' },
    ];
  }
  const items = [
    { to: '/', key: 'nav.dashboard', icon: 'dashboard' },
    { to: '/job-cards', key: 'nav.jobCards', icon: 'ticket' },
    { to: '/customers', key: 'nav.customers', icon: 'users' },
    { to: '/vehicles', key: 'nav.vehicles', icon: 'car' },
  ];
  if (role === ROLES.GARAGE_ADMIN) {
    items.push({ to: '/reports', key: 'nav.reports', icon: 'chart' });
    items.push({ to: '/admin', key: 'nav.admin', icon: 'settings' });
  }
  return items;
}
