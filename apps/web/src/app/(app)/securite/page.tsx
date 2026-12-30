import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SafetyPage } from '@/components/safety/safety-page';

export const metadata: Metadata = { title: 'Sécurité financière' };

export default function Page() {
  return (
    <Suspense>
      <SafetyPage />
    </Suspense>
  );
}
