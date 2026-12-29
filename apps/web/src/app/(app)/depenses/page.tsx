import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ExpensesPage } from '@/components/expenses/expenses-page';

export const metadata: Metadata = { title: 'Dépenses' };

export default function Page() {
  return (
    <Suspense>
      <ExpensesPage />
    </Suspense>
  );
}
