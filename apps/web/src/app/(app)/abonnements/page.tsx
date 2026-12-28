import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SubscriptionsPage } from '@/components/subscriptions/subscriptions-page';

export const metadata: Metadata = { title: 'Abonnements' };

export default function Page() {
  return (
    <Suspense>
      <SubscriptionsPage />
    </Suspense>
  );
}
