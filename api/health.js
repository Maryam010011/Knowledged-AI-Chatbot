const fs = require('fs');
const path = require('path');

module.exports = async function handler(req, res) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');

  const root = path.resolve(__dirname, '..');
  const distExists = fs.existsSync(path.join(root, 'backend/dist/app.module.js'));
  const nmExists = fs.existsSync(path.join(root, 'backend/node_modules/@nestjs/core'));

  let loadError = null;
  try {
    require('../backend/node_modules/reflect-metadata');
    const { NestFactory } = require('../backend/node_modules/@nestjs/core');
    const { ExpressAdapter } = require('../backend/node_modules/@nestjs/platform-express');
    const express = require('../backend/node_modules/express');
    const { AppModule } = require('../backend/dist/app.module');
    const { configureApp } = require('../backend/dist/app.setup');
    const instance = express();
    const app = await NestFactory.create(AppModule, new ExpressAdapter(instance), {
      abortOnError: false,
    });
    configureApp(app);
    await app.init();
  } catch (err) {
    loadError = err && err.stack ? err.stack : String(err);
  }

  res.end(
    JSON.stringify({
      ok: !loadError,
      distExists,
      nmExists,
      hasDbUrl: Boolean(process.env.DATABASE_URL),
      loadError,
    }),
  );
};
