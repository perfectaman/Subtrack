import type { ReactNode } from 'react';

/** Avertissement qui change la lecture des chiffres affichés. */
export function Notice({ children }: { children: ReactNode }) {
  return <div className="rounded-lg bg-attention-soft px-5 py-3 text-sm text-attention">{children}</div>;
}
