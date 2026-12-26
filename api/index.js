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
  await ensureApp();
  server(req, res);
};
