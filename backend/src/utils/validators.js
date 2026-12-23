const httpError = require('./httpError');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLATE_RE = /^[A-Z0-9][A-Z0-9 -]{2,14}$/;

const isUuid = (v) => typeof v === 'string' && UUID_RE.test(v);
const cleanPhone = (v) => String(v).replace(/[\s().-]/g, '');
const isPhone = (v) => /^\+?[0-9]{8,15}$/.test(cleanPhone(v));
const isEmail = (v) => EMAIL_RE.test(v);
const normalizePlate = (v) => String(v).trim().toUpperCase().replace(/\s+/g, ' ');
const maxYear = () => new Date().getFullYear() + 1;

const customerSpecs = [
  { key: 'first_name', max: 100 },
  { key: 'last_name', max: 100 },
  {
    key: 'phone', max: 30, test: isPhone, norm: cleanPhone,
    message: 'phone must be a valid number, e.g. +237670000001',
  },
  {
    key: 'email', max: 254, test: isEmail, norm: (v) => v.toLowerCase(),
    message: 'email must be a valid email address',
  },
  { key: 'address', max: 255 },
];

const vehicleSpecs = [
  { key: 'make', max: 50 },
  { key: 'model', max: 50 },
  { key: 'year', int: true, min: 1950, maxFn: maxYear },
  {
    key: 'plate_number', max: 15, norm: normalizePlate,
    test: (v) => PLATE_RE.test(normalizePlate(v)),
    message: 'plate_number must be 3-15 letters, numbers, spaces or dashes',
  },
  { key: 'color', max: 30 },
  { key: 'chassis_number', max: 30, optional: true },
  { key: 'engine_number', max: 30, optional: true },
];

// partial = true is for PATCH: fields that are absent are skipped, but a field
// that is present must still be valid.
function run(body, specs, partial) {
  const data = {};
  const details = [];
  const src = body && typeof body === 'object' ? body : {};

  for (const s of specs) {
    const v = src[s.key];
    const blank =
      v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

    if (blank) {
      if (s.optional) {
        if (v !== undefined) data[s.key] = null;
      } else if (!(partial && v === undefined)) {
        details.push({ field: s.key, message: `${s.key} is required` });
      }
      continue;
    }

    if (s.int) {
      const n = typeof v === 'number' ? v : Number(v);
      const hi = s.maxFn ? s.maxFn() : s.max;
      if (!Number.isInteger(n) || n < s.min || n > hi) {
        details.push({
          field: s.key,
          message: `${s.key} must be a whole number between ${s.min} and ${hi}`,
        });
      } else {
        data[s.key] = n;
      }
      continue;
    }

    if (typeof v !== 'string') {
      details.push({ field: s.key, message: `${s.key} must be text` });
      continue;
    }
    const t = v.trim();
    if (s.max && t.length > s.max) {
      details.push({ field: s.key, message: `${s.key} must be at most ${s.max} characters` });
      continue;
    }
    if (s.test && !s.test(t)) {
      details.push({ field: s.key, message: s.message });
      continue;
    }
    data[s.key] = s.norm ? s.norm(t) : t;
  }

  if (details.length) throw httpError(400, 'Validation failed', details);
  return data;
}

const validateCustomer = (body, { partial = false } = {}) => run(body, customerSpecs, partial);
const validateVehicle = (body, { partial = false } = {}) => run(body, vehicleSpecs, partial);

function parsePaging(query) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
  return { page, limit, offset: (page - 1) * limit };
}

const paged = (rows, total, { page, limit }) => ({
  data: rows,
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

// Escape % and _ so user input is matched literally inside LIKE patterns.
const escapeLike = (s) => String(s).replace(/[\\%_]/g, '\\$&');
const qs = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

module.exports = {
  isUuid, isPhone, isEmail, cleanPhone, normalizePlate,
  validateCustomer, validateVehicle, parsePaging, paged, escapeLike, qs,
};
