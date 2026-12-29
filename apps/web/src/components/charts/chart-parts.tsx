import type { ReactNode } from 'react';
import { formatCad, formatDate, formatMonth } from '@/lib/format';

export const AXIS = { tickLine: false, axisLine: false, tick: { fill: 'var(--muted-foreground)', fontSize: 12 } };
export const shortMonth = (month: string) => formatDate(`${month}-01`, { month: 'short' });
export const dollars = (value: number) => `${value.toLocaleString('fr-CA')}\u00a0$`;

interface Series {
  label: string;
  color: string;
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
      {series.map(({ label, color }) => (
        <li key={label} className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-xs" style={{ background: color }} />
          {label}
        </li>
      ))}
    </ul>
  );
}

export function MonthTooltip({ month, rows }: { month: string; rows: (Series & { value: number })[] }) {
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-sm shadow-md">
      <div className="mb-1 text-muted-foreground first-letter:uppercase">{formatMonth(month)}</div>
      {rows.map(({ label, color, value }) => (
        <div key={label} className="flex items-center gap-2">
          <span className="size-2.5 rounded-xs" style={{ background: color }} />
          <span className="flex-1 pr-4">{label}</span>
          <span className="font-semibold tabular-nums">{formatCad(value)}</span>
        </div>
      ))}
    </div>
  );
}

export function ChartCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-lg border bg-card px-5 pt-4 pb-5">
      <h2>{title}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      {children}
    </section>
  );
}

/** Mêmes montants que le graphique, pour une lecture précise ou sans la vue. */
export function AmountsTable({ columns, rows }: { columns: string[]; rows: { month: string; amounts: string[] }[] }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-primary underline-offset-4 hover:underline">Voir les montants</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b text-[13px] text-muted-foreground">
              <th scope="col" className="py-1.5 pr-3 text-left font-normal">
                Mois
              </th>
              {columns.map((column) => (
                <th key={column} scope="col" className="py-1.5 pl-3 text-right font-normal">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(({ month, amounts }) => (
              <tr key={month}>
                <th scope="row" className="py-1.5 pr-3 text-left font-normal whitespace-nowrap">
                  {formatDate(`${month}-01`, { month: 'short', year: 'numeric' })}
                </th>
                {amounts.map((amount, index) => (
                  <td key={columns[index]} className="py-1.5 pl-3 text-right whitespace-nowrap tabular-nums">
                    {formatCad(amount)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
