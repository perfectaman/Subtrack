import type { ReactNode } from 'react';

/** Liste dont chaque ligne s'ouvre au clic, sans empêcher les boutons qu'elle contient. */
export function ItemList({ children }: { children: ReactNode }) {
  return <ul className="divide-y overflow-hidden rounded-lg border bg-card">{children}</ul>;
}

export function ItemRow({
  name,
  details,
  amount,
  amountNote,
  action,
  onOpen,
}: {
  name: string;
  details: ReactNode;
  amount: string;
  amountNote?: string;
  action?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <li className="relative flex items-center gap-4 px-4 py-3 hover:bg-muted/60">
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpen}
          className="max-w-full truncate text-left font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
        >
          {name}
        </button>
        <div className="text-[13px] text-muted-foreground">{details}</div>
      </div>
      <div className="text-right tabular-nums">
        <div className="font-medium whitespace-nowrap">{amount}</div>
        {amountNote && <div className="text-[13px] text-muted-foreground">{amountNote}</div>}
      </div>
      {action && <div className="relative">{action}</div>}
    </li>
  );
}

export function EmptyList({ children }: { children: ReactNode }) {
  return <p className="border-y py-8 text-center text-muted-foreground">{children}</p>;
}
