import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { PLANNED_MODULES } from '@/lib/modules';

// Page unique pour tous les modules prévus : elle disparaît module par module.
export const dynamicParams = false;
export const generateStaticParams = () => PLANNED_MODULES.map(({ slug }) => ({ module: slug }));

interface Props {
  params: Promise<{ module: string }>;
}

async function findModule(params: Props['params']) {
  const { module: slug } = await params;
  return PLANNED_MODULES.find((module) => module.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await findModule(params))?.label };
}

export default async function PlannedModulePage({ params }: Props) {
  const appModule = await findModule(params);
  if (!appModule?.planned) notFound();
  const { version, summary, features } = appModule.planned;

  return (
    <div className="max-w-2xl">
      <h1>{appModule.label}</h1>
      <p className="mt-2 text-muted-foreground">{summary}</p>
      <div className="mt-8 border-t pt-6">
        <h2 className="flex items-center gap-2.5">
          Pas encore développé <Badge variant="muted">Prévu pour la {version}</Badge>
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 marker:text-input">
          {features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
