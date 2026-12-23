const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  validateCustomer, validateVehicle, isUuid, isPhone, isEmail, normalizePlate, parsePaging,
} = require('../src/utils/validators');

const goodCustomer = {
  first_name: ' Jean ', last_name: 'Mbarga', phone: '+237 670 000 001',
  email: 'Jean@Example.COM', address: 'Bastos, Yaounde',
};
const goodVehicle = { make: 'Toyota', model: 'Corolla', year: 2015, plate_number: 'lt  123 ab', color: 'White' };

const fieldsOf = (fn) => {
  try { fn(); } catch (e) { return e.details.map((d) => d.field).sort(); }
  return null;
};

describe('customer validation', () => {
  it('trims and normalises valid input', () => {
    const d = validateCustomer(goodCustomer);
    assert.equal(d.first_name, 'Jean');
    assert.equal(d.phone, '+237670000001');
    assert.equal(d.email, 'jean@example.com');
  });
  it('requires every field', () => {
    assert.deepEqual(fieldsOf(() => validateCustomer({})), ['address', 'email', 'first_name', 'last_name', 'phone']);
  });
  it('rejects blank strings as missing', () => {
    assert.deepEqual(fieldsOf(() => validateCustomer({ ...goodCustomer, address: '   ' })), ['address']);
  });
  it('rejects bad phone and email', () => {
    assert.deepEqual(fieldsOf(() => validateCustomer({ ...goodCustomer, phone: 'abc', email: 'nope' })), ['email', 'phone']);
  });
  it('partial mode skips absent fields but still checks present ones', () => {
    assert.deepEqual(validateCustomer({ phone: '670000001' }, { partial: true }), { phone: '670000001' });
    assert.deepEqual(fieldsOf(() => validateCustomer({ email: 'bad' }, { partial: true })), ['email']);
    assert.deepEqual(fieldsOf(() => validateCustomer({ address: '' }, { partial: true })), ['address']);
  });
  it('rejects non-text values', () => {
    assert.deepEqual(fieldsOf(() => validateCustomer({ ...goodCustomer, last_name: 42 })), ['last_name']);
  });
});

describe('vehicle validation', () => {
  it('normalises the plate and keeps optional fields null-safe', () => {
    const d = validateVehicle(goodVehicle);
    assert.equal(d.plate_number, 'LT 123 AB');
    assert.equal(d.chassis_number, undefined);
  });
  it('requires make, model, year, plate_number and color', () => {
    assert.deepEqual(fieldsOf(() => validateVehicle({})), ['color', 'make', 'model', 'plate_number', 'year']);
  });
  it('checks the year range', () => {
    assert.deepEqual(fieldsOf(() => validateVehicle({ ...goodVehicle, year: 1800 })), ['year']);
    assert.deepEqual(fieldsOf(() => validateVehicle({ ...goodVehicle, year: 'abc' })), ['year']);
    assert.equal(validateVehicle({ ...goodVehicle, year: '2020' }).year, 2020);
  });
  it('rejects a plate with odd characters', () => {
    assert.deepEqual(fieldsOf(() => validateVehicle({ ...goodVehicle, plate_number: '!!' })), ['plate_number']);
  });
  it('accepts optional chassis and engine numbers', () => {
    const d = validateVehicle({ ...goodVehicle, chassis_number: 'JT123', engine_number: '' });
    assert.equal(d.chassis_number, 'JT123');
    assert.equal(d.engine_number, null);
  });
});

describe('helpers', () => {
  it('isUuid', () => {
    assert.ok(isUuid('3f2b8c1e-8d3a-4c7e-9a5b-1f2e3d4c5b6a'));
    assert.ok(!isUuid('123'));
    assert.ok(!isUuid(undefined));
  });
  it('isPhone / isEmail', () => {
    assert.ok(isPhone('+237 6 70 00 00 01'));
    assert.ok(!isPhone('12'));
    assert.ok(isEmail('a@b.co'));
    assert.ok(!isEmail('a@b'));
  });
  it('normalizePlate', () => assert.equal(normalizePlate('  lt 12   ab '), 'LT 12 AB'));
  it('parsePaging defaults and caps', () => {
    assert.deepEqual(parsePaging({}), { page: 1, limit: 20, offset: 0 });
    assert.deepEqual(parsePaging({ page: '3', limit: '10' }), { page: 3, limit: 10, offset: 20 });
    assert.equal(parsePaging({ limit: '9999' }).limit, 100);
    assert.equal(parsePaging({ page: '-4' }).page, 1);
  });
});
