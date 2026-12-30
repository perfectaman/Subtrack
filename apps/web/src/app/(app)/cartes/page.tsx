import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CardsPage } from '@/components/cards/cards-page';

export const metadata: Metadata = { title: 'Cartes de crédit' };

export default function Page() {
  return (
    <Suspense>
      <CardsPage />
    </Suspense>
  );
}
