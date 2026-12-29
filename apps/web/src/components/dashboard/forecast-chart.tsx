'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDate, formatMoney } from '@/lib/format';
import type { DashboardData } from '@/lib/dashboard';
import { Totals } from '@/components/money';

const cad = (amount: number) => formatMoney({ amount: String(amount), currency: 'CAD' });
const monthLabel = (month: string) => formatDate(`${month}-01`, { month: 'long', year: 'numeric' });
const axis = { tickLine: false, axisLine: false, tick: { fill: 'var(--muted-foreground)', fontSize: 12 } };

export function ForecastChart({ forecast }: { forecast: DashboardData['forecast'] }) {
  const data = forecast.map(({ month, total }) => ({ month, amount: Number(total[0]?.amount ?? 0) }));

  return (
    <section className="flex flex-col rounded-lg border bg-card px-5 pt-4 pb-5">
      <h2>Dépenses prévues sur 12 mois</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">Abonnements et dépenses récurrentes, en dollars canadiens</p>
      <div className="mt-5 h-60 sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="month" {...axis} minTickGap={8} tickFormatter={(month: string) => formatDate(`${month}-01`, { month: 'short' })} />
            <YAxis {...axis} width={60} allowDecimals={false} tickFormatter={(value: number) => `${value.toLocaleString('fr-CA')}\u00a0$`} />
            <Tooltip
              cursor={{ fill: 'var(--muted)' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!active || !point) return null;
                return (
                  <div className="rounded-md border bg-popover px-3 py-2 text-sm shadow-md">
                    <div className="font-semibold tabular-nums">{cad(point.amount)}</div>
                    <div className="text-muted-foreground">{monthLabel(point.month)}</div>
                  </div>
                );
              }}
            />
            <Bar dataKey="amount" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-primary underline-offset-4 hover:underline">Voir les montants</summary>
        <table className="mt-2 w-full">
          <tbody className="divide-y">
            {forecast.map(({ month, total }) => (
              <tr key={month}>
                <th scope="row" className="py-1.5 text-left font-normal">
                  {monthLabel(month)}
                </th>
                <td className="py-1.5 text-right">
                  <Totals totals={total} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
