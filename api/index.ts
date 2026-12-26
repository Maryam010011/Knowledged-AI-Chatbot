import 'reflect-metadata';
import express, { type Request, type Response } from 'express';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from '../backend/dist/app.module';
import { configureApp } from '../backend/dist/app.setup';

const server = express();
let isInitialized = false;

async function ensureApp() {
  if (!isInitialized) {
    const app = await NestFactory.create(
      AppModule,
      new ExpressAdapter(server),
    );
    configureApp(app);
    await app.init();
    isInitialized = true;
  }
}

export default async function handler(req: Request, res: Response) {
  await ensureApp();
  server(req, res);
}
