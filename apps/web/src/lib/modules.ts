import {
  CalendarPlus,
  ChartNoAxesCombined,
  CircleX,
  CreditCard,
  LayoutDashboard,
  Landmark,
  PiggyBank,
  Receipt,
  Scale,
  Settings,
  ShieldCheck,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface PlannedDetails {
  version: string;
  summary: string;
  features: string[];
}

export interface AppModule {
  slug: string;
  label: string;
  icon: LucideIcon;
  /** Présent tant que le module n'est pas développé. */
  planned?: PlannedDetails;
}

export const MODULES: AppModule[] = [
  { slug: '', label: 'Dashboard', icon: LayoutDashboard },
  { slug: 'abonnements', label: 'Abonnements', icon: CreditCard },
  {
    slug: 'resiliation',
    label: 'Centre de résiliation',
    icon: CircleX,
    planned: {
      version: 'V0.7',
      summary: 'Le suivi de chaque résiliation, de la demande à la confirmation du fournisseur.',
      features: [
        'Accès direct à la page de résiliation du fournisseur',
        'Procédure guidée et suivi du statut',
        'Économies réalisées sur les abonnements annulés',
      ],
    },
  },
  { slug: 'revenus', label: 'Revenus', icon: Wallet },
  { slug: 'depenses', label: 'Dépenses', icon: Receipt },
  { slug: 'budget', label: 'Budget', icon: Scale },
  { slug: 'a-venir', label: 'Abonnements à venir', icon: CalendarPlus },
  { slug: 'epargne', label: 'Épargne', icon: PiggyBank },
  { slug: 'cartes', label: 'Cartes de crédit', icon: Landmark },
  { slug: 'securite', label: 'Sécurité financière', icon: ShieldCheck },
  { slug: 'analyses', label: 'Analyses', icon: ChartNoAxesCombined },
  { slug: 'parametres', label: 'Paramètres', icon: Settings },
];

export const PLANNED_MODULES = MODULES.filter((module) => module.planned);
