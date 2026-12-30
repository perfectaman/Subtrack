import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, addMonths, monthOf, startOfMonth, todayIn } from '../src/common/dates.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, OWNER } from './helpers.js';

const today = todayIn('America/Moncton');
const thisMonth = monthOf(today);
// Une date sûre du mois prochain, quel que soit le jour où les tests tournent.
const next = `${addMonths(startOfMonth(today), 1).slice(0, 7)}-15`;
const monthly = { currency: 'CAD', intervalUnit: 'MONTH', intervalCount: 1 };

const expense = (overrides: Record<string, unknown> = {}) => ({
  name: 'Épicerie', category: 'GROCERIES', nature: 'VARIABLE', amount: '150', currency: 'CAD', spentOn: today, ...overrides,
});
const salary = { ...monthly, status: 'ACTIVE', name: 'Paie', type: 'SALARY', amount: '2000', amountKind: 'NET', variableAmount: false, nextDate: next };
const rent = { ...monthly, status: 'ACTIVE', name: 'Loyer', category: 'RENT', nature: 'FIXED', amount: '900', nextDate: next };
const commitment = (overrides: Record<string, unknown> = {}) => ({
  name: 'Vélo', category: 'LEISURE', amount: '600', currency: 'CAD', plannedOn: next, ...overrides,
});

