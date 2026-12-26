let server = null;
let initPromise = null;

function ensureApp() {
  if (!initPromise) {
    initPromise = (async () => {
      require('../backend/node_modules/reflect-metadata');
      const express = require('../backend/node_modules/express');
      const { NestFactory } = require('../backend/node_modules/@nestjs/core');
      const {
        ExpressAdapter,
      } = require('../backend/node_modules/@nestjs/platform-express');
      const { AppModule } = require('../backend/dist/app.module');
      const { configureApp } = require('../backend/dist/app.setup');

      const instance = express();
      const app = await NestFactory.create(
        AppModule,
        new ExpressAdapter(instance),
        { abortOnError: false },
      );
      configureApp(app);
      await app.init();
      server = instance;
      return instance;
    })();
  }
  return initPromise;
}

module.exports = async function handler(req, res) {
  try {
    const instance = await ensureApp();
    await new Promise((resolve) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      instance(req, res);
    });
  } catch (err) {
    console.error('Vercel NestJS handler error:', err);
    initPromise = null;
    server = null;
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error:
            err && err.message ? err.message : 'Backend initialization failed',
        }),
      );
    }
  }
};
