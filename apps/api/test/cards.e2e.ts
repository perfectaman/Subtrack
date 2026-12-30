import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, addMonths, startOfMonth, todayIn } from '../src/common/dates.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, OWNER } from './helpers.js';

const today = todayIn('America/Moncton');
const next = `${addMonths(startOfMonth(today), 1).slice(0, 7)}-15`;
const card = (overrides: Record<string, unknown> = {}) => ({
  bank: 'Banque', name: 'Visa', limit: '2000', annualRate: '19,99 %', minimumPayment: '25', paymentMode: 'MINIMUM',
  nextDueDate: next, balance: '500', asOf: today, ...overrides,
});
const purchase = (cardId: string | null, overrides: Record<string, unknown> = {}) => ({
  name: 'Pneus', category: 'CAR', nature: 'VARIABLE', amount: '300', currency: 'CAD', spentOn: today, paymentMethod: 'CREDIT_CARD', cardId, ...overrides,
});

describe('Cartes de crédit', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: ReturnType<typeof client>;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    owner = client(app);
    await owner.post('/api/auth/setup').send(OWNER).expect(201);
  });
  beforeEach(async () => {
    await prisma.creditCard.deleteMany();
    await prisma.expense.deleteMany();
    await prisma.recurringExpense.deleteMany();
    await prisma.subscription.deleteMany();
    await prisma.accountBalance.deleteMany();
  });
  afterAll(() => app.close());

  const get = async (path: string) => (await owner.get(`/api${path}`).expect(200)).body;
  const post = async (path: string, body: object = {}, status = 204) =>
    (await owner.post(`/api${path}`).send(body).expect(status)).body;
  const put = (path: string, body: object, status = 204) => owner.put(`/api${path}`).send(body).expect(status);
  const create = (overrides: Record<string, unknown> = {}) => post('/cards', card(overrides), 201);
  const account = async () => (await get('/budget/forecast')).balance.estimated;

  it('exige une session', async () => {
    await client(app).get('/api/cards').expect(401);
  });

  it.each([
    card({ name: 'Visa 4500 1234 5678 9010' }),
    card({ bank: '' }),
    card({ limit: '0' }),
    card({ annualRate: '120' }),
    card({ paymentMode: 'FIXED' }),
    card({ statementDay: 32 }),
    card({ asOf: addDays(today, 1) }),
  ])('refuse une carte invalide %#', async (body) => {
    await post('/cards', body, 400);
  });

  it('calcule l’utilisation, carte par carte et au total', async () => {
    await create();
    await create({ name: 'Mastercard', limit: '1000', balance: '950' });
    const { cards, totals } = await get('/cards');
    expect(cards).toMatchObject([
      { name: 'Mastercard', available: '50.00', utilization: 95, level: 'NEAR_LIMIT' },
      { name: 'Visa', available: '1500.00', utilization: 25, level: 'LOW', annualRate: '19.99', monthlyInterest: '8.33', nextPayment: '25.00' },
    ]);
    expect(totals).toEqual({ limit: '3000.00', balance: '1450.00', available: '1550.00', utilization: 48.3, level: 'MODERATE', minimumPayments: '50.00' });
  });

  it('ne compte un achat qu’une fois entre la carte et le compte', async () => {
    await put('/budget/balance', { amount: '1000', asOf: today });
    const { id } = await create();
    await post('/expenses', purchase(id));
    await post('/expenses', purchase(null, { amount: '40' }));
    // L'achat lié va sur la carte ; l'autre sort du compte, comme avant.
    expect(await account()).toBe('960.00');
    expect((await get('/cards')).cards[0].balance).toBe('800.00');
    expect((await get('/expenses')).spent).toEqual([{ currency: 'CAD', amount: '340.00' }]);

    await post(`/cards/${id}/payments`, { amount: '200', paidOn: today });
    expect(await account()).toBe('760.00');
    const details = await get(`/cards/${id}`);
    expect(details).toMatchObject({ balance: '600.00', payments: [{ amount: '200.00' }], charges: [{ name: 'Pneus', amount: '300.00' }] });
    expect((await get('/expenses')).spent).toEqual([{ currency: 'CAD', amount: '340.00' }]);

    await owner.delete(`/api/cards/${id}/payments/${details.payments[0].id}`).expect(204);
    expect(await account()).toBe('960.00');
  });

  it('repart du nouveau solde relevé', async () => {
    const { id } = await create();
    await post('/expenses', purchase(id));
    await put(`/cards/${id}/balance`, { balance: '810,55', asOf: today });
    expect((await get('/cards')).cards[0].balance).toBe('810.55');
    await post('/expenses', purchase(id, { amount: '10', spentOn: addDays(today, -1) }));
    expect((await get('/cards')).cards[0].balance).toBe('810.55');
  });

  it('porte à la carte les échéances confirmées', async () => {
    const { id } = await create();
    const linked = { currency: 'CAD', intervalUnit: 'MONTH', intervalCount: 1, status: 'ACTIVE', paymentMethod: 'CREDIT_CARD', cardId: id };
    await post('/expenses/recurring', { ...linked, name: 'Gym', category: 'LEISURE', nature: 'FIXED', amount: '40', nextDate: today });
    const { id: video } = await post('/subscriptions', { ...linked, name: 'Vidéo', category: 'VIDEO', price: '15', usage: 'USED', nextPaymentDate: today }, 201);
    const [{ id: gym }] = (await get('/expenses')).recurring;
    await post(`/expenses/recurring/${gym}/confirm-due`, { dueDate: today, amount: '40', settledOn: today });
    await post(`/subscriptions/${video}/confirm-due`, { dueDate: today, amount: '15', settledOn: today });
    expect((await get('/cards')).cards[0].balance).toBe('555.00');
    expect((await get('/expenses')).expenses.map(({ cardId }: { cardId: string }) => cardId)).toEqual([id, id]);
  });

  it('refuse une carte inconnue ou une autre devise', async () => {
    const { id } = await create();
    await post('/expenses', purchase('0190a5c0-0000-7000-8000-000000000000'), 400);
    await post('/expenses', purchase(id, { currency: 'USD' }), 400);
    // Sans carte de crédit comme moyen de paiement, le lien est ignoré.
    await post('/expenses', purchase(id, { paymentMethod: 'DEBIT_CARD' }));
    expect((await get('/expenses')).expenses[0].cardId).toBeNull();
  });

  it('suit l’échéance jusqu’au paiement', async () => {
    const overdue = addDays(today, -40);
    const { id } = await create({ nextDueDate: overdue });
    const dashboard = await get('/dashboard');
    expect(dashboard).toMatchObject({ isEmpty: false, toConfirm: [{ kind: 'card', id, name: 'Banque Visa', amount: '25.00', date: overdue }] });
    expect((await get('/budget/forecast')).unconfirmedCount).toBe(1);
    const settle = { dueDate: overdue, amount: '100', settledOn: today };
    await post(`/cards/${id}/confirm-due`, settle);
    await post(`/cards/${id}/confirm-due`, settle, 409);
    const current = await get(`/cards/${id}`);
    expect(current).toMatchObject({ balance: '400.00', isDue: false });
    expect(current.nextDueDate > today).toBe(true);
    expect((await get('/dashboard')).toConfirm).toEqual([]);
  });

  it('prévoit les paiements dans le solde et la capacité d’épargne', async () => {
    await put('/budget/balance', { amount: '1000', asOf: today });
    await create({ paymentMode: 'FULL' });
    const { months, savingsCapacity } = await get('/budget/forecast');
    expect(months[1]).toMatchObject({ spending: '0.00', cardPayments: '500.00', endBalance: '500.00' });
    expect(months[2]).toMatchObject({ cardPayments: '0.00', endBalance: '500.00' });
    expect(savingsCapacity).toBe('-41.67');
  });

  it('ferme une carte soldée seulement', async () => {
    const { id } = await create();
    await post(`/cards/${id}/close`, {}, 400);
    await post(`/cards/${id}/payments`, { amount: '500', paidOn: today });
    const gym = { currency: 'CAD', intervalUnit: 'MONTH', intervalCount: 1, name: 'Gym', category: 'LEISURE', nature: 'FIXED', amount: '40', nextDate: next, paymentMethod: 'CREDIT_CARD', cardId: id };
    await post('/expenses/recurring', { ...gym, status: 'ACTIVE' });
    await post(`/cards/${id}/close`, {}, 400);
    await prisma.recurringExpense.updateMany({ data: { status: 'ENDED' } });
    await post(`/cards/${id}/close`);
    expect(await get('/cards')).toMatchObject({ cards: [{ closed: true }], totals: { limit: '0.00', utilization: 0 } });
    await post(`/cards/${id}/reopen`);
    expect((await get('/export')).creditCards).toMatchObject([{ name: 'Visa', payments: [{ amount: '500' }] }]);
  });

  it('garde les achats quand la carte est supprimée', async () => {
    const { id } = await create();
    await post('/expenses', purchase(id));
    await owner.delete(`/api/cards/${id}`).expect(204);
    expect((await get('/expenses')).expenses).toMatchObject([{ name: 'Pneus', cardId: null }]);
  });
});
