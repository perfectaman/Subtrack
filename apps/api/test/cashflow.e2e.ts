import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, addMonths, startOfMonth, todayIn } from '../src/common/dates.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, OWNER } from './helpers.js';

const today = todayIn('America/Moncton');
const thisMonth = today.slice(0, 7);
const nextMonth = addMonths(startOfMonth(today), 1);
const cad = (amount: string) => ({ currency: 'CAD', amount });

const monthly = { currency: 'CAD', intervalUnit: 'MONTH', intervalCount: 1, status: 'ACTIVE', nextDate: today };
const salary = (overrides: Record<string, unknown> = {}) => ({
  ...monthly,
  name: 'Salaire',
  type: 'SALARY',
  amount: '2000',
  amountKind: 'NET',
  variableAmount: false,
  ...overrides,
});
const rent = (overrides: Record<string, unknown> = {}) => ({
  ...monthly,
  name: 'Loyer',
  category: 'RENT',
  nature: 'FIXED',
  amount: '900',
  ...overrides,
});
const groceries = (overrides: Record<string, unknown> = {}) => ({
  name: 'Épicerie',
  category: 'GROCERIES',
  nature: 'VARIABLE',
  amount: '85,40',
  currency: 'CAD',
  spentOn: today,
  ...overrides,
});