describe('Budget, prévisions et engagements', () => {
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
    await prisma.budgetLimit.deleteMany();
    await prisma.accountBalance.deleteMany();
    await prisma.commitment.deleteMany();
  });
  afterAll(() => app.close());

  const get = async (path: string) => (await owner.get(`/api${path}`).expect(200)).body;
  const post = async (path: string, body: object, status = 204) =>
    (await owner.post(`/api${path}`).send(body).expect(status)).body;
  const put = (path: string, body: object, status = 204) => owner.put(`/api${path}`).send(body).expect(status);
  const simulate = (...ids: string[]) => get(`/commitments/simulation?ids=${ids.join(',')}`);

  it('exige une session', async () => {
    for (const path of ['/budget', '/budget/forecast', '/commitments', '/commitments/simulation', '/analysis']) {
      await client(app).get(`/api${path}`).expect(401);
    }
  });

  it.each([
    ['/budget/limits/INCONNUE', { amount: '10' }],
    ['/budget/limits/RENT', { amount: '-10' }],
    ['/budget/balance', { amount: 'abc', asOf: today }],
    ['/budget/balance', { amount: '10', asOf: addDays(today, 1) }],
  ])('refuse une valeur invalide : %s %#', async (path, body) => {
    await put(path, body, 400);
  });

  it('compare le réel et le prévu à la limite', async () => {
    await put('/budget/limits/GROCERIES', { amount: '400' });
    await put('/budget/limits/GROCERIES', { amount: '200' });
    await post('/expenses', expense());
    expect((await get('/budget')).categories).toEqual([
      { category: 'GROCERIES', limit: '200.00', spent: '150.00', scheduled: '0.00', remaining: '50.00', status: 'OK' },
    ]);

    const late = { ...rent, name: 'Panier', category: 'GROCERIES', amount: '80', nextDate: thisMonth.end };
    await post('/expenses/recurring', late);
    expect((await get('/budget')).categories[0]).toMatchObject({ scheduled: '80.00', remaining: '-30.00', status: 'AT_RISK' });

    await post('/expenses', expense({ amount: '60' }));
    expect((await get('/budget')).categories[0]).toMatchObject({ spent: '210.00', status: 'OVER' });
    expect((await get('/dashboard')).budget.alerts).toMatchObject([{ category: 'GROCERIES', status: 'OVER' }]);

    await owner.delete('/api/budget/limits/GROCERIES').expect(204);
    await owner.delete('/api/budget/limits/GROCERIES').expect(404);
    expect((await get('/budget')).categories[0]).toMatchObject({ limit: null, remaining: null, status: 'OK' });
  });

  it('compte le reste des limites partout de la même façon', async () => {
    await put('/budget/limits/GROCERIES', { amount: '400' });
    await post('/expenses', expense());
    // Le reste estimé dépend du jour : limite répartie sur le mois, sans dépasser ce qui reste.
    const days = Number(thisMonth.end.slice(8));
    const left = Math.min(250, Math.round((400 * (days - Number(today.slice(8)) + 1) * 100) / days) / 100);
    const spending = (150 + left).toFixed(2);
    const [expenses, dashboard, forecast] = await Promise.all([get('/expenses'), get('/dashboard'), get('/budget/forecast')]);
    expect(expenses).toMatchObject({ expected: [{ amount: left.toFixed(2) }], reserved: left.toFixed(2) });
    expect(dashboard.month).toMatchObject({ spendingExpected: [{ amount: left.toFixed(2) }], projectedBalance: [{ amount: `-${spending}` }] });
    expect(forecast.months[0]).toMatchObject({ spending, net: `-${spending}` });
    expect(dashboard.forecast[0].total).toEqual([{ currency: 'CAD', amount: '400.00' }]);
    expect(forecast.months[1].spending).toBe('400.00');
  });

  it('estime le solde à partir des mouvements enregistrés après le relevé', async () => {
    expect(await get('/budget/forecast')).toMatchObject({ balance: null, lowest: null, hasIncome: false });
    await post('/expenses', expense({ amount: '40' }));
    await put('/budget/balance', { amount: '1 000,50', asOf: today });
    expect((await get('/budget/forecast')).balance).toEqual({ recorded: '1000.50', asOf: today, estimated: '1000.50' });

    await post('/expenses', expense({ amount: '100' }));
    await post('/expenses', expense({ amount: '30', spentOn: addDays(today, -1) }));
    await post('/expenses', expense({ amount: '5', currency: 'USD' }));
    await post('/incomes/receipts', { name: 'Prime', type: 'OTHER', amount: '50', currency: 'CAD', receivedOn: today });
    expect((await get('/budget/forecast')).balance.estimated).toBe('950.50');

    await put('/budget/balance', { amount: '-20', asOf: today });
    expect((await get('/budget/forecast')).balance.estimated).toBe('-20.00');
    await owner.delete('/api/budget/balance').expect(204);
    expect((await get('/budget/forecast')).balance).toBeNull();
  });

  it.each([
    commitment({ category: 'SUBSCRIPTIONS' }),
    commitment({ intervalUnit: 'MONTH' }),
    commitment({ amount: '' }),
    commitment({ plannedOn: '2027-02-30' }),
  ])('refuse un engagement incohérent %#', async (body) => {
    await post('/commitments', body, 400);
  });

  it("ne compte un engagement à l'étude que dans la simulation", async () => {
    await put('/budget/balance', { amount: '100', asOf: today });
    await post('/incomes/sources', salary);
    await post('/expenses/recurring', rent);
    const gym = await post('/commitments', commitment({ name: 'Gym', amount: '50', ...monthly }), 201);
    const bike = await post('/commitments', commitment(), 201);

    const forecast = await get('/budget/forecast');
    expect(forecast.savingsCapacity).toBe('1100.00');
    const none = await simulate();
    expect(none.after).toEqual(none.before);
    expect(none.before.months).toEqual(forecast.months);

    const both = await simulate(gym.id, bike.id);
    // Gym : 12 mois à 50 $. Vélo : 600 $ une fois. Soit 1 200 $ sur douze mois.
    expect(both).toMatchObject({ cost: '1200.00', coveredByLimits: '0.00', limitsExceeded: [], hasIncome: true });
    expect(both.after.savingsCapacity).toBe('1000.00');
    // Le 15, les sorties passent avant la paie : 100 - 900 - 50 - 600.
    expect(both.after.lowest).toEqual({ date: next, amount: '-1450.00' });
    expect((await simulate(bike.id)).cost).toBe('600.00');
  });

  it("signale les limites que l'engagement ferait dépasser", async () => {
    await put('/budget/limits/LEISURE', { amount: '500' });
    const bike = await post('/commitments', commitment(), 201);
    expect(await simulate(bike.id)).toMatchObject({
      cost: '600.00',
      coveredByLimits: '500.00',
      limitsExceeded: [{ category: 'LEISURE', remaining: '-100.00' }],
      hasIncome: false,
    });
  });

  it('écarte une autre devise de la simulation', async () => {
    const trip = await post('/commitments', commitment({ currency: 'USD' }), 201);
    expect(await simulate(trip.id)).toMatchObject({ excludedCount: 1, cost: '0.00' });
    await owner.get('/api/commitments/simulation?ids=pas-un-id').expect(400);
  });

  it('transforme un engagement récurrent décidé, une seule fois', async () => {
    const video = await post('/commitments', commitment({ name: 'Vidéo', category: 'SUBSCRIPTIONS', amount: '15', ...monthly }), 201);
    const loan = await post('/commitments', commitment({ name: 'Prêt', category: 'DEBT', amount: '200', ...monthly }), 201);
    const decide = () => owner.post(`/api/commitments/${video.id}/decide`).send();
    const results = await Promise.all([decide(), decide()]);
    expect(results.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(await get('/subscriptions?archived=false')).toMatchObject([{ name: 'Vidéo', status: 'UPCOMING', nextPaymentDate: next, price: '15.00' }]);

    expect(await post(`/commitments/${loan.id}/decide`, {}, 200)).toMatchObject({ kind: 'expense' });
    expect((await get('/expenses')).recurring).toMatchObject([{ name: 'Prêt', category: 'DEBT', nextDate: next }]);
    expect(await get('/commitments')).toEqual([]);
  });

  it('suit une dépense unique décidée jusqu’au paiement réel', async () => {
    const { id } = await post('/commitments', commitment({ plannedOn: today }), 201);
    const settle = { dueDate: today, amount: '580', settledOn: today };
    await post(`/commitments/${id}/confirm-due`, settle, 409);
    expect((await get('/dashboard')).toConfirm).toEqual([]);

    expect(await post(`/commitments/${id}/decide`, {}, 200)).toEqual({ kind: 'commitment', id });
    expect((await get('/dashboard')).toConfirm).toMatchObject([{ kind: 'commitment', id, amount: '600.00' }]);
    expect((await get('/budget/forecast')).unconfirmedCount).toBe(1);
    await put(`/commitments/${id}`, commitment({ ...monthly }), 400);
    await post(`/commitments/${id}/reconsider`, {});
    expect((await get('/dashboard')).toConfirm).toEqual([]);

    await post(`/commitments/${id}/decide`, {}, 200);
    await post(`/commitments/${id}/confirm-due`, settle);
    await post(`/commitments/${id}/confirm-due`, settle, 404);
    expect(await get('/commitments')).toEqual([]);
    expect((await get('/expenses')).expenses).toMatchObject([{ name: 'Vélo', amount: '580.00', category: 'LEISURE', recurring: false }]);
  });

  it('analyse les données enregistrées', async () => {
    await post('/expenses', expense());
    await post('/incomes/receipts', { name: 'Prime', type: 'OTHER', amount: '500', currency: 'CAD', receivedOn: today });
    await post('/expenses/recurring', { ...rent, name: 'Assurance', category: 'INSURANCE', amount: '600', intervalUnit: 'YEAR' });
    await post('/expenses/recurring', rent);
    await post('/subscriptions', { ...monthly, name: 'Vidéo', category: 'VIDEO', price: '15', status: 'ACTIVE', usage: 'UNUSED', nextPaymentDate: next }, 201);
    const analysis = await get('/analysis');
    expect(analysis.history).toHaveLength(6);
    expect(analysis.history[5]).toEqual({ month: today.slice(0, 7), received: '500.00', spent: '150.00' });
    expect(analysis).toMatchObject({
      rising: null,
      subscriptions: [{ name: 'Vidéo', usage: 'UNUSED', monthly: '15.00', annual: '180.00' }],
      irregularBills: [{ name: 'Assurance', total: '600.00', date: next }],
      monthlySetAside: '50.00',
    });
  });

  it('exporte le budget et les engagements', async () => {
    await put('/budget/limits/FUEL', { amount: '120' });
    await put('/budget/balance', { amount: '10', asOf: today });
    await post('/commitments', commitment(), 201);
    expect(await get('/export')).toMatchObject({
      version: 5,
      budgetLimits: [{ category: 'FUEL' }],
      accountBalance: { amount: '10' },
      commitments: [{ name: 'Vélo' }],
    });
  });
});
