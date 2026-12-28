import {
  CalendarPlus,
  ChartNoAxesCombined,
  CircleX,
  CreditCard,
  LayoutDashboard,
  PiggyBank,
  Receipt,
  Scale,
  Settings,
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
  {
    slug: 'abonnements',
    label: 'Abonnements',
    icon: CreditCard,
    planned: {
      version: 'V0.2',
      summary: 'Tous vos abonnements au même endroit, avec leur coût réel et leurs échéances.',
      features: [
        'Ajout, modification, archivage et suppression',
        'Historique des paiements confirmés',
        'Totaux mensuels, annuels et par catégorie',
      ],
    },
  },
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
  {
    slug: 'revenus',
    label: 'Revenus',
    icon: Wallet,
    planned: {
      version: 'V0.3',
      summary: 'Votre salaire et vos autres revenus, avec une estimation mensuelle et annuelle.',
      features: [
        'Salaire hebdomadaire, bihebdomadaire, mensuel ou à horaires variables',
        'Montants nets ou bruts',
        'Historique des sommes reçues',
      ],
    },
  },
  {
    slug: 'depenses',
    label: 'Dépenses',
    icon: Receipt,
    planned: {
      version: 'V0.3',
      summary: 'Vos dépenses fixes, variables, ponctuelles et récurrentes.',
      features: ['Saisie par catégorie et moyen de paiement', 'Dépenses récurrentes', 'Suivi mensuel'],
    },
  },
  {
    slug: 'budget',
    label: 'Budget',
    icon: Scale,
    planned: {
      version: 'V0.4',
      summary: 'Ce qui reste après vos dépenses, ce mois-ci et les suivants.',
      features: ['Limites par catégorie', 'Prévisions de trésorerie', 'Dépassements de budget'],
    },
  },
  {
    slug: 'a-venir',
    label: 'Abonnements à venir',
    icon: CalendarPlus,
    planned: {
      version: 'V0.4',
      summary: "L'effet d'un nouvel engagement sur votre budget, avant de vous engager.",
      features: [
        'Factures, achats et abonnements planifiés',
        "Simulation sur le budget disponible et la capacité d'épargne",
      ],
    },
  },
  {
    slug: 'epargne',
    label: 'Épargne',
    icon: PiggyBank,
    planned: {
      version: 'V0.5',
      summary: "Vos objectifs d'épargne et le rythme nécessaire pour les atteindre.",
      features: ['Objectifs avec montant cible et date limite', 'Contribution par semaine ou par mois', 'Projections'],
    },
  },
  {
    slug: 'analyses',
    label: 'Analyses',
    icon: ChartNoAxesCombined,
    planned: {
      version: 'V0.4',
      summary: 'Des réponses calculées à partir de vos données enregistrées.',
      features: ['Comparaison des revenus et des dépenses', 'Dépenses à réduire', 'Prévisions distinguées du réel'],
    },
  },
  { slug: 'parametres', label: 'Paramètres', icon: Settings },
];

export const PLANNED_MODULES = MODULES.filter((module) => module.planned);
