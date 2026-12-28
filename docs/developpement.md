# Développement

Il faut Node.js 22.18 ou plus récent, et Docker pour PostgreSQL.

```bash
npm ci
cp .env.example .env
docker compose -f docker-compose.dev.yml up -d
npm run db:generate
npm run db:deploy
npm run dev:api    # http://localhost:4000
npm run dev:web    # http://localhost:3000, dans un second terminal
```

## Vérifications

| Commande | Rôle |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm test` | Tests unitaires |
| `npm run test:e2e` | Tests de l'API sur une vraie base PostgreSQL |
| `npm run build` | Compilation de production |

Les tests e2e **vident les tables**. Ils exigent une base dont le nom se termine par `_test` :

```bash
docker compose -f docker-compose.dev.yml exec db createdb -U subtrack subtrack_test
export TEST_DATABASE_URL=postgresql://subtrack:subtrack@localhost:5432/subtrack_test
DATABASE_URL=$TEST_DATABASE_URL npm run db:deploy
npm run test:e2e
```

## Modifier la base

1. Modifiez `apps/api/prisma/schema.prisma`.
2. Lancez `npm run db:migrate -- --name nom_du_changement`.
3. Relisez le SQL généré, puis versionnez-le avec le schéma.

Ne modifiez jamais une migration déjà publiée.

## Modifier l'API

Après un changement de route ou de DTO, lancez `npm run openapi` et versionnez `docs/openapi.json`.
