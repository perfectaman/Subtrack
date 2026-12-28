import { describe, expect, it } from 'vitest';
import { loadConfig } from './env.js';

const base = { DATABASE_URL: 'postgresql://localhost/subtrack' };

describe('loadConfig', () => {
  it('applique les valeurs par défaut', () => {
    expect(loadConfig(base)).toEqual({
      databaseUrl: base.DATABASE_URL,
      port: 4000,
      timezone: 'America/Moncton',
      cookieSecure: false,
      apiDocs: false,
    });
  });

  it.each([
    [{}, /DATABASE_URL/],
    [{ ...base, API_PORT: 'abc' }, /API_PORT/],
    [{ ...base, COOKIE_SECURE: 'oui' }, /COOKIE_SECURE/],
    [{ ...base, APP_TIMEZONE: 'Mars/Olympus' }, /APP_TIMEZONE/],
  ])('refuse une configuration invalide (%#)', (env, message) => {
    expect(() => loadConfig(env)).toThrow(message);
  });
});
