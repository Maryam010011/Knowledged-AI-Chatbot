require('../backend/node_modules/reflect-metadata');
const express = require('../backend/node_modules/express');
const { NestFactory } = require('../backend/node_modules/@nestjs/core');
const {
  ExpressAdapter,
} = require('../backend/node_modules/@nestjs/platform-express');
const { AppModule } = require('../backend/dist/app.module');
const { configureApp } = require('../backend/dist/app.setup');

const server = express();
let initPromise = null;

function ensureApp() {
  if (!initPromise) {
    initPromise = (async () => {
      const app = await NestFactory.create(
        AppModule,
        new ExpressAdapter(server),
      );
      configureApp(app);
      await app.init();
    })();
  }
  return initPromise;
}

module.exports = async function handler(req, res) {
  try {
    await ensureApp();
    return server(req, res);
  } catch (err) {
    console.error('Vercel NestJS handler error:', err);
    initPromise = null;
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: err && err.message ? err.message : 'Backend initialization failed',
      }),
    );
  }
};
