import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SavingsPage } from '@/components/savings/savings-page';

export const metadata: Metadata = { title: 'Épargne' };

export default function Page() {
  return (
    <Suspense>
      <SavingsPage />
    </Suspense>
  );
}
