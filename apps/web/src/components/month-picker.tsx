'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatMonth, shiftMonth } from '@/lib/format';

export function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div role="group" aria-label="Mois affiché" className="flex items-center gap-1">
      <Button variant="outline" size="icon" aria-label="Mois précédent" onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeft />
      </Button>
      <span aria-live="polite" className="w-40 text-center font-medium">
        <span className="inline-block first-letter:uppercase">{formatMonth(month)}</span>
      </span>
      <Button variant="outline" size="icon" aria-label="Mois suivant" onClick={() => onChange(shiftMonth(month, 1))}>
        <ChevronRight />
      </Button>
    </div>
  );
}
