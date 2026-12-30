import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, todayIn } from '../src/common/dates.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, OWNER } from './helpers.js';

const today = todayIn('America/Moncton');
const later = addDays(today, 10);
const monthly = { currency: 'CAD', intervalUnit: 'MONTH', intervalCount: 1, status: 'ACTIVE' };

describe('Sécurité financière', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: ReturnType<typeof client>;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    owner = client(app);
    await owner.post('/api/auth/setup').send(OWNER).expect(201);
  });
  beforeEach(async () => {
    await prisma.$transaction([
      prisma.creditCard.deleteMany(),
      prisma.recurringExpense.deleteMany(),
      prisma.subscription.deleteMany(),
      prisma.budgetLimit.deleteMany(),
      prisma.commitment.deleteMany(),
      prisma.incomeSource.deleteMany(),
      prisma.savingsGoal.deleteMany(),
      prisma.liquidAsset.deleteMany(),
      prisma.safetySettings.deleteMany(),
      prisma.accountBalance.deleteMany(),
    ]);
  });
  afterAll(() => app.close());

  const get = async (path: string) => (await owner.get(`/api${path}`).expect(200)).body;
  const post = async (path: string, body: object = {}, status = 204) =>
    (await owner.post(`/api${path}`).send(body).expect(status)).body;
  const put = (path: string, body: object, status = 204) => owner.put(`/api${path}`).send(body).expect(status);
  const overview = () => get('/safety');
  const expense = (name: string, category: string, amount: string, overrides: object = {}) =>
    post('/expenses/recurring', { ...monthly, name, category, nature: 'FIXED', amount, nextDate: later, ...overrides });
  const goal = (overrides: object = {}) =>
    post('/savings/goals', { name: 'Réserve', kind: 'EMERGENCY', target: '3000', initialAmount: '1000', ...overrides }, 201);
  const card = (overrides: object = {}) =>
    post('/cards', {
      bank: 'Banque', name: 'Visa', limit: '5000', annualRate: '20', minimumPayment: '100', paymentMode: 'MINIMUM',
      nextDueDate: later, balance: '2000', asOf: today, ...overrides,
    }, 201);

  it('exige une session', async () => {
    await client(app).get('/api/safety').expect(401);
  });

  it("n'invente rien sans donnée", async () => {
    const body = await overview();
    expect(body.scenarios).toMatchObject([{ status: 'UNKNOWN', days: null }, { status: 'UNKNOWN' }, { status: 'UNKNOWN' }]);
    expect(body.liquidity).toMatchObject({ account: null, total: null });
    expect(body.emergencyFund).toMatchObject({ saved: '0.00', coveredMonths: null, goalTarget: null, targetMonths: 3 });
    expect(body.missing).toEqual(['RENT', 'GROCERIES', 'ELECTRICITY', 'PHONE', 'INTERNET', 'INSURANCE', 'TRANSPORT']);
    expect((await get('/dashboard')).isEmpty).toBe(true);
  });

  it('calcule l’autonomie sans compter le crédit ni deux fois l’épargne', async () => {
    await put('/budget/balance', { amount: '2500', asOf: today });
    await goal();
    await post('/safety/assets', { name: 'Enveloppe', kind: 'CASH', amount: '500', asOf: today }, 201);
    await expense('Loyer', 'RENT', '900');
    await expense('Cinéma', 'LEISURE', '100');
    await put('/budget/limits/GROCERIES', { amount: '300' });
    await card();
    const body = await overview();
    // 4000 $ disponibles ; 900 + 300 + 100 de minimum = 1300 $ essentiels.
    expect(body.liquidity.total).toBe('4000.00');
    expect(body.scenarios).toMatchObject([
      { scenario: 'ESSENTIAL', expenses: '1300.00', days: 93, months: 3 },
      { scenario: 'CURRENT', expenses: '1400.00', days: 86, months: 2.8 },
      { scenario: 'REDUCED', expenses: '1240.00', days: 98, months: 3.2 },
    ]);
    expect(body.cardDebt).toBe('2000.00');
    expect(body.lines.find(({ name }: { name: string }) => name === 'Cinéma')).toMatchObject({ essential: false, daysGained: 7 });
    expect(body.emergencyFund.coveredMonths).toBe(0.7);
    expect(await get('/dashboard')).toMatchObject({
      safety: { autonomy: { days: 93 }, emergencyMonths: 0.7, emergencyTarget: 3 },
      cards: { balance: '2000.00', utilization: 40 },
    });
  });

  it('garde les choix de l’utilisateur après une modification', async () => {
    await expense('Gym', 'LEISURE', '40');
    await put('/budget/limits/FAMILY', { amount: '100' });
    const [{ id }] = (await get('/expenses')).recurring;
    await put('/safety/essentials', { kind: 'expense', id, essential: true });
    await put('/safety/essentials', { kind: 'limit', id: 'FAMILY', essential: true });
    await owner.put(`/api/expenses/recurring/${id}`).send({ ...monthly, name: 'Gym', category: 'LEISURE', nature: 'FIXED', amount: '50', nextDate: later }).expect(204);
    await put('/budget/limits/FAMILY', { amount: '120' });
    expect((await overview()).essentialMonthly).toBe('170.00');
    await put('/safety/essentials', { kind: 'expense', id: 'abc', essential: true }, 404);
    await put('/safety/essentials', { kind: 'limit', id: 'RENT', essential: true }, 404);
    await put('/safety/essentials', { kind: 'card', id, essential: false }, 400);
  });

  it('ne compte que le reste d’une limite déjà entamée par une dépense récurrente', async () => {
    await expense('Panier', 'GROCERIES', '120');
    await put('/budget/limits/GROCERIES', { amount: '300' });
    const { lines, essentialMonthly } = await overview();
    expect(lines.map(({ monthly: amount }: { monthly: string }) => amount)).toEqual(['180.00', '120.00']);
    expect(essentialMonthly).toBe('300.00');
  });

  it('retire les factures en attente et les engagements décidés', async () => {
    await put('/budget/balance', { amount: '3000', asOf: today });
    await expense('Loyer', 'RENT', '1000', { nextDate: today });
    await card({ nextDueDate: today });
    const { id } = await post('/commitments', { name: 'Vol', category: 'LEISURE', amount: '400', currency: 'CAD', plannedOn: later }, 201);
    expect((await overview()).obligations).toHaveLength(2);
    await post(`/commitments/${id}/decide`, {}, 200);
    const { scenarios, obligations } = await overview();
    expect(obligations.map(({ name, amount }: Record<string, string>) => [name, amount])).toEqual([
      ['Loyer', '1000.00'], ['Banque Visa', '100.00'], ['Vol', '400.00'],
    ]);
    expect(scenarios).toMatchObject([{ obligations: '1100.00' }, { obligations: '1500.00' }, { obligations: '1100.00' }]);
  });

  it('tient compte des revenus qui continuent', async () => {
    await put('/budget/balance', { amount: '3000', asOf: today });
    await expense('Loyer', 'RENT', '1000');
    const income = { ...monthly, amountKind: 'NET', variableAmount: false, nextDate: later };
    await post('/incomes/sources', { ...income, name: 'Salaire', type: 'SALARY', amount: '2500' });
    await post('/incomes/sources', { ...income, name: 'Allocation', type: 'BENEFIT', amount: '500' });
    const { incomes, scenarios } = await overview();
    expect(incomes).toMatchObject([{ name: 'Allocation', continues: true }, { name: 'Salaire', continues: false }]);
    expect(scenarios[0]).toMatchObject({ need: '500.00', months: 6 });
    await put(`/safety/incomes/${incomes[1].id}`, { continues: true });
    expect((await overview()).scenarios[0]).toMatchObject({ status: 'COVERED', days: null });
  });

  it('laisse de côté une épargne non disponible', async () => {
    const { id } = await goal();
    await expense('Loyer', 'RENT', '500');
    expect((await overview()).liquidity.total).toBe('1000.00');
    await put(`/safety/goals/${id}`, { liquid: false });
    expect((await overview()).liquidity).toMatchObject({ total: null, goals: [{ liquid: false }] });
  });

  it('fixe la cible du fonds sans créer un deuxième objectif', async () => {
    await put('/safety/emergency-fund', { months: 3 }, 400);
    await expense('Loyer', 'RENT', '1000');
    await put('/safety/emergency-fund', { months: 2 }, 400);
    await put('/safety/emergency-fund', { months: 3, monthlyContribution: '250' });
    await put('/safety/emergency-fund', { months: 6 });
    expect((await get('/savings')).goals).toMatchObject([{ kind: 'EMERGENCY', target: '6000.00', monthlyContribution: '250.00' }]);
    const { emergencyFund } = await overview();
    expect(emergencyFund).toMatchObject({ targetMonths: 6, goalCount: 1, goalTarget: '6000.00', plannedMonthly: '250.00' });
    expect(emergencyFund.tiers.map(({ target }: { target: string }) => target)).toEqual([
      '1000.00', '3000.00', '6000.00', '9000.00', '12000.00',
    ]);
    await goal();
    await put('/safety/emergency-fund', { months: 3 }, 409);
  });

  it('simule sans rien enregistrer', async () => {
    await put('/budget/balance', { amount: '3000', asOf: today });
    await expense('Loyer', 'RENT', '1000');
    const before = await overview();
    expect((await get('/safety/simulation?cash=1000&monthly=-200'))[0]).toMatchObject({ expenses: '800.00', months: 5 });
    expect((await get('/safety/simulation?cash=-1000&monthly=0'))[0]).toMatchObject({ months: 2 });
    expect(await overview()).toEqual(before);
    await owner.get('/api/safety/simulation?cash=abc&monthly=0').expect(400);
    await owner.get('/api/safety/simulation?cash=0&monthly=0&reduction=95').expect(400);
  });

  it('enregistre les réglages et les autres comptes', async () => {
    await put('/safety/settings', { variableReduction: 35, notApplicable: ['TRANSPORT', 'INSURANCE'] });
    await put('/safety/settings', { variableReduction: 120, notApplicable: [] }, 400);
    expect(await overview()).toMatchObject({ variableReduction: 35, missing: ['RENT', 'GROCERIES', 'ELECTRICITY', 'PHONE', 'INTERNET'] });
    const asset = { name: 'Épargne', kind: 'SAVINGS', amount: '200', asOf: today };
    await post('/safety/assets', { ...asset, name: 'Compte 123456789' }, 400);
    await post('/safety/assets', { ...asset, asOf: addDays(today, 1) }, 400);
    const { id } = await post('/safety/assets', asset, 201);
    await put(`/safety/assets/${id}`, { ...asset, amount: '250' });
    expect(await get('/export')).toMatchObject({ version: 5, liquidAssets: [{ amount: '250' }], safetySettings: { variableReduction: 35 } });
    await owner.delete(`/api/safety/assets/${id}`).expect(204);
    await owner.delete(`/api/safety/assets/${id}`).expect(404);
  });
});
