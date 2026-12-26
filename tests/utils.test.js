const {
  STATUS_ORDER,
  formatXAF,
  nextStatus,
  isValidTransition,
  isLowStock,
  calculatePartsTotal,
  calculateJobTotal,
  getUnbilledParts,
  canCloseJob,
  normalizeRegistration,
  validateLogin,
  validateJobCard,
  validateAddPart,
  validatePartForm,
  validateRestock,
  validateLabour,
} = require('../public/js/utils');

describe('formatXAF', () => {
  test.each([
    [0, '0 XAF'],
    [950, '950 XAF'],
    [1000, '1 000 XAF'],
    [23500, '23 500 XAF'],
    [1250000, '1 250 000 XAF'],
    [23500.4, '23 500 XAF'],
    [-500, '-500 XAF'],
  ])('NFR-03: formats %p as %p', (input, expected) => {
    expect(formatXAF(input)).toBe(expected);
  });

  test('NFR-03: returns 0 XAF for invalid numbers', () => {
    expect(formatXAF(NaN)).toBe('0 XAF');
    expect(formatXAF('abc')).toBe('0 XAF');
  });
});

describe('status workflow', () => {
  test('FR-05: follows the exact ordered lifecycle', () => {
    expect(STATUS_ORDER).toEqual([
      'received',
      'diagnosed',
      'in_repair',
      'completed',
      'collected',
    ]);
  });

  test.each([
    ['received', 'diagnosed'],
    ['diagnosed', 'in_repair'],
    ['in_repair', 'completed'],
    ['completed', 'collected'],
    ['collected', null],
    ['unknown', null],
  ])('FR-05: nextStatus(%p) returns %p', (current, expected) => {
    expect(nextStatus(current)).toBe(expected);
  });

  test('FR-05: prevents skipping or reversing statuses', () => {
    expect(isValidTransition('received', 'diagnosed')).toBe(true);
    expect(isValidTransition('received', 'in_repair')).toBe(false);
    expect(isValidTransition('received', 'collected')).toBe(false);
    expect(isValidTransition('completed', 'in_repair')).toBe(false);
  });
});

describe('billing and unbilled parts rule', () => {
  test('FR-08: calculates parts total and grand total as whole XAF', () => {
    const job = {
      labourCharge: 10000,
      parts: [
        { quantity: 1, unitPrice: 18500, billed: true },
        { quantity: 2, unitPrice: 3500, billed: true },
      ],
    };
    expect(calculatePartsTotal(job.parts)).toBe(25500);
    expect(calculateJobTotal(job)).toBe(35500);
  });

  test('FR-07: blocks closing when any part is unbilled and names it', () => {
    const job = {
      parts: [
        { name: 'Oil Filter', quantity: 1, unitPrice: 4500, billed: true },
        { name: 'Brake Pads (Front)', quantity: 1, unitPrice: 18500, billed: false },
      ],
    };
    expect(getUnbilledParts(job.parts)).toHaveLength(1);
    const result = canCloseJob(job);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain('Brake Pads (Front)');
  });

  test('FR-07: allows closing when all parts are billed or no parts were used', () => {
    expect(canCloseJob({ parts: [] }).ok).toBe(true);
    expect(
      canCloseJob({
        parts: [{ name: 'Oil Filter', quantity: 1, unitPrice: 4500, billed: true }],
      }).ok
    ).toBe(true);
  });
});

describe('stock and validation boundaries', () => {
  test('FR-10: isLowStock flags quantity at or below minQuantity', () => {
    expect(isLowStock({ quantity: 5, minQuantity: 4 })).toBe(false);
    expect(isLowStock({ quantity: 4, minQuantity: 4 })).toBe(true);
    expect(isLowStock({ quantity: 0, minQuantity: 4 })).toBe(true);
  });

  test('FR-06: validateAddPart refuses quantities above stock with "Only N in stock"', () => {
    expect(validateAddPart({ partId: 1, quantity: 3 }, 3).valid).toBe(true);
    const over = validateAddPart({ partId: 1, quantity: 4 }, 3);
    expect(over.valid).toBe(false);
    expect(over.errors.quantity).toBe('Only 3 in stock');
  });

  test.each([0, -1, 2.5, 'abc'])('FR-06: validateAddPart rejects invalid quantity %p', (qty) => {
    const res = validateAddPart({ partId: 1, quantity: qty }, 5);
    expect(res.valid).toBe(false);
  });

  test('FR-01: validateLogin checks phone digits and password', () => {
    expect(validateLogin({ phone: '670 000 001', password: 'secret' }).valid).toBe(true);
    expect(validateLogin({ phone: '123', password: '' }).valid).toBe(false);
  });

  test('FR-03: validateJobCard accepts valid Buea job card and normalizes plate', () => {
    expect(normalizeRegistration('  sw   219  bc ')).toBe('SW 219 BC');
    const valid = validateJobCard({
      customerName: 'Mami Grace',
      customerPhone: '677 234 510',
      vehicleReg: 'SW 219 BC',
      problem: 'Squeaking brakes',
      mechanicId: 2,
      labourCharge: 0,
    });
    expect(valid.valid).toBe(true);
    const invalid = validateJobCard({
      customerName: '',
      customerPhone: '67',
      vehicleReg: 'A',
      problem: '',
      mechanicId: '',
      labourCharge: -100,
    });
    expect(invalid.valid).toBe(false);
    expect(Object.keys(invalid.errors).length).toBeGreaterThanOrEqual(5);
  });

  test('FR-09: validatePartForm, validateRestock, validateLabour enforce whole numbers', () => {
    expect(
      validatePartForm({
        name: 'Oil Filter',
        unit: 'piece',
        unitPrice: 4500,
        quantity: 0,
        minQuantity: 5,
      }).valid
    ).toBe(true);
    expect(
      validatePartForm({
        name: 'Oil Filter',
        unit: 'piece',
        unitPrice: 4500.5,
        quantity: -1,
        minQuantity: 2,
      }).valid
    ).toBe(false);
    expect(validateRestock(1).valid).toBe(true);
    expect(validateRestock(0).valid).toBe(false);
    expect(validateLabour(0).valid).toBe(true);
    expect(validateLabour(-50).valid).toBe(false);
  });
});
