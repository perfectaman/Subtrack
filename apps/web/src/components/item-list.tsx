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
  leading,
  action,
  onOpen,
}: {
  name: string;
  details: ReactNode;
  amount: string;
  amountNote?: string;
  /** Contrôle placé avant le nom, comme une case à cocher. */
  leading?: ReactNode;
  action?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <li className="relative flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-muted/60">
      {leading && <div className="relative z-10">{leading}</div>}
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
      {/* Sur téléphone, l'action passe sous le nom pour ne pas le tronquer. */}
      {action && <div className="relative max-sm:flex max-sm:basis-full max-sm:justify-end">{action}</div>}
    </li>
  );
}

export function EmptyList({ children }: { children: ReactNode }) {
  return <div className="border-y py-8 text-center text-muted-foreground">{children}</div>;
}
