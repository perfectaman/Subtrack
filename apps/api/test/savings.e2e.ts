import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, addMonths, endOfMonth, startOfMonth, todayIn } from '../src/common/dates.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, OWNER } from './helpers.js';

const today = todayIn('America/Moncton');
const monthEnd = (offset: number) => endOfMonth(addMonths(startOfMonth(today), offset));
const goal = (overrides: Record<string, unknown> = {}) => ({ name: 'Voyage', kind: 'TRAVEL', target: '1200', ...overrides });
const deposit = (amount: string, overrides: Record<string, unknown> = {}) => ({ type: 'DEPOSIT', amount, movedOn: today, ...overrides });

describe('Épargne', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: ReturnType<typeof client>;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    owner = client(app);
    await owner.post('/api/auth/setup').send(OWNER).expect(201);
  });
  beforeEach(async () => {
    await prisma.savingsGoal.deleteMany();
    await prisma.accountBalance.deleteMany();
    await prisma.incomeSource.deleteMany();
  });
  afterAll(() => app.close());

  const get = async (path: string) => (await owner.get(`/api${path}`).expect(200)).body;
  const post = async (path: string, body: object = {}, status = 204) =>
    (await owner.post(`/api${path}`).send(body).expect(status)).body;
  const create = (overrides: Record<string, unknown> = {}) => post('/savings/goals', goal(overrides), 201);

  it('exige une session', async () => {
    await client(app).get('/api/savings').expect(401);
    await client(app).post('/api/savings/goals').send(goal()).expect(401);
  });

  it.each([
    goal({ name: ' ' }),
    goal({ kind: 'INCONNU' }),
    goal({ target: '0' }),
    goal({ target: '-5' }),
    goal({ deadline: '2027-02-30' }),
    goal({ monthlyContribution: 'abc' }),
  ])('refuse un objectif invalide %#', async (body) => {
    await post('/savings/goals', body, 400);
  });

  it('accepte les champs facultatifs vides', async () => {
    expect(await create({ initialAmount: '', deadline: '', monthlyContribution: '0', notes: '' })).toMatchObject({
      saved: '0.00', percent: 0, deadline: null, monthlyContribution: null, status: 'OPEN', estimatedOn: null, notes: null,
    });
  });

  it('suit les versements et les retraits', async () => {
    const { id } = await create({ initialAmount: '200,50', monthlyContribution: '100', deadline: monthEnd(11) });
    await post(`/savings/goals/${id}/movements`, deposit('100'));
    await post(`/savings/goals/${id}/movements`, deposit('50', { type: 'WITHDRAWAL' }));
    const details = await get(`/savings/goals/${id}`);
    expect(details).toMatchObject({ saved: '250.50', remaining: '949.50', percent: 20, initialAmount: '200.50', status: 'ON_TRACK' });
    expect(details.movements.map(({ amount }: { amount: string }) => amount)).toEqual(['-50.00', '100.00']);
    const overview = await get('/savings');
    expect(overview).toMatchObject({ totalSaved: '250.50', savedThisMonth: '50.00' });
    expect(overview.projection).toHaveLength(13);
    expect(overview.projection[0].saved).toBe('300.50');
    expect(overview.projection[12].saved).toBe('1200.00');
  });

  it('ne laisse jamais un objectif devenir négatif', async () => {
    const { id } = await create();
    const path = `/savings/goals/${id}/movements`;
    await post(path, deposit('0'), 400);
    await post(path, deposit('10', { movedOn: addDays(today, 1) }), 400);
    await post(path, deposit('100'));
    const [{ id: first }] = (await get(`/savings/goals/${id}`)).movements;
    const withdraw = () => owner.post(`/api${path}`).send(deposit('60', { type: 'WITHDRAWAL' }));
    const results = await Promise.all([withdraw(), withdraw()]);
    expect(results.map(({ status }) => status).sort()).toEqual([204, 400]);
    await owner.delete(`/api${path}/${first}`).expect(400);
    expect((await get(`/savings/goals/${id}`)).saved).toBe('40.00');
  });

  it("vérifie l'épargne de départ quand on la modifie", async () => {
    const { id } = await create({ initialAmount: '100' });
    await post(`/savings/goals/${id}/movements`, deposit('80', { type: 'WITHDRAWAL' }));
    await owner.put(`/api/savings/goals/${id}`).send(goal({ initialAmount: '50' })).expect(400);
    expect((await get(`/savings/goals/${id}`)).saved).toBe('20.00');
    await owner.put(`/api/savings/goals/${id}`).send(goal({ name: 'Auto', initialAmount: '90' })).expect(204);
    expect(await get(`/savings/goals/${id}`)).toMatchObject({ name: 'Auto', saved: '10.00' });
  });

  it('retire les versements du solde estimé, sans les compter comme dépenses', async () => {
    const { id } = await create({ initialAmount: '500', monthlyContribution: '100' });
    await post(`/savings/goals/${id}/movements`, deposit('30'));
    await owner.put('/api/budget/balance').send({ amount: '1000', asOf: today }).expect(204);
    expect((await get('/budget/forecast')).balance.estimated).toBe('1000.00');
    await post(`/savings/goals/${id}/movements`, deposit('20'));
    await post(`/savings/goals/${id}/movements`, deposit('10', { movedOn: addDays(today, -40) }));

    const forecast = await get('/budget/forecast');
    expect(forecast).toMatchObject({ balance: { estimated: '980.00' }, plannedSavings: '100.00', savingsCapacity: '0.00' });
    // 50 $ sont déjà versés ce mois-ci : il en reste 50 à prévoir.
    expect(forecast.months[0]).toMatchObject({ spending: '0.00', savings: '50.00', endBalance: '930.00' });
    // 1 200 - 560 = 640 $ manquants : 50, puis cinq fois 100, puis 90.
    expect(forecast.months[6]).toMatchObject({ savings: '90.00', endBalance: '340.00' });
    expect(forecast.months[7]).toMatchObject({ savings: '0.00', endBalance: '340.00' });

    const { savings, budget, isEmpty } = await get('/dashboard');
    expect({ savings, budget, isEmpty }).toMatchObject({
      isEmpty: false,
      savings: { totalSaved: '560.00', savedThisMonth: '50.00', goals: [{ estimatedOn: monthEnd(6) }] },
      budget: { estimatedBalance: '980.00', monthEndBalance: '930.00', plannedSavings: '100.00' },
    });
  });

  it('termine un objectif, puis le rouvre', async () => {
    const { id } = await create({ initialAmount: '300', monthlyContribution: '100' });
    await post(`/savings/goals/${id}/close`);
    expect((await get('/budget/forecast')).plannedSavings).toBe('0.00');
    expect(await get('/savings')).toMatchObject({ totalSaved: '300.00', goals: [{ closed: true }] });
    await post(`/savings/goals/${id}/movements`, deposit('10'), 400);
    await post(`/savings/goals/${id}/reopen`);
    expect((await get('/budget/forecast')).plannedSavings).toBe('100.00');
  });

  it('supprime un objectif avec ses versements', async () => {
    const { id } = await create();
    await post(`/savings/goals/${id}/movements`, deposit('10'));
    expect(await get('/export')).toMatchObject({ version: 4, savingsGoals: [{ name: 'Voyage', movements: [{ amount: '10' }] }] });
    await owner.delete(`/api/savings/goals/${id}`).expect(204);
    await owner.delete(`/api/savings/goals/${id}`).expect(404);
    await post(`/savings/goals/${id}/movements`, deposit('10'), 404);
    expect(await prisma.savingsMovement.count()).toBe(0);
  });
});
