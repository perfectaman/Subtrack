import { BadRequestException, ValidationPipe, type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import type { ValidationError } from 'class-validator';
import helmet from 'helmet';

const firstMessages = (errors: ValidationError[]): string[] =>
  errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}).slice(0, 1),
    ...firstMessages(error.children ?? []),
  ]);

/** Configuration commune au serveur, aux tests et à la génération OpenAPI. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new BadRequestException(firstMessages(errors)),
    }),
  );
  app.enableShutdownHooks();
}

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const options = new DocumentBuilder()
    .setTitle('SubTrack API')
    .setDescription(
      "API REST de SubTrack. L'authentification repose sur le cookie `subtrack_session` ; " +
        "toute requête qui modifie des données doit porter l'en-tête `x-subtrack-client`.",
    )
    .setVersion(process.env.npm_package_version ?? 'dev')
    .addCookieAuth('subtrack_session')
    .build();
  return SwaggerModule.createDocument(app, options);
}
