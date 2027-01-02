const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1';
const TOKEN_KEY = 'garcard_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage issues.
  }
}

function makeError(status, code, message) {
  const err = new Error(message || 'Request failed');
  err.status = status;
  err.code = code || 'ERROR';
  return err;
}

async function http(method, path, body) {
  const headers = { Accept: 'application/json' };
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const init = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, init);
  } catch {
    throw makeError(0, 'NETWORK_ERROR', 'No connection. Check your network and try again.');
  }

  if (res.status === 204) return null;

  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  if (!res.ok) {
    // Backend returns nested { error: { code, message } }
    const errObj = json?.error;
    const code = typeof errObj === 'object' ? errObj?.code : errObj || `HTTP_${res.status}`;
    const message = (typeof errObj === 'object' ? errObj?.message : json?.message) || 'Unexpected error.';
    if (res.status === 401 && path !== '/auth/login') {
      setStoredToken('');
    }
    throw makeError(res.status, code, message);
  }

  return json?.data ?? json;
}

function mapCustomer(row) {
  return {
    id: row.id,
    fullName: row.full_name ?? row.fullName,
    phoneNumber: row.phone_number ?? row.phoneNumber,
    alternativePhone: row.alternative_phone ?? row.alternativePhone ?? null,
    email: row.email ?? null,
    vehicleCount: row.vehicle_count ?? row.vehicleCount ?? 0,
  };
}

function mapVehicle(row) {
  return {
    id: row.id,
    customerId: row.customer_id ?? row.customerId,
    registrationNumber: row.registration_number ?? row.registrationNumber,
    brand: row.brand,
    model: row.model,
    modelYear: row.model_year ?? row.modelYear ?? null,
    chassisNumber: row.chassis_number ?? row.chassisNumber ?? null,
    engineNumber: row.engine_number ?? row.engineNumber ?? null,
    customerName: row.customer_name ?? row.customerName ?? '—',
  };
}

/**
 * Real adapter mapped to Express /api/v1 endpoints.
 * Endpoints marked "planned" in docs/api.md require the matching backend routes.
 */
export const realAdapter = {
  mode: 'real',
  demoAccounts: [],
  resetDemoData() {},

  async login(email, password) {
    const data = await http('POST', '/auth/login', { email, password });
    setStoredToken(data.accessToken);
    return data;
  },

  async me() {
    return http('GET', '/auth/me');
  },

  async logout() {
    try {
      await http('POST', '/auth/logout');
    } finally {
      setStoredToken('');
    }
  },

  async getDashboard() {
    return http('GET', '/dashboard');
  },

  async listGarages() {
    return http('GET', '/garages');
  },

  async setGarageSuspension(garageId, suspended) {
    return http('PATCH', `/garages/${garageId}/suspension`, { suspended });
  },

  async listCustomers(search = '') {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    const rows = await http('GET', `/customers${qs}`);
    return Array.isArray(rows) ? rows.map(mapCustomer) : [];
  },

  async createCustomer(payload) {
    const row = await http('POST', '/customers', {
      full_name: payload.fullName,
      phone_number: payload.phoneNumber,
      alternative_phone: payload.alternativePhone || null,
      email: payload.email || null,
    });
    return mapCustomer(row);
  },

  async getCustomer(customerId) {
    const [cust, vehicles] = await Promise.all([
      http('GET', `/customers/${customerId}`),
      http('GET', `/customers/${customerId}/vehicles`),
    ]);
    return { ...mapCustomer(cust), vehicles: (vehicles || []).map(mapVehicle) };
  },

  async listVehicles(registrationNumber = '') {
    const qs = registrationNumber ? `?registrationNumber=${encodeURIComponent(registrationNumber)}` : '';
    const rows = await http('GET', `/vehicles${qs}`);
    return Array.isArray(rows) ? rows.map(mapVehicle) : [];
  },

  async getVehicle(vehicleId) {
    const [veh, history] = await Promise.all([
      http('GET', `/vehicles/${vehicleId}`),
      http('GET', `/vehicles/${vehicleId}/service-history`),
    ]);
    return { ...mapVehicle(veh), history: history || [] };
  },

  async createVehicle(customerId, payload) {
    const row = await http('POST', `/customers/${customerId}/vehicles`, {
      registration_number: payload.registrationNumber,
      brand: payload.brand,
      model: payload.model,
      model_year: payload.modelYear ? Number(payload.modelYear) : null,
      chassis_number: payload.chassisNumber || null,
      engine_number: payload.engineNumber || null,
    });
    return mapVehicle(row);
  },

  async listMechanics() {
    return http('GET', '/users?role=mechanic');
  },

  async listJobCards(filters = {}) {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return http('GET', `/job-cards${suffix}`);
  },

  async getJobCard(jobCardId) {
    return http('GET', `/job-cards/${jobCardId}`);
  },

  async createJobCard(payload) {
    return http('POST', '/job-cards', payload);
  },

  async transitionJobStatus(jobCardId, targetStatus, options = {}) {
    if (options.reason) {
      return http('POST', `/job-cards/${jobCardId}/move-back`, {
        target_status: targetStatus,
        reason: options.reason,
      });
    }
    return http('PATCH', `/job-cards/${jobCardId}/status`, { status: targetStatus });
  },
};
