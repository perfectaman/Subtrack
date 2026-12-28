import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, OWNER } from './helpers.js';

const { email, password } = OWNER;

describe('Authentification', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => ({ app, prisma } = await createTestApp()));
  afterAll(() => app.close());

  it("répond à la sonde d'état", async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200, { status: 'ok' });
  });

  it('signale une instance neuve', async () => {
    const { body } = await client(app).get('/api/auth/status').expect(200);
    expect(body).toEqual({ setupRequired: true, user: null });
  });

  it("refuse une requête de modification sans l'en-tête anti-CSRF", async () => {
    await request(app.getHttpServer()).post('/api/auth/setup').send(OWNER).expect(403);
  });

  it('refuse un mot de passe trop court', async () => {
    const { body } = await client(app)
      .post('/api/auth/setup')
      .send({ ...OWNER, password: 'court' })
      .expect(400);
    expect(body.message).toEqual(['Le mot de passe doit contenir au moins 12 caractères.']);
  });

  it('ne crée qu’un seul compte, même en cas de demandes simultanées', async () => {
    const results = await Promise.all([
      client(app).post('/api/auth/setup').send(OWNER),
      client(app).post('/api/auth/setup').send({ ...OWNER, email: 'autre@exemple.ca' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    await prisma.user.updateMany({ data: { email } });
  });

  it('ne stocke ni le mot de passe ni le jeton en clair', async () => {
    const agent = client(app);
    const login = await agent.post('/api/auth/login').send({ email, password }).expect(200);
    const cookie = String(login.headers['set-cookie']);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    const token = /subtrack_session=([^;]+)/.exec(cookie)?.[1] ?? '';
    expect(token.length).toBeGreaterThan(40);
    const user = await prisma.user.findFirstOrThrow({ include: { sessions: true } });
    expect(user.passwordHash).toMatch(/^scrypt\$/);
    expect(JSON.stringify(user)).not.toContain(token);
    expect(JSON.stringify(login.body)).not.toContain('passwordHash');
  });

  it('donne la même réponse pour un courriel inconnu et un mauvais mot de passe', async () => {
    const unknown = await client(app)
      .post('/api/auth/login')
      .send({ email: 'inconnu@exemple.ca', password });
    const wrong = await client(app).post('/api/auth/login').send({ email, password: 'incorrect' });
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('refuse une session expirée', async () => {
    const agent = client(app);
    await agent.post('/api/auth/login').send({ email, password }).expect(200);
    await prisma.session.updateMany({ data: { expiresAt: new Date(0) } });
    const { body } = await agent.get('/api/auth/status');
    expect(body.user).toBeNull();
  });

  it('ferme les autres sessions quand le mot de passe change', async () => {
    const [phone, laptop] = [client(app), client(app)];
    await phone.post('/api/auth/login').send({ email, password }).expect(200);
    await laptop.post('/api/auth/login').send({ email, password }).expect(200);
    const newPassword = 'un-autre-mot-de-passe';
    await laptop
      .post('/api/auth/password')
      .send({ currentPassword: password, newPassword })
      .expect(204);
    expect((await phone.get('/api/auth/status')).body.user).toBeNull();
    expect((await laptop.get('/api/auth/status')).body.user).toMatchObject({ email });
    await laptop.post('/api/auth/logout').expect(204);
    expect((await laptop.get('/api/auth/status')).body.user).toBeNull();
  });

  it('bloque les essais répétés', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const { status } = await client(app).post('/api/auth/login').send({ email, password: 'x' });
      statuses.push(status);
    }
    expect(statuses).toContain(429);
  });
});
