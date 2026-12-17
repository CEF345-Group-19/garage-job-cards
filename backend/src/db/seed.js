// Creates a default admin user for development. Usage: npm run seed
const bcrypt = require('bcryptjs');
const { pool } = require('./index');

async function seed() {
  const hash = await bcrypt.hash('admin123', 10);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Admin', 'admin@garage.local', $1, 'admin')
     ON CONFLICT (email) DO NOTHING`,
    [hash]
  );
  console.log('seeded admin@garage.local / admin123 (dev only, change later)');
  await pool.end();
}

seed().catch((e) => { console.error(e.message); process.exit(1); });
