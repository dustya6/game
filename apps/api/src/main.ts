import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { mkdirSync } from 'fs';
import { join } from 'path';
import express from 'express';
import { AppModule } from './app.module';

const UPLOADS_DIR = join(__dirname, '..', '..', 'uploads');

async function bootstrap() {
  mkdirSync(UPLOADS_DIR, { recursive: true });
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors({ origin: true });
  app.use('/uploads', express.static(UPLOADS_DIR));
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`API gamers-hub démarrée sur le port ${port}`);
}

void bootstrap();
