import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CommitmentsPage } from '@/components/commitments/commitments-page';

export const metadata: Metadata = { title: 'Abonnements à venir' };

export default function Page() {
  return (
    <Suspense>
      <CommitmentsPage />
    </Suspense>
  );
}
