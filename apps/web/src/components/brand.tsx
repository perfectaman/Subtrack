import { cn } from '@/lib/utils';

/** Cycle interrompu par une échéance : l'idée d'un paiement qui revient. */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight', className)}>
      <svg viewBox="0 0 24 24" className="size-6 text-primary" aria-hidden="true">
        <path
          d="M19.4 8A8.5 8.5 0 1 0 20.5 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12" r="2.6" fill="currentColor" />
      </svg>
      SubTrack
    </span>
  );
}
