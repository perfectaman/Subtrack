export interface AppConfig {
  databaseUrl: string;
  port: number;
  cookieSecure: boolean;
  timezone: string;
  apiDocs: boolean;
}

export const APP_CONFIG = Symbol('APP_CONFIG');

function readBoolean(env: NodeJS.ProcessEnv, name: string, fallback: boolean): boolean {
  const raw = env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Error(`${name} doit valoir « true » ou « false » (reçu : « ${raw} »).`);
}

/** Valide la configuration au démarrage : mieux vaut refuser de démarrer que mal fonctionner. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const databaseUrl = env.DATABASE_URL?.trim();
  if (!databaseUrl) throw new Error('DATABASE_URL est obligatoire. Voir .env.example.');

  const port = Number(env.API_PORT?.trim() || 4000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('API_PORT doit être un numéro de port valide.');
  }

  const timezone = env.APP_TIMEZONE?.trim() || 'America/Moncton';
  try {
    new Intl.DateTimeFormat('fr-CA', { timeZone: timezone });
  } catch {
    throw new Error(`APP_TIMEZONE est inconnu : « ${timezone} ».`);
  }

  return {
    databaseUrl,
    port,
    timezone,
    cookieSecure: readBoolean(env, 'COOKIE_SECURE', false),
    apiDocs: readBoolean(env, 'API_DOCS', false),
  };
}
