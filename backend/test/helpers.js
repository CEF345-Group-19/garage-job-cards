// Endpoint tests run against a REAL Postgres database that is wiped between tests.
// They only run when TEST_DATABASE_URL is set, so they can never touch your dev data.
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { jwtSecret } = require('../src/config/env');
const app = require('../src/app');
const db = require('../src/db');
const { runMigrations } = require('../src/db/migrate');

async function start() {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  return { server, base: `http://localhost:${server.address().port}/api` };
}

async function stop(server) {
  if (server.closeAllConnections) server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}

async function call(base, method, path, { body, role = 'admin', userId = 1, noAuth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (!noAuth) headers.Authorization = `Bearer ${jwt.sign({ id: userId, role }, jwtSecret)}`;
  const res = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  return { status: res.status, body: json };
}

async function reset() {
  await db.query('TRUNCATE job_card_items, job_cards, vehicles, customers, users RESTART IDENTITY CASCADE');
}

module.exports = { start, stop, call, reset, db, runMigrations };
