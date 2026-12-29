import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, addMonths, startOfMonth, todayIn } from '../src/common/dates.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, OWNER } from './helpers.js';

const today = todayIn('America/Moncton');

const input = (overrides: Record<string, unknown> = {}) => ({
  name: 'Service de test',
  category: 'VIDEO',
  price: '10.00',
  currency: 'CAD',
  intervalUnit: 'MONTH',
  intervalCount: 1,
  status: 'ACTIVE',
  usage: 'UNSPECIFIED',
  nextPaymentDate: today,
  ...overrides,
});

describe('Abonnements', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: ReturnType<typeof client>;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    owner = client(app);
    await owner.post('/api/auth/setup').send(OWNER).expect(201);
  });
  beforeEach(() => prisma.subscription.deleteMany());
  afterAll(() => app.close());

  const create = async (overrides?: Record<string, unknown>) =>
    (await owner.post('/api/subscriptions').send(input(overrides)).expect(201)).body;

  it.each(['/api/subscriptions', '/api/incomes', '/api/expenses', '/api/dashboard', '/api/export'])('exige une session pour %s', async (path) => {
    await client(app).get(path).expect(401);
  });

  it('crée, modifie, archive, restaure et supprime', async () => {
    const { id } = await create({ price: '16,99', url: 'exemple.ca', notes: '  ' });
    const { body: created } = await owner.get(`/api/subscriptions/${id}`).expect(200);
    expect(created).toMatchObject({ price: '16.99', url: 'https://exemple.ca', notes: null, payments: [], isDue: true });

    await owner.put(`/api/subscriptions/${id}`).send(input({ name: 'Renommé' })).expect(200);
    await owner.post(`/api/subscriptions/${id}/archive`).expect(204);
    expect((await owner.get('/api/subscriptions')).body).toEqual([]);
    expect((await owner.get('/api/subscriptions?archived=true')).body).toMatchObject([{ name: 'Renommé' }]);

    await owner.post(`/api/subscriptions/${id}/restore`).expect(204);
    await owner.delete(`/api/subscriptions/${id}`).expect(204);
    await owner.get(`/api/subscriptions/${id}`).expect(404);
  });

  it.each([
    [{ name: ' ' }, /nom du fournisseur/],
    [{ price: '-5' }, /Prix/],
    [{ price: '1.999' }, /Prix/],
    [{ currency: 'XXX' }, /Devise/],
    [{ intervalCount: 0 }, /au moins 1/],
    [{ nextPaymentDate: '2027-02-30' }, /n'existe pas/],
    [{ nextPaymentDate: null }, /prochain prélèvement/],
    [{ url: 'javascript:alert(1)' }, /adresse du site/],
    [{ paymentLabel: '4111 1111 1111 1111' }, /numéro de carte/],
    [{ userId: 'autre' }, /userId/],
  ])('refuse %o', async (overrides, message) => {
    const { body } = await owner.post('/api/subscriptions').send(input(overrides)).expect(400);
    expect([body.message].flat().join(' ')).toMatch(message);
  });

  it("n'accepte une annulation qu'avec la confirmation du fournisseur", async () => {
    const { id } = await create();
    const url = `/api/subscriptions/${id}`;
    await owner.put(url).send(input({ status: 'CANCELLED' })).expect(400);
    await owner
      .put(url)
      .send(input({ status: 'CANCELLED', cancellationConfirmedOn: addDays(today, 1) }))
      .expect(400);
    const { body } = await owner
      .put(url)
      .send(input({ status: 'CANCELLED', cancellationConfirmedOn: today, endDate: addDays(today, 10) }))
      .expect(200);
    expect(body).toMatchObject({ status: 'CANCELLED', nextPaymentDate: null, isDue: false });
  });

  it("confirme une échéance une seule fois et conserve le jour d'origine", async () => {
    const { id } = await create({ nextPaymentDate: '2026-01-31', status: 'UPCOMING' });
    const confirm = (dueDate: string) =>
      owner.post(`/api/subscriptions/${id}/confirm-due`).send({ dueDate, amount: '11.50', settledOn: dueDate });

    const results = await Promise.all([confirm('2026-01-31'), confirm('2026-01-31')]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
    await confirm('2026-02-28').expect(204);

    const { body } = await owner.get(`/api/subscriptions/${id}`);
    expect(body).toMatchObject({ status: 'ACTIVE', nextPaymentDate: '2026-03-31' });
    expect(body.payments).toMatchObject([
      { paidOn: '2026-02-28', amount: '11.50' },
      { paidOn: '2026-01-31', amount: '11.50' },
    ]);
  });

  it("annule tout si le paiement de l'échéance est refusé", async () => {
    const { id } = await create();
    await owner.post(`/api/subscriptions/${id}/payments`).send({ amount: '10', paidOn: today }).expect(204);
    await owner
      .post(`/api/subscriptions/${id}/confirm-due`)
      .send({ dueDate: today, amount: '10', settledOn: today })
      .expect(409);
    expect((await owner.get(`/api/subscriptions/${id}`)).body.nextPaymentDate).toBe(today);
  });

  it('passe une échéance sans créer de paiement', async () => {
    const { id } = await create();
    await owner.post(`/api/subscriptions/${id}/skip-due`).send({ dueDate: today }).expect(204);
    const { body } = await owner.get(`/api/subscriptions/${id}`);
    expect(body).toMatchObject({ nextPaymentDate: addMonths(today, 1), payments: [] });
  });

  it('refuse un paiement futur et permet de retirer un paiement', async () => {
    const { id } = await create();
    const url = `/api/subscriptions/${id}/payments`;
    await owner.post(url).send({ amount: '10', paidOn: addDays(today, 1) }).expect(400);
    await owner.post(url).send({ amount: '10', paidOn: today }).expect(204);
    const { payments } = (await owner.get(`/api/subscriptions/${id}`)).body;
    await owner.delete(`${url}/${payments[0].id}`).expect(204);
    await owner.delete(`${url}/${payments[0].id}`).expect(404);
  });

  it('calcule le dashboard sans mélanger devises, réel et prévisions', async () => {
    const nextMonth = addMonths(startOfMonth(today), 1);
    const paid = await create({ usage: 'UNUSED' });
    await create({ name: 'Annuel', price: '120', intervalUnit: 'YEAR', category: 'SOFTWARE', nextPaymentDate: nextMonth });
    await create({ name: 'Américain', price: '20', currency: 'USD', nextPaymentDate: nextMonth });
    await create({ name: 'Suspendu', price: '500', status: 'PAUSED' });
    await create({ name: 'Futur', price: '7', status: 'UPCOMING', nextPaymentDate: nextMonth });
    const archived = await create({ name: 'Archivé', price: '900' });
    await owner.post(`/api/subscriptions/${archived.id}/archive`).expect(204);

    const before = (await owner.get('/api/dashboard').expect(200)).body;
    const cad = (amount: string) => ({ currency: 'CAD', amount });
    const usd = (amount: string) => ({ currency: 'USD', amount });
    expect(before).toMatchObject({
      today,
      isEmpty: false,
      subscriptions: {
        activeCount: 3,
        upcomingCount: 1,
        unusedCount: 1,
        monthlyCost: [cad('20.00'), usd('20.00')],
        annualCost: [cad('240.00'), usd('240.00')],
        unusedMonthlyCost: [cad('10.00')],
      },
      month: { spent: [cad('0.00')], spendingExpected: [cad('10.00')] },
      toConfirm: [{ kind: 'subscription', name: 'Service de test', date: today, amount: '10.00' }],
    });
    expect(before.forecast).toHaveLength(12);
    expect(before.forecast[0]).toEqual({ month: nextMonth.slice(0, 7), total: [cad('137.00'), usd('20.00')] });
    expect(before.forecast[1].total[0]).toEqual(cad('17.00'));

    await owner
      .post(`/api/subscriptions/${paid.id}/confirm-due`)
      .send({ dueDate: today, amount: '12.34', settledOn: today })
      .expect(204);
    const after = (await owner.get('/api/dashboard')).body;
    expect(after).toMatchObject({
      month: { spent: [cad('12.34')], spendingExpected: [cad('0.00')], balance: [cad('-12.34')] },
      toConfirm: [],
    });
    expect(after.next30Days.every(({ date }: { date: string }) => date > today)).toBe(true);
  });

  it('exporte les données sans secret', async () => {
    const { id } = await create();
    await owner.post(`/api/subscriptions/${id}/payments`).send({ amount: '10', paidOn: today }).expect(204);
    const response = await owner.get('/api/export').expect(200);
    expect(response.headers['content-disposition']).toContain('attachment');
    expect(response.body.subscriptions[0].payments).toHaveLength(1);
    expect(response.text).not.toMatch(/passwordHash|tokenHash/);
  });
});
