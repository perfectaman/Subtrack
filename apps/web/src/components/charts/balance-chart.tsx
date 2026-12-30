'use client';

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AmountsTable, AXIS, ChartCard, dollars, Legend, MonthTooltip, shortMonth } from './chart-parts';

const line = { type: 'linear', strokeWidth: 2, dot: false, activeDot: { r: 4, stroke: 'var(--card)', strokeWidth: 2 }, isAnimationActive: false } as const;

interface MonthEnd {
  month: string;
  endBalance: string | null;
}

/** Somme prévue à la fin de chaque mois, éventuellement comparé à une simulation. */
export function BalanceChart({
  title,
  description,
  label = 'Solde prévu',
  months,
  simulated,
}: {
  title: string;
  description: string;
  label?: string;
  months: MonthEnd[];
  simulated?: MonthEnd[];
}) {
  const data = months.map(({ month, endBalance }, index) => ({
    month,
    balance: Number(endBalance),
    simulated: Number(simulated?.[index]?.endBalance ?? 0),
  }));
  const current = { label: simulated ? 'Sans ces engagements' : label, color: 'var(--chart-in)' };
  const scenario = { label: 'Avec ces engagements', color: 'var(--chart-out)' };
  const hasNegative = data.some(({ balance, simulated: other }) => balance < 0 || other < 0);

  return (
    <ChartCard title={title} description={description}>
      {simulated && <Legend series={[current, scenario]} />}
      <div className="mt-4 h-60">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="month" {...AXIS} minTickGap={8} tickFormatter={shortMonth} />
            <YAxis {...AXIS} width={64} allowDecimals={false} tickFormatter={dollars} />
            {hasNegative && <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="6 4" />}
            <Tooltip
              isAnimationActive={false}
              cursor={{ stroke: 'var(--input)' }}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!active || !point) return null;
                const rows = [{ ...current, value: point.balance }];
                if (simulated) rows.push({ ...scenario, value: point.simulated });
                return <MonthTooltip month={point.month} rows={rows} />;
              }}
            />
            <Line {...line} dataKey="balance" stroke={current.color} />
            {simulated && <Line {...line} dataKey="simulated" stroke={scenario.color} />}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <AmountsTable
        columns={simulated ? ['Sans', 'Avec'] : ['Fin de mois']}
        rows={months.map(({ month, endBalance }, index) => ({
          month,
          amounts: [endBalance ?? '0', ...(simulated ? [simulated[index]?.endBalance ?? '0'] : [])],
        }))}
      />
    </ChartCard>
  );
}
