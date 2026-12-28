import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { defineConfig } from 'prisma/config';

// En développement, les variables vivent dans le .env à la racine du dépôt.
// Dans Docker, elles sont déjà injectées par Compose.
if (!process.env.DATABASE_URL && existsSync('../../.env')) loadEnvFile('../../.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
