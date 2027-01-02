import { evaluateTransition } from '../lib/jobStatus.js';
import { localDateISO } from '../lib/money.js';
import { normalizeDigits, normalizePlate } from '../lib/validators.js';
import { buildSeedState, DEMO_ACCOUNTS } from './seedData.js';

const STORAGE_KEY = 'garcard_mock_db_v1';
const SESSION_KEY = 'garcard_mock_session_v1';

function apiError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Re-seed below.
  }
  const seeded = buildSeedState();
  saveState(seeded);
  return seeded;
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in restricted environments.
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function wait(ms = 90) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getSessionUser(state) {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const { userId } = JSON.parse(raw);
    const user = state.users.find((u) => u.id === userId && u.isActive);
    if (!user) return null;
    if (user.garageId) {
      const g = state.garages.find((x) => x.id === user.garageId);
      if (g && g.isSuspended) return null;
    }
    return user;
  } catch {
    return null;
  }
}

function requireUser(state) {
  const user = getSessionUser(state);
  if (!user) throw apiError(401, 'UNAUTHENTICATED', 'Sign in is required.');
  return user;
}

function hydrateJob(state, job) {
  const customer = state.customers.find((c) => c.id === job.customerId);
  const vehicle = state.vehicles.find((v) => v.id === job.vehicleId);
  const mechanics = (job.assignedMechanicIds || [])
    .map((id) => state.users.find((u) => u.id === id))
    .filter(Boolean)
    .map((u) => ({ id: u.id, fullName: u.fullName, department: u.department || null }));

  return {
    ...clone(job),
    customerName: customer?.fullName || '—',
    customerPhone: customer?.phoneNumber || '—',
    registrationNumber: vehicle?.registrationNumber || '—',
    vehicleLabel: vehicle ? `${vehicle.brand} ${vehicle.model}${vehicle.modelYear ? ` (${vehicle.modelYear})` : ''}` : '—',
    mechanics,
  };
}

