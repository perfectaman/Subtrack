'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AmountsTable, AXIS, ChartCard, dollars, Legend, MonthTooltip, shortMonth } from './chart-parts';

const IN = { label: 'Revenus', color: 'var(--chart-in)' };
const OUT = { label: 'Dépenses', color: 'var(--chart-out)' };

export function CashflowChart({
  title,
  description,
  months,
}: {
  title: string;
  description: string;
  months: { month: string; income: string; spending: string }[];
}) {
  const data = months.map(({ month, income, spending }) => ({ month, income: Number(income), spending: Number(spending) }));
  return (
    <ChartCard title={title} description={description}>
      <Legend series={[IN, OUT]} />
      <div className="mt-4 h-60">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barGap={2} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="month" {...AXIS} minTickGap={8} tickFormatter={shortMonth} />
            <YAxis {...AXIS} width={64} allowDecimals={false} tickFormatter={dollars} />
            <Tooltip
              cursor={{ fill: 'var(--muted)' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!active || !point) return null;
                return (
                  <MonthTooltip month={point.month} rows={[{ ...IN, value: point.income }, { ...OUT, value: point.spending }]} />
                );
              }}
            />
            <Bar dataKey="income" fill={IN.color} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
            <Bar dataKey="spending" fill={OUT.color} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <AmountsTable
        columns={['Revenus', 'Dépenses', 'Différence']}
        rows={months.map(({ month, income, spending }) => ({
          month,
          amounts: [income, spending, String(Number(income) - Number(spending))],
        }))}
      />
    </ChartCard>
  );
}
