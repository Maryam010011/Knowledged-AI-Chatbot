const fs = require('fs');
const path = require('path');

module.exports = async function handler(req, res) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');

  const root = path.resolve(__dirname, '..');
  const distExists = fs.existsSync(path.join(root, 'backend/dist/app.module.js'));
  const nmExists = fs.existsSync(path.join(root, 'backend/node_modules/@nestjs/core'));

  let dbOk = false;
  let dbError = null;
  try {
    const { Client } = require('../backend/node_modules/pg');
    const client = new Client({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 5000,
    });
    await client.connect();
    await client.query('SELECT 1');
    await client.end();
    dbOk = true;
  } catch (err) {
    dbError = err && err.message ? err.message : String(err);
  }

  res.end(
    JSON.stringify({
      ok: true,
      distExists,
      nmExists,
      hasDbUrl: Boolean(process.env.DATABASE_URL),
      dbOk,
      dbError,
    }),
  );
};