export const mockAdapter = {
  mode: 'mock',
  demoAccounts: DEMO_ACCOUNTS,

  resetDemoData() {
    saveState(buildSeedState());
  },

  async login(email, password) {
    await wait(120);
    const state = loadState();
    const match = DEMO_ACCOUNTS.find(
      (a) => a.email.toLowerCase() === String(email || '').trim().toLowerCase() && a.password === String(password || ''),
    );
    if (!match) {
      throw apiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }
    if (match.garageId) {
      const g = state.garages.find((x) => x.id === match.garageId);
      if (g && g.isSuspended) {
        throw apiError(403, 'GARAGE_SUSPENDED', 'This garage subscription is suspended. Contact the Service Admin.');
      }
    }
    const { password: _pw, ...user } = match;
    const token = `mock-${user.role}-${Date.now()}`;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id, token }));
    return { accessToken: token, tokenType: 'Bearer', user };
  },

  async me() {
    await wait(40);
    const state = loadState();
    const user = requireUser(state);
    return { user: clone(user) };
  },

  async logout() {
    await wait(40);
    localStorage.removeItem(SESSION_KEY);
    return null;
  },

  async getDashboard() {
    await wait(90);
    const state = loadState();
    const user = requireUser(state);
    if (user.role === 'service_admin') {
      const garages = state.garages;
      return {
        totalGarages: garages.length,
        activeGarages: garages.filter((g) => !g.isSuspended).length,
        suspendedGarages: garages.filter((g) => g.isSuspended).length,
        garages: clone(garages),
      };
    }

    let jobs = state.jobCards.filter((j) => j.garageId === user.garageId);
    if (user.role === 'customer') {
      jobs = jobs.filter((j) => j.customerId === user.customerId);
    } else if (user.role === 'mechanic') {
      jobs = jobs.filter((j) => (j.assignedMechanicIds || []).includes(user.id));
    }

    const today = localDateISO();
    const collectedToday = state.payments
      .filter((p) => p.garageId === user.garageId && localDateISO(p.paidAt) === today)
      .reduce((sum, p) => sum + p.amountXaf, 0);

    return {
      jobCards: jobs.map((j) => hydrateJob(state, j)),
      collectedTodayXaf: user.role === 'mechanic' ? null : collectedToday,
      garage: clone(state.garages.find((g) => g.id === user.garageId) || null),
    };
  },

  async listGarages() {
    await wait(80);
    const state = loadState();
    const user = requireUser(state);
    if (user.role !== 'service_admin') {
      throw apiError(403, 'FORBIDDEN', 'Only the Service Admin can manage garages.');
    }
    return clone(state.garages);
  },

  async setGarageSuspension(garageId, suspended) {
    await wait(100);
    const state = loadState();
    const user = requireUser(state);
    if (user.role !== 'service_admin') {
      throw apiError(403, 'FORBIDDEN', 'Only the Service Admin can suspend garages.');
    }
    const g = state.garages.find((x) => x.id === Number(garageId));
    if (!g) throw apiError(404, 'NOT_FOUND', 'Garage not found.');
    g.isSuspended = Boolean(suspended);
    saveState(state);
    return clone(g);
  },

  async listCustomers(search = '') {
    await wait(70);
    const state = loadState();
    const user = requireUser(state);
    if (!['garage_admin', 'hod', 'secretary'].includes(user.role)) {
      throw apiError(403, 'FORBIDDEN', 'You do not have permission to list customers.');
    }
    const q = search.trim().toLowerCase();
    const qDigits = normalizeDigits(search);
    return state.customers
      .filter((c) => c.garageId === user.garageId)
      .filter((c) => {
        if (!q) return true;
        return (
          c.fullName.toLowerCase().includes(q) ||
          (qDigits && normalizeDigits(c.phoneNumber).includes(qDigits))
        );
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
      .map((c) => ({
        ...clone(c),
        vehicleCount: state.vehicles.filter((v) => v.customerId === c.id && v.garageId === user.garageId).length,
      }));
  },

  async createCustomer(payload) {
    await wait(100);
    const state = loadState();
    const user = requireUser(state);
    if (!['garage_admin', 'hod', 'secretary'].includes(user.role)) {
      throw apiError(403, 'FORBIDDEN', 'You do not have permission to register customers.');
    }
    const customer = {
      id: state.nextCustomerId++,
      garageId: user.garageId,
      fullName: String(payload.fullName || '').trim(),
      phoneNumber: String(payload.phoneNumber || '').trim(),
      alternativePhone: payload.alternativePhone ? String(payload.alternativePhone).trim() : null,
      email: payload.email ? String(payload.email).trim() : null,
    };
    state.customers.push(customer);
    saveState(state);
    return { ...clone(customer), vehicleCount: 0 };
  },

  async getCustomer(customerId) {
    await wait(70);
    const state = loadState();
    const user = requireUser(state);
    const c = state.customers.find((x) => x.id === Number(customerId) && x.garageId === user.garageId);
    if (!c) throw apiError(404, 'NOT_FOUND', 'Customer not found.');
    const vehicles = state.vehicles.filter((v) => v.customerId === c.id && v.garageId === user.garageId);
    return { ...clone(c), vehicles: clone(vehicles) };
  },

  async listVehicles(registrationNumber = '') {
    await wait(70);
    const state = loadState();
    const user = requireUser(state);
    if (!['garage_admin', 'hod', 'secretary'].includes(user.role)) {
      throw apiError(403, 'FORBIDDEN', 'You do not have permission to search vehicles.');
    }
    const q = normalizePlate(registrationNumber);
    return state.vehicles
      .filter((v) => v.garageId === user.garageId)
      .filter((v) => !q || normalizePlate(v.registrationNumber).includes(q))
      .map((v) => {
        const owner = state.customers.find((c) => c.id === v.customerId);
        const jobs = state.jobCards.filter((j) => j.vehicleId === v.id && j.garageId === user.garageId);
        return {
          ...clone(v),
          customerName: owner?.fullName || '—',
          visitCount: jobs.length,
        };
      });
  },

  async getVehicle(vehicleId) {
    await wait(70);
    const state = loadState();
    const user = requireUser(state);
    const v = state.vehicles.find((x) => x.id === Number(vehicleId) && x.garageId === user.garageId);
    if (!v) throw apiError(404, 'NOT_FOUND', 'Vehicle not found.');
    const owner = state.customers.find((c) => c.id === v.customerId);
    const history = state.jobCards
      .filter((j) => j.vehicleId === v.id && j.garageId === user.garageId)
      .sort((a, b) => b.id - a.id)
      .map((j) => hydrateJob(state, j));
    return { ...clone(v), customerName: owner?.fullName || '—', history };
  },

  async createVehicle(customerId, payload) {
    await wait(100);
    const state = loadState();
    const user = requireUser(state);
    if (!['garage_admin', 'hod', 'secretary'].includes(user.role)) {
      throw apiError(403, 'FORBIDDEN', 'You do not have permission to register vehicles.');
    }
    const plate = normalizePlate(payload.registrationNumber);
    const dup = state.vehicles.find(
      (v) => v.garageId === user.garageId && normalizePlate(v.registrationNumber) === plate,
    );
    if (dup) {
      throw apiError(409, 'DUPLICATE_RECORD', 'A vehicle with that registration number already exists in this garage.');
    }
    const vehicle = {
      id: state.nextVehicleId++,
      garageId: user.garageId,
      customerId: Number(customerId),
      registrationNumber: plate,
      brand: String(payload.brand || '').trim(),
      model: String(payload.model || '').trim(),
      modelYear: payload.modelYear ? Number(payload.modelYear) : null,
      chassisNumber: payload.chassisNumber ? String(payload.chassisNumber).trim() : null,
      engineNumber: payload.engineNumber ? String(payload.engineNumber).trim() : null,
    };
    state.vehicles.push(vehicle);
    saveState(state);
    return clone(vehicle);
  },

  async listMechanics() {
    await wait(40);
    const state = loadState();
    const user = requireUser(state);
    return clone(
      state.users.filter((u) => u.garageId === user.garageId && ['mechanic', 'hod'].includes(u.role)),
    );
  },

  async listJobCards(filters = {}) {
    await wait(90);
    const state = loadState();
    const user = requireUser(state);
    if (user.role === 'service_admin') {
      throw apiError(403, 'FORBIDDEN', 'Service Admins cannot view internal garage job cards.');
    }
    let rows = state.jobCards.filter((j) => j.garageId === user.garageId);
    if (user.role === 'customer') {
      rows = rows.filter((j) => j.customerId === user.customerId);
    } else if (user.role === 'mechanic') {
      rows = rows.filter((j) => (j.assignedMechanicIds || []).includes(user.id));
    }

    const hydrated = rows.map((j) => hydrateJob(state, j));
    const q = String(filters.search || '').trim().toLowerCase();
    const plateQ = normalizePlate(filters.search || '');
    return hydrated
      .filter((j) => {
        if (filters.status && filters.status !== 'all' && j.status !== filters.status) return false;
        if (filters.department && filters.department !== 'all' && j.department !== filters.department) return false;
        if (filters.mechanicId && filters.mechanicId !== 'all') {
          if (!(j.assignedMechanicIds || []).map(String).includes(String(filters.mechanicId))) return false;
        }
        if (filters.date && localDateISO(j.createdAt) !== filters.date) return false;
        if (q) {
          const hit =
            j.jobNumber.toLowerCase().includes(q) ||
            j.customerName.toLowerCase().includes(q) ||
            normalizePlate(j.registrationNumber).includes(plateQ);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.id - a.id);
  },

  async getJobCard(jobCardId) {
    await wait(80);
    const state = loadState();
    const user = requireUser(state);
    const job = state.jobCards.find((j) => j.id === Number(jobCardId) && j.garageId === user.garageId);
    if (!job) throw apiError(404, 'NOT_FOUND', 'Job card not found.');
    if (user.role === 'customer' && job.customerId !== user.customerId) {
      throw apiError(404, 'NOT_FOUND', 'Job card not found.');
    }
    return hydrateJob(state, job);
  },

  async createJobCard(payload) {
    await wait(120);
    const state = loadState();
    const user = requireUser(state);
    if (!['garage_admin', 'hod', 'secretary'].includes(user.role)) {
      throw apiError(403, 'FORBIDDEN', 'Only staff reception or the owner can open a job card.');
    }
    const id = state.nextJobId++;
    const year = new Date().getFullYear();
    const seq = String(id - 1000).padStart(4, '0');
    const accessories = Array.isArray(payload.availableAccessories)
      ? payload.availableAccessories
      : String(payload.availableAccessories || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const job = {
      id,
      garageId: user.garageId,
      jobNumber: `JC-${year}-${seq}`,
      customerId: Number(payload.customerId),
      vehicleId: Number(payload.vehicleId),
      department: payload.department,
      status: 'received',
      mileageKm: payload.mileageKm !== '' && payload.mileageKm != null ? Number(payload.mileageKm) : null,
      fuelLevelPercent: payload.fuelLevelPercent !== '' && payload.fuelLevelPercent != null ? Number(payload.fuelLevelPercent) : null,
      customerComplaint: String(payload.complaint || '').trim(),
      expectedCompletionAt: payload.expectedCompletionAt || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdByUserId: user.id,
      receivedByName: user.fullName,
      visibleDamage: payload.visibleDamage ? String(payload.visibleDamage).trim() : null,
      availableAccessories: accessories,
      assignedMechanicIds: [],
      statusHistory: [],
      estimateTotalXaf: 0,
      estimateApproved: false,
      balanceXaf: 0,
      billingStatus: null,
    };
    state.jobCards.unshift(job);
    saveState(state);
    return hydrateJob(state, job);
  },

  async transitionJobStatus(jobCardId, targetStatus, options = {}) {
    await wait(110);
    const state = loadState();
    const user = requireUser(state);
    const job = state.jobCards.find((j) => j.id === Number(jobCardId) && j.garageId === user.garageId);
    if (!job) throw apiError(404, 'NOT_FOUND', 'Job card not found.');

    const check = evaluateTransition({
      from: job.status,
      to: targetStatus,
      role: user.role,
      estimateApproved: Boolean(job.estimateApproved),
      balanceXaf: Number(job.balanceXaf) || 0,
      billingStatus: job.billingStatus || 'current',
      ownerOverride: Boolean(options.ownerOverride),
      reason: options.reason || '',
    });

    if (!check.allowed) {
      throw apiError(check.code === 'OWNER_ONLY_MOVE_BACK' ? 403 : 409, check.code, check.message);
    }

    const previous = job.status;
    job.status = targetStatus;
    job.updatedAt = new Date().toISOString();
    if (check.kind === 'move_back') {
      job.statusHistory.unshift({
        id: state.nextHistoryId++,
        previousStatus: previous,
        newStatus: targetStatus,
        changedByName: user.fullName,
        reason: String(options.reason).trim(),
        changedAt: new Date().toISOString(),
      });
    }
    saveState(state);
    return hydrateJob(state, job);
  },
};
