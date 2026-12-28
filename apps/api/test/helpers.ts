import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export const OWNER = {
  displayName: 'Propriétaire',
  email: 'test@exemple.ca',
  password: 'un-mot-de-passe-solide',
};

export async function createTestApp() {
  const app: INestApplication = await NestFactory.create(AppModule, { logger: ['error'] });
  configureApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  await prisma.user.deleteMany();
  return { app, prisma };
}

/** Client qui conserve les cookies et envoie l'en-tête exigé par l'API. */
export const client = (app: INestApplication) =>
  request.agent(app.getHttpServer()).set('x-subtrack-client', 'test');
