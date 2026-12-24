(function (root) {
  var STATUS_ORDER = ['received', 'diagnosed', 'in_repair', 'completed', 'collected'];

  /**
   * Formats a whole-number XAF amount with space thousands separators, e.g. "23 500 XAF".
   * NFR: Amounts are whole XAF integers with no decimals.
   */
  function formatXAF(amount) {
    var value = Number(amount);
    if (!Number.isFinite(value)) return '0 XAF';
    var rounded = Math.round(value);
    var sign = rounded < 0 ? '-' : '';
    var digits = String(Math.abs(rounded));
    var grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return sign + grouped + ' XAF';
  }

  /**
   * Returns YYYY-MM-DD in local time (safe for Africa/Douala UTC+1).
   */
  function todayISO(dateInput) {
    var d = dateInput ? new Date(dateInput) : new Date();
    if (Number.isNaN(d.getTime())) return '';
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function formatShortDate(iso) {
    if (!iso) return '-';
    var parts = String(iso).slice(0, 10).split('-');
    if (parts.length !== 3) return String(iso);
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var monthIdx = Number(parts[1]) - 1;
    var monthName = months[monthIdx] || parts[1];
    return Number(parts[2]) + ' ' + monthName + ' ' + parts[0];
  }

  function statusIndex(status) {
    return STATUS_ORDER.indexOf(status);
  }

  /**
   * Returns the next allowed status with no skipping, or null if already collected or unknown.
   */
  function nextStatus(currentStatus) {
    var idx = statusIndex(currentStatus);
    if (idx === -1 || idx >= STATUS_ORDER.length - 1) return null;
    return STATUS_ORDER[idx + 1];
  }

  function isValidTransition(fromStatus, toStatus) {
    return nextStatus(fromStatus) === toStatus;
  }

  function statusLabel(status, strings) {
    var map = (strings && strings.statuses) || {
      received: 'Received',
      diagnosed: 'Diagnosed',
      in_repair: 'In repair',
      completed: 'Completed',
      collected: 'Collected',
    };
    return map[status] || String(status || '');
  }

  function isLowStock(part) {
    if (!part) return false;
    return Number(part.quantity) <= Number(part.minQuantity);
  }

  function calculatePartsTotal(partsUsed) {
    if (!Array.isArray(partsUsed)) return 0;
    return partsUsed.reduce(function (sum, item) {
      var qty = Number(item.quantity) || 0;
      var unitPrice = Number(item.unitPrice) || 0;
      return sum + Math.round(qty * unitPrice);
    }, 0);
  }

  function calculateJobTotal(job) {
    if (!job) return 0;
    var labour = Math.max(0, Math.round(Number(job.labourCharge) || 0));
    var parts = calculatePartsTotal(job.parts);
    return labour + parts;
  }

  function getUnbilledParts(partsUsed) {
    if (!Array.isArray(partsUsed)) return [];
    return partsUsed.filter(function (item) {
      return !item.billed;
    });
  }

  /**
   * Business rule: a job card cannot be closed (completed or collected)
   * while it still has unbilled parts.
   */
  function canCloseJob(job) {
    if (!job) {
      return { ok: false, unbilled: [], reason: 'Job card not found.' };
    }
    var unbilled = getUnbilledParts(job.parts);
    if (unbilled.length > 0) {
      var names = unbilled.map(function (p) {
        return p.name + ' (x' + p.quantity + ')';
      });
      return {
        ok: false,
        unbilled: unbilled,
        reason: 'Bill these parts before closing: ' + names.join(', ') + '.',
      };
    }
    return { ok: true, unbilled: [], reason: '' };
  }

  function isOpenStatus(status) {
    return status !== 'collected';
  }

  function normalizeRegistration(plate) {
    return String(plate || '')
      .toUpperCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizePhone(phone) {
    return String(phone || '').replace(/\D+/g, '');
  }

  function isValidPhone(phone) {
    var digits = normalizePhone(phone);
    return digits.length >= 9 && digits.length <= 15;
  }

  function isNonNegativeInt(raw) {
    if (raw === '' || raw === null || raw === undefined) return false;
    var num = Number(raw);
    return Number.isInteger(num) && num >= 0;
  }

  function isPositiveInt(raw) {
    if (raw === '' || raw === null || raw === undefined) return false;
    var num = Number(raw);
    return Number.isInteger(num) && num > 0;
  }

  function validateLogin(input) {
    var errors = {};
    var phone = normalizePhone(input && input.phone);
    var password = String((input && input.password) || '');
    if (!phone || phone.length < 9) {
      errors.phone = 'Enter a valid phone number (at least 9 digits).';
    }
    if (!password.trim()) {
      errors.password = 'Enter your password.';
    }
    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  function validateJobCard(input) {
    var errors = {};
    var data = input || {};
    if (!String(data.customerName || '').trim()) {
      errors.customerName = 'Enter the customer name.';
    }
    if (!isValidPhone(data.customerPhone)) {
      errors.customerPhone = 'Enter a valid phone number (at least 9 digits).';
    }
    if (normalizeRegistration(data.vehicleReg).length < 4) {
      errors.vehicleReg = 'Enter the vehicle registration number.';
    }
    if (!String(data.problem || '').trim()) {
      errors.problem = 'Describe the problem reported by the customer.';
    }
    if (!data.mechanicId) {
      errors.mechanicId = 'Assign a mechanic to this job card.';
    }
    if (data.labourCharge !== '' && data.labourCharge !== undefined && !isNonNegativeInt(data.labourCharge)) {
      errors.labourCharge = 'Labour charge must be a whole number, 0 or more.';
    }
    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  function validateAddPart(input, stockQuantity) {
    var errors = {};
    var data = input || {};
    if (!data.partId) {
      errors.partId = 'Please choose a part.';
    }
    if (!isPositiveInt(data.quantity)) {
      errors.quantity = 'Enter a whole number above 0.';
    } else if (typeof stockQuantity === 'number' && Number(data.quantity) > stockQuantity) {
      errors.quantity = 'Only ' + stockQuantity + ' in stock';
    }
    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  function validatePartForm(input) {
    var errors = {};
    var data = input || {};
    if (!String(data.name || '').trim()) {
      errors.name = 'Enter the part name.';
    }
    if (!String(data.unit || '').trim()) {
      errors.unit = 'Enter the unit (e.g. piece, set, litre).';
    }
    if (!isNonNegativeInt(data.unitPrice)) {
      errors.unitPrice = 'Unit price must be a whole number, 0 or more.';
    }
    if (!isNonNegativeInt(data.quantity)) {
      errors.quantity = 'Opening stock must be a whole number, 0 or more.';
    }
    if (!isNonNegativeInt(data.minQuantity)) {
      errors.minQuantity = 'Alert level must be a whole number, 0 or more.';
    }
    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  function validateRestock(quantity) {
    if (!isPositiveInt(quantity)) {
      return { valid: false, message: 'Enter a whole number above 0.' };
    }
    return { valid: true, message: '' };
  }

  function validateLabour(amount) {
    if (!isNonNegativeInt(amount)) {
      return { valid: false, message: 'Labour charge must be a whole number, 0 or more.' };
    }
    return { valid: true, message: '' };
  }

  function escapeHtml(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var api = {
    STATUS_ORDER: STATUS_ORDER,
    formatXAF: formatXAF,
    todayISO: todayISO,
    formatShortDate: formatShortDate,
    statusIndex: statusIndex,
    nextStatus: nextStatus,
    isValidTransition: isValidTransition,
    statusLabel: statusLabel,
    isLowStock: isLowStock,
    calculatePartsTotal: calculatePartsTotal,
    calculateJobTotal: calculateJobTotal,
    getUnbilledParts: getUnbilledParts,
    canCloseJob: canCloseJob,
    isOpenStatus: isOpenStatus,
    normalizeRegistration: normalizeRegistration,
    normalizePhone: normalizePhone,
    isValidPhone: isValidPhone,
    isNonNegativeInt: isNonNegativeInt,
    isPositiveInt: isPositiveInt,
    validateLogin: validateLogin,
    validateJobCard: validateJobCard,
    validateAddPart: validateAddPart,
    validatePartForm: validatePartForm,
    validateRestock: validateRestock,
    validateLabour: validateLabour,
    escapeHtml: escapeHtml,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.WrenchCard = root.WrenchCard || {};
    root.WrenchCard.utils = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
