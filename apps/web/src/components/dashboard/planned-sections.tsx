import Link from 'next/link';
import { MODULES } from '@/lib/modules';

const SECTIONS = [
  { title: 'Abonnements', slug: 'abonnements', metrics: 'Abonnements actifs, coût mensuel et annuel, prochains renouvellements' },
  { title: 'Revenus et dépenses du mois', slug: 'depenses', metrics: 'Revenus, dépenses fixes et variables, factures à venir, dettes en cours' },
  { title: 'Solde disponible et budget', slug: 'budget', metrics: "Solde estimé, capacité d'épargne restante, prévisions" },
  { title: 'Épargne', slug: 'epargne', metrics: 'Montant épargné, objectifs en cours, progression' },
];

/** Annonce les indicateurs manquants plutôt que d'afficher des zéros trompeurs. */
export function PlannedSections() {
  const pending = SECTIONS.flatMap((section) => {
    const planned = MODULES.find(({ slug }) => slug === section.slug)?.planned;
    return planned ? [{ ...section, version: planned.version }] : [];
  });
  if (pending.length === 0) return null;

  return (
    <section className="mt-10">
      <h2>Prochains indicateurs</h2>
      <ul className="mt-3 divide-y border-y">
        {pending.map(({ title, slug, metrics, version }) => (
          <li key={slug} className="grid gap-x-6 py-3 sm:grid-cols-[3.5rem_16rem_1fr]">
            <span className="text-sm text-muted-foreground">{version}</span>
            <Link href={`/${slug}`} className="font-medium underline-offset-4 hover:underline">
              {title}
            </Link>
            <span className="text-sm text-muted-foreground">{metrics}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
