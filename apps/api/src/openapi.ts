// Écrit docs/openapi.json. Aucune connexion à la base n'est ouverte.
import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';

process.env.DATABASE_URL ??= 'postgresql://openapi@localhost/openapi';
const { AppModule } = await import('./app.module.js');
const { configureApp, createOpenApiDocument } = await import('./app.setup.js');

const app = await NestFactory.create(AppModule, { logger: ['error'] });
configureApp(app);
const target = new URL('../../../docs/openapi.json', import.meta.url);
writeFileSync(target, `${JSON.stringify(createOpenApiDocument(app), null, 2)}\n`);
await app.close();
