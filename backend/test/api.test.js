const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { start, stop, call, reset, db, runMigrations } = require('./helpers');

const skip = process.env.TEST_DATABASE_URL ? false : 'set TEST_DATABASE_URL to run the endpoint tests';

const cust = (o = {}) => ({
  first_name: 'Jean', last_name: 'Mbarga', phone: '+237670000001',
  email: 'jean@example.com', address: 'Bastos, Yaounde', ...o,
});
const veh = (customer_id, o = {}) => ({
  customer_id, make: 'Toyota', model: 'Corolla', year: 2015, plate_number: 'LT 123 AB', color: 'White', ...o,
});

describe('customers and vehicles API', { skip }, () => {
  let server;
  let base;

  before(async () => {
    await runMigrations({ log() {} });
    ({ server, base } = await start());
  });
  after(async () => {
    await stop(server);
    await db.pool.end();
  });
  beforeEach(reset);

  const api = (method, path, opts) => call(base, method, path, opts);
  const mkCustomer = async (o) => (await api('POST', '/customers', { body: cust(o) })).body;
  const mkVehicle = async (customerId, o) => (await api('POST', '/vehicles', { body: veh(customerId, o) })).body;
  let n = 0;
  const mkUser = async (role) => {
    n += 1;
    const r = await db.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ('T', $1, 'x', $2) RETURNING id`,
      [`user${n}@example.com`, role]
    );
    return r.rows[0].id;
  };
  const mkJob = async (vehicleId, customerId, status = 'in_progress', workDone = null) => {
    const staff = await mkUser('receptionist');
    await db.query(
      `INSERT INTO job_cards (vehicle_id, customer_id, created_by, complaint, work_done, status)
       VALUES ($1, $2, $3, 'Noise from engine', $4, $5)`,
      [vehicleId, customerId, staff, workDone, status]
    );
  };

  describe('customers', () => {
    it('requires a token', async () => {
      assert.equal((await api('GET', '/customers', { noAuth: true })).status, 401);
    });

    it('keeps mechanics out of the customer list', async () => {
      assert.equal((await api('GET', '/customers', { role: 'garage' })).status, 403);
    });

    it('creates a customer with a UUID id and normalised fields', async () => {
      const r = await api('POST', '/customers', {
        body: cust({ phone: '+237 670 000 001', email: 'JEAN@Example.com' }),
        role: 'receptionist',
      });
      assert.equal(r.status, 201);
      assert.match(r.body.id, /^[0-9a-f-]{36}$/);
      assert.equal(r.body.phone, '+237670000001');
      assert.equal(r.body.email, 'jean@example.com');
      assert.ok(r.body.registered_at);
    });

    it('rejects missing fields', async () => {
      const r = await api('POST', '/customers', { body: {} });
      assert.equal(r.status, 400);
      assert.equal(r.body.details.length, 5);
    });

    it('rejects a bad phone and email', async () => {
      const r = await api('POST', '/customers', { body: cust({ phone: '12', email: 'nope' }) });
      assert.equal(r.status, 400);
      assert.deepEqual(r.body.details.map((d) => d.field).sort(), ['email', 'phone']);
    });

    it('rejects a duplicate email', async () => {
      await mkCustomer();
      const r = await api('POST', '/customers', { body: cust({ email: 'JEAN@example.com' }) });
      assert.equal(r.status, 409);
    });

    it('paginates the list', async () => {
      for (const i of [1, 2, 3]) await mkCustomer({ email: `c${i}@example.com`, last_name: `Name${i}` });
      const r = await api('GET', '/customers?limit=2&page=2');
      assert.equal(r.status, 200);
      assert.equal(r.body.data.length, 1);
      assert.equal(r.body.total, 3);
      assert.equal(r.body.totalPages, 2);
    });

    it('finds customers by name, phone, email or search', async () => {
      await mkCustomer();
      await mkCustomer({ first_name: 'Awa', last_name: 'Ndi', phone: '+237699999999', email: 'awa@example.com' });
      const names = async (q) => (await api('GET', `/customers?${q}`)).body.data.map((c) => c.first_name);
      assert.deepEqual(await names('name=ndi'), ['Awa']);
      assert.deepEqual(await names('phone=670000001'), ['Jean']);
      assert.deepEqual(await names('email=awa@'), ['Awa']);
      assert.deepEqual(await names('search=mbarga'), ['Jean']);
      assert.deepEqual(await names('search=zzz'), []);
    });

    it('gets one customer by id and 404s otherwise', async () => {
      const c = await mkCustomer();
      assert.equal((await api('GET', `/customers/${c.id}`)).body.email, 'jean@example.com');
      assert.equal((await api('GET', '/customers/3f2b8c1e-8d3a-4c7e-9a5b-1f2e3d4c5b6a')).status, 404);
      assert.equal((await api('GET', '/customers/abc')).status, 404);
    });

    it('updates a customer partially', async () => {
      const c = await mkCustomer();
      const r = await api('PATCH', `/customers/${c.id}`, { body: { phone: '+237 655 000 002' } });
      assert.equal(r.status, 200);
      assert.equal(r.body.phone, '+237655000002');
      assert.equal(r.body.first_name, 'Jean');
    });

    it('rejects invalid or empty updates', async () => {
      const c = await mkCustomer();
      assert.equal((await api('PATCH', `/customers/${c.id}`, { body: { email: 'bad' } })).status, 400);
      assert.equal((await api('PATCH', `/customers/${c.id}`, { body: {} })).status, 400);
    });

    it('lets only an admin delete a customer', async () => {
      const c = await mkCustomer();
      assert.equal((await api('DELETE', `/customers/${c.id}`, { role: 'receptionist' })).status, 403);
      assert.equal((await api('DELETE', `/customers/${c.id}`)).status, 200);
      assert.equal((await api('GET', `/customers/${c.id}`)).status, 404);
    });

    it('blocks deleting a customer with a job in progress', async () => {
      const c = await mkCustomer();
      const v = await mkVehicle(c.id);
      await mkJob(v.id, c.id, 'in_progress');
      const r = await api('DELETE', `/customers/${c.id}`);
      assert.equal(r.status, 409);
      assert.match(r.body.error, /in progress/);
    });

    it('blocks deleting a customer who still has vehicles or history', async () => {
      const c = await mkCustomer();
      const v = await mkVehicle(c.id);
      assert.equal((await api('DELETE', `/customers/${c.id}`)).status, 409);
      await mkJob(v.id, c.id, 'completed');
      await api('DELETE', `/vehicles/${v.id}`); // refused too: job history exists
      assert.equal((await api('DELETE', `/customers/${c.id}`)).status, 409);
    });
  });

  describe('vehicles', () => {
    it('registers a vehicle for a customer and normalises the plate', async () => {
      const c = await mkCustomer();
      const r = await api('POST', '/vehicles', {
        body: veh(c.id, { plate_number: 'lt  123 ab' }), role: 'receptionist',
      });
      assert.equal(r.status, 201);
      assert.equal(r.body.plate_number, 'LT 123 AB');
      assert.equal(r.body.owner_name, 'Jean Mbarga');
      assert.equal(r.body.customer_id, c.id);
    });

    it('needs a valid, existing customer', async () => {
      assert.equal((await api('POST', '/vehicles', { body: veh(undefined) })).status, 400);
      assert.equal((await api('POST', '/vehicles', { body: veh('3f2b8c1e-8d3a-4c7e-9a5b-1f2e3d4c5b6a') })).status, 400);
    });

    it('validates the vehicle fields', async () => {
      const c = await mkCustomer();
      assert.equal((await api('POST', '/vehicles', { body: veh(c.id, { year: 1800 }) })).status, 400);
      const r = await api('POST', '/vehicles', { body: veh(c.id, { color: '' }) });
      assert.equal(r.status, 400);
      assert.equal(r.body.details[0].field, 'color');
    });

    it('rejects a duplicate plate', async () => {
      const c = await mkCustomer();
      await mkVehicle(c.id);
      const r = await api('POST', '/vehicles', { body: veh(c.id, { plate_number: 'lt 123 ab' }) });
      assert.equal(r.status, 409);
    });

    it('lists all vehicles with pagination', async () => {
      const c = await mkCustomer();
      for (const p of ['AA 111 AA', 'BB 222 BB', 'CC 333 CC']) await mkVehicle(c.id, { plate_number: p });
      const r = await api('GET', '/vehicles?limit=2');
      assert.equal(r.body.data.length, 2);
      assert.equal(r.body.total, 3);
    });

    it('lists the vehicles of one customer', async () => {
      const a = await mkCustomer();
      const b = await mkCustomer({ email: 'b@example.com' });
      await mkVehicle(a.id, { plate_number: 'AA 111 AA' });
      await mkVehicle(b.id, { plate_number: 'BB 222 BB' });
      const r = await api('GET', `/customers/${a.id}/vehicles`);
      assert.equal(r.status, 200);
      assert.deepEqual(r.body.data.map((x) => x.plate_number), ['AA 111 AA']);
      assert.equal((await api('GET', '/customers/3f2b8c1e-8d3a-4c7e-9a5b-1f2e3d4c5b6a/vehicles')).status, 404);
    });

    it('searches by plate number', async () => {
      const c = await mkCustomer();
      await mkVehicle(c.id, { plate_number: 'LT 123 AB' });
      await mkVehicle(c.id, { plate_number: 'CE 999 ZZ' });
      assert.equal((await api('GET', '/vehicles?plate=123')).body.data.length, 1);
      assert.equal((await api('GET', '/vehicles?plate=ce%20999')).body.data.length, 1);
      assert.equal((await api('GET', '/vehicles?plate=nothing')).body.data.length, 0);
    });

    it('gets one vehicle and 404s otherwise', async () => {
      const c = await mkCustomer();
      const v = await mkVehicle(c.id);
      assert.equal((await api('GET', `/vehicles/${v.id}`)).body.model, 'Corolla');
      assert.equal((await api('GET', '/vehicles/99999')).status, 404);
      assert.equal((await api('GET', '/vehicles/abc')).status, 404);
    });

    it('updates a vehicle and can move it to another customer', async () => {
      const a = await mkCustomer();
      const b = await mkCustomer({ email: 'b@example.com' });
      const v = await mkVehicle(a.id);
      const r = await api('PATCH', `/vehicles/${v.id}`, { body: { color: 'Black', customer_id: b.id } });
      assert.equal(r.status, 200);
      assert.equal(r.body.color, 'Black');
      assert.equal(r.body.customer_id, b.id);
      assert.equal((await api('PATCH', `/vehicles/${v.id}`, { body: { customer_id: '3f2b8c1e-8d3a-4c7e-9a5b-1f2e3d4c5b6a' } })).status, 400);
    });

    it('lets only an admin delete, and not when there are jobs', async () => {
      const c = await mkCustomer();
      const v = await mkVehicle(c.id);
      assert.equal((await api('DELETE', `/vehicles/${v.id}`, { role: 'receptionist' })).status, 403);
      await mkJob(v.id, c.id, 'completed');
      assert.equal((await api('DELETE', `/vehicles/${v.id}`)).status, 409);
      const free = await mkVehicle(c.id, { plate_number: 'ZZ 000 ZZ' });
      assert.equal((await api('DELETE', `/vehicles/${free.id}`)).status, 200);
    });

    it('returns the service history, newest first', async () => {
      const c = await mkCustomer();
      const v = await mkVehicle(c.id);
      const empty = await api('GET', `/vehicles/${v.id}/history`);
      assert.equal(empty.status, 200);
      assert.deepEqual(empty.body.jobs, []);
      await mkJob(v.id, c.id, 'completed', 'Changed oil');
      await mkJob(v.id, c.id, 'completed', 'Replaced brake pads');
      const r = await api('GET', `/vehicles/${v.id}/history`);
      assert.equal(r.body.total_jobs, 2);
      assert.equal(r.body.jobs[0].work_done, 'Replaced brake pads');
      assert.ok(r.body.jobs[0].created_at);
    });

    it('lets a customer see only their own vehicles', async () => {
      const userId = await mkUser('customer');
      const mine = await mkCustomer();
      await db.query('UPDATE customers SET user_id = $1 WHERE id = $2', [userId, mine.id]);
      const other = await mkCustomer({ email: 'other@example.com' });
      const myCar = await mkVehicle(mine.id, { plate_number: 'AA 111 AA' });
      const theirCar = await mkVehicle(other.id, { plate_number: 'BB 222 BB' });

      const opts = { role: 'customer', userId };
      const list = await api('GET', '/vehicles', opts);
      assert.deepEqual(list.body.data.map((x) => x.plate_number), ['AA 111 AA']);
      assert.equal((await api('GET', `/vehicles/${myCar.id}`, opts)).status, 200);
      assert.equal((await api('GET', `/vehicles/${theirCar.id}`, opts)).status, 404);
      assert.equal((await api('GET', `/vehicles/${theirCar.id}/history`, opts)).status, 404);
      assert.equal((await api('POST', '/vehicles', { ...opts, body: veh(mine.id) })).status, 403);
    });
  });
});
