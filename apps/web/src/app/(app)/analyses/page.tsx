import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AnalysisPage } from '@/components/analysis/analysis-page';

export const metadata: Metadata = { title: 'Analyses' };

export default function Page() {
  return (
    <Suspense>
      <AnalysisPage />
    </Suspense>
  );
}
