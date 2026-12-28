import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { configureApp, createOpenApiDocument } from './app.setup.js';
import { APP_CONFIG, type AppConfig } from './config/env.js';

const app = await NestFactory.create(AppModule);
configureApp(app);
const config = app.get<AppConfig>(APP_CONFIG);
if (config.apiDocs) SwaggerModule.setup('api/docs', app, createOpenApiDocument(app));
await app.listen(config.port);
