export function normalizePlate(plate) {
  return String(plate || '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeDigits(phone) {
  return String(phone || '').replace(/\D+/g, '');
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function isValidPhone(phone) {
  const digits = normalizeDigits(phone);
  return digits.length >= 9 && digits.length <= 15;
}

export function validateLoginForm({ email, password }) {
  const errors = {};
  if (!isValidEmail(email)) errors.email = 'val.emailInvalid';
  if (!String(password || '').trim()) errors.password = 'val.passwordRequired';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateCustomerForm({ fullName, phoneNumber, email }) {
  const errors = {};
  if (!String(fullName || '').trim()) errors.fullName = 'val.nameRequired';
  if (!isValidPhone(phoneNumber)) errors.phoneNumber = 'val.phoneInvalid';
  if (String(email || '').trim() && !isValidEmail(email)) errors.email = 'val.emailInvalid';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateVehicleForm({ registrationNumber, brand, model, modelYear }) {
  const errors = {};
  if (normalizePlate(registrationNumber).length < 4) errors.registrationNumber = 'val.plateRequired';
  if (!String(brand || '').trim()) errors.brand = 'val.brandRequired';
  if (!String(model || '').trim()) errors.model = 'val.modelRequired';
  if (modelYear !== '' && modelYear !== null && modelYear !== undefined) {
    const yr = Number(modelYear);
    if (!Number.isInteger(yr) || yr < 1886 || yr > 2200) errors.modelYear = 'val.yearInvalid';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateJobCardForm({ customerId, vehicleId, complaint, department, mileageKm, fuelLevelPercent }) {
  const errors = {};
  if (!customerId) errors.customerId = 'val.customerRequired';
  if (!vehicleId) errors.vehicleId = 'val.vehicleRequired';
  if (!String(complaint || '').trim()) errors.complaint = 'val.complaintRequired';
  if (!department) errors.department = 'val.departmentRequired';
  if (mileageKm !== '' && mileageKm !== null && mileageKm !== undefined) {
    const km = Number(mileageKm);
    if (!Number.isInteger(km) || km < 0) errors.mileageKm = 'val.wholeNonNeg';
  }
  if (fuelLevelPercent !== '' && fuelLevelPercent !== null && fuelLevelPercent !== undefined) {
    const f = Number(fuelLevelPercent);
    if (!Number.isInteger(f) || f < 0 || f > 100) errors.fuelLevelPercent = 'val.fuelRange';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
