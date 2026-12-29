import type { Metadata } from 'next';
import { Suspense } from 'react';
import { IncomesPage } from '@/components/incomes/incomes-page';

export const metadata: Metadata = { title: 'Revenus' };

export default function Page() {
  return (
    <Suspense>
      <IncomesPage />
    </Suspense>
  );
}