describe('Revenus et dépenses', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: ReturnType<typeof client>;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    owner = client(app);
    await owner.post('/api/auth/setup').send(OWNER).expect(201);
  });
  beforeEach(async () => {
    await prisma.incomeSource.deleteMany();
    await prisma.incomeReceipt.deleteMany();
    await prisma.recurringExpense.deleteMany();
    await prisma.expense.deleteMany();
    await prisma.subscription.deleteMany();
  });
  afterAll(() => app.close());

  const get = async (path: string) => (await owner.get(`/api${path}`).expect(200)).body;
  const post = (path: string, body: object, status = 204) => owner.post(`/api${path}`).send(body).expect(status);

  it.each([
    ['/incomes/sources', salary({ amountKind: 'TTC' })],
    ['/incomes/sources', salary({ nextDate: null })],
    ['/incomes/sources', salary({ variableAmount: 'oui' })],
    ['/incomes/receipts', { name: 'Prime', type: 'OTHER', amount: '10', currency: 'CAD', receivedOn: addDays(today, 1) }],
    ['/expenses', groceries({ category: 'SUBSCRIPTIONS' })],
    ['/expenses', groceries({ spentOn: addDays(today, 1) })],
    ['/expenses', groceries({ paymentLabel: '4111-1111-1111-1111' })],
    ['/expenses/recurring', rent({ intervalCount: 0 })],
  ])('refuse une saisie invalide : %s %#', async (path, body) => {
    await post(path, body, 400);
  });

  it('refuse un mois mal formé', async () => {
    await owner.get('/api/expenses?month=2027-13').expect(400);
  });

  it('confirme un salaire une seule fois et le compte comme reçu', async () => {
    await post('/incomes/sources', salary());
    const before = await get('/incomes');
    expect(before).toMatchObject({
      month: thisMonth,
      received: [cad('0.00')],
      expected: [cad('2000.00')],
      monthlyNet: [cad('2000.00')],
      annualNet: [cad('24000.00')],
      sources: [{ isDue: true }],
    });

    const { id } = before.sources[0];
    const confirm = () =>
      owner
        .post(`/api/incomes/sources/${id}/confirm-due`)
        .send({ dueDate: today, amount: '1987,65', settledOn: today });
    expect((await Promise.all([confirm(), confirm()])).map((r) => r.status).sort()).toEqual([204, 409]);

    const after = await get('/incomes');
    expect(after).toMatchObject({
      received: [cad('1987.65')],
      expected: [cad('0.00')],
      receipts: [{ name: 'Salaire', sourceId: id, receivedOn: today }],
      sources: [{ isDue: false, nextDate: addMonths(today, 1) }],
    });
  });

  it('calcule les fréquences de paie', async () => {
    await post('/incomes/sources', salary({ amount: '500', intervalUnit: 'WEEK' }));
    expect((await get('/incomes')).annualNet).toEqual([cad('26000.00')]);
    await prisma.incomeSource.deleteMany();
    await post('/incomes/sources', salary({ amount: '1000', intervalUnit: 'WEEK', intervalCount: 2 }));
    expect((await get('/incomes')).annualNet).toEqual([cad('26000.00')]);
  });

  it("n'utilise jamais un montant brut comme un montant net", async () => {
    await post('/incomes/sources', salary({ amount: '2600', amountKind: 'GROSS' }));
    const before = await get('/incomes');
    expect(before).toMatchObject({ grossOnlyCount: 1, monthlyNet: [cad('0.00')], expected: [cad('0.00')] });
    expect((await get('/dashboard')).toConfirm).toMatchObject([{ kind: 'income', isGross: true, amount: '2600.00' }]);

    await post(`/incomes/sources/${before.sources[0].id}/confirm-due`, { dueDate: today, amount: '1950', settledOn: today });
    expect(await get('/incomes')).toMatchObject({
      grossOnlyCount: 0,
      monthlyNet: [cad('1950.00')],
      sources: [{ amount: '2600.00', estimate: { amount: '1950.00', kind: 'NET', basedOnReceipts: 1 } }],
    });
  });

  it("garde l'historique quand une récurrence est supprimée", async () => {
    await post('/incomes/sources', salary());
    await post('/expenses/recurring', rent());
    const source = (await get('/incomes')).sources[0];
    const recurring = (await get('/expenses')).recurring[0];
    const due = { dueDate: today, amount: '900', settledOn: today };
    await post(`/incomes/sources/${source.id}/confirm-due`, due);
    await post(`/expenses/recurring/${recurring.id}/confirm-due`, due);
    await owner.delete(`/api/incomes/sources/${source.id}`).expect(204);
    await owner.delete(`/api/expenses/recurring/${recurring.id}`).expect(204);
    expect(await get('/incomes')).toMatchObject({ sources: [], receipts: [{ sourceId: null, amount: '900.00' }] });
    expect(await get('/expenses')).toMatchObject({ recurring: [], expenses: [{ name: 'Loyer', amount: '900.00' }] });
  });

  it('corrige et supprime une dépense et une somme reçue', async () => {
    await post('/expenses', groceries());
    await post('/incomes/receipts', { name: 'Vente', type: 'OCCASIONAL', amount: '40', currency: 'CAD', receivedOn: today });
    const expense = (await get('/expenses')).expenses[0];
    const receipt = (await get('/incomes')).receipts[0];
    await owner.put(`/api/expenses/${expense.id}`).send(groceries({ amount: '90' })).expect(204);
    await owner
      .put(`/api/incomes/receipts/${receipt.id}`)
      .send({ name: 'Vente', type: 'OCCASIONAL', amount: '45', currency: 'CAD', receivedOn: today })
      .expect(204);
    expect((await get('/expenses')).spent).toEqual([cad('90.00')]);
    expect((await get('/incomes')).received).toEqual([cad('45.00')]);
    await owner.delete(`/api/expenses/${expense.id}`).expect(204);
    await owner.delete(`/api/expenses/${expense.id}`).expect(404);
    await owner.delete(`/api/incomes/receipts/${receipt.id}`).expect(204);
  });

  it('additionne dépenses et abonnements sans double saisie', async () => {
    const { body: subscription } = await owner
      .post('/api/subscriptions')
      .send({ ...monthly, name: 'Vidéo', category: 'VIDEO', price: '15', usage: 'USED', nextDate: undefined, nextPaymentDate: today })
      .expect(201);
    await post(`/subscriptions/${subscription.id}/confirm-due`, { dueDate: today, amount: '15', settledOn: today });
    await post('/expenses', groceries());
    await post('/expenses/recurring', rent());
    await post('/expenses/recurring', rent({ name: 'Ancien loyer', status: 'ENDED' }));

    expect(await get('/expenses')).toMatchObject({
      spent: [cad('100.40')],
      spentFixed: [cad('15.00')],
      spentVariable: [cad('85.40')],
      expected: [cad('900.00')],
      byCategory: [
        { category: 'GROCERIES', total: [cad('85.40')] },
        { category: 'SUBSCRIPTIONS', total: [cad('15.00')] },
      ],
    });
    expect((await get(`/expenses?month=${nextMonth.slice(0, 7)}`)).expected).toEqual([cad('915.00')]);
  });

  it('résume le mois en séparant réel et prévisions', async () => {
    expect((await get('/dashboard')).isEmpty).toBe(true);
    await post('/incomes/receipts', { name: 'Paie', type: 'SALARY', amount: '1500', currency: 'CAD', receivedOn: today });
    await post('/incomes/sources', salary({ amount: '1000' }));
    await post('/expenses', groceries({ amount: '200' }));
    await post('/expenses/recurring', rent());
    const dashboard = await get('/dashboard');
    expect(dashboard).toMatchObject({
      isEmpty: false,
      month: {
        received: [cad('1500.00')],
        incomeExpected: [cad('1000.00')],
        spent: [cad('200.00')],
        spendingExpected: [cad('900.00')],
        balance: [cad('1300.00')],
        projectedBalance: [cad('1400.00')],
      },
    });
    expect(dashboard.toConfirm.map(({ kind }: { kind: string }) => kind).sort()).toEqual(['expense', 'income']);
    expect(dashboard.forecast[0].total).toEqual([cad('900.00')]);
  });

  it('exporte aussi les revenus et les dépenses', async () => {
    await post('/incomes/sources', salary());
    await post('/expenses', groceries());
    const body = await get('/export');
    expect(body).toMatchObject({ version: 4, incomeSources: [{ name: 'Salaire' }], expenses: [{ name: 'Épicerie' }] });
  });
});
