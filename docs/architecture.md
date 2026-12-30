# Architecture

```mermaid
flowchart LR
  B[Navigateur] -->|port 3000| W[web : Next.js]
  W -->|/api, réseau interne| A[api : NestJS]
  A --> D[(PostgreSQL)]
  K[backup] --> D
  K --> F[/backups/]
```

Le navigateur ne parle qu'à `web`, qui relaie `/api` vers `api`. Une seule origine suffit : pas de CORS et cookie strictement limité au site. `api` et `db` ne publient aucun port.

## Organisation

| Dossier | Contenu |
| --- | --- |
| `apps/api/src/auth` | Compte unique, sessions, garde globale |
| `apps/api/src/subscriptions` | Abonnements et paiements |
| `apps/api/src/incomes` | Revenus récurrents, sommes reçues et estimation |
| `apps/api/src/expenses` | Dépenses récurrentes et réelles, abonnements compris |
| `apps/api/src/planning` | Tout ce qui est prévu : échéances, limites, solde estimé et projection. `plan.ts` ne contient que des fonctions pures |
| `apps/api/src/budget` | Limites par catégorie, solde et prévisions |
| `apps/api/src/commitments` | Engagements à l'étude, simulation et décision |
| `apps/api/src/savings` | Objectifs, versements et dates estimées. `goal-outlook.ts` ne contient que des fonctions pures |
| `apps/api/src/cards` | Cartes de crédit, soldes et paiements |
| `apps/api/src/safety` | Dépenses essentielles, liquidités, fonds d'urgence et autonomie. `autonomy.ts` ne contient que des fonctions pures |
| `apps/api/src/analysis` | Historique, hausses et factures irrégulières |
| `apps/api/src/dashboard` | Indicateurs et prévisions |
| `apps/api/src/common` | Dates, montants, récurrence, confirmation d'échéance et validations partagées |
| `apps/api/prisma` | Schéma et migrations |
| `apps/web/src/app` | Routes |
| `apps/web/src/components` | Interface, `ui/` pour les composants de base |
| `apps/web/src/lib/modules.ts` | Menu et modules prévus |

Pour livrer un module prévu : créer sa route dans `app/(app)`, puis retirer son champ `planned` dans `modules.ts`. La page d'attente disparaît d'elle-même.

## Décisions

- **Montants** : `DECIMAL(10,2)` en base, texte dans l'API, calculs avec `Prisma.Decimal`. Aucun nombre à virgule flottante côté serveur.
- **Dates** : une échéance est une date civile (`DATE`, `AAAA-MM-JJ`), sans heure ni fuseau.
- **Échéances** : toujours calculées depuis `anchorDate`, pour ne pas dériver après un mois court.
- **Confirmation d'une échéance** : le client renvoie la date affichée. La mise à jour est conditionnelle, donc un double clic ne crée qu'un paiement.
- **Prévision et réel** : deux tables distinctes (`RecurringExpense` et `Expense`, `IncomeSource` et `IncomeReceipt`). Supprimer une récurrence garde l'historique réel.
- **Abonnements dans les dépenses** : leurs paiements sont ajoutés à la lecture, sans être copiés.
- **Une seule source pour le prévu** : `PlanningService` alimente le dashboard, les dépenses, le budget et la simulation, pour que deux écrans ne donnent jamais deux chiffres différents.
- **Épargne distincte des dépenses** : un versement est un transfert. Il modifie le solde, jamais les totaux de dépenses ni la capacité d'épargne.
- **Paiement de carte** : c'est un transfert, comme un versement d'épargne. L'achat est la dépense, le paiement règle la dette. `cardId` sur l'achat évite de le compter deux fois.
- **Fonds d'urgence** : ce sont les objectifs d'épargne de type `EMERGENCY`, sans modèle distinct.
- **Autonomie** : recalculée à chaque lecture. Seuls les choix de l'utilisateur sont enregistrés.
- **Engagement récurrent décidé** : il est converti en abonnement ou en dépense récurrente, puis supprimé, pour n'exister qu'à un endroit.
- **Modification par `PUT`** : le formulaire envoie toujours l'objet entier, ce qui garde les règles entre champs au même endroit.
- **Prisma 7** : Prisma 8 change en profondeur les API et les migrations. La migration sera évaluée séparément.

## Sécurité

| Mesure | Mise en œuvre |
| --- | --- |
| Mot de passe | scrypt (N = 2^17, r = 8, p = 1), 12 caractères au moins |
| Session | Jeton aléatoire de 256 bits, 30 jours, seule l'empreinte SHA-256 est en base |
| Cookie | `HttpOnly`, `SameSite=Strict`, `Secure` si `COOKIE_SECURE=true` |
| CSRF | En-tête `x-subtrack-client` exigé pour toute modification |
| Accès | Toute route est protégée, sauf `@Public()` |
| Force brute | 10 essais par minute sur les routes sensibles |
| Validation | Champs inconnus refusés, URL limitées à `http` et `https` |
| En-têtes | CSP, `nosniff`, `frame-ancestors 'none'`, aucune ressource externe |

Limites actuelles :

- La base et les sauvegardes ne sont pas chiffrées par l'application. Utilisez un disque chiffré.
- La CSP autorise les scripts en ligne dont Next.js a besoin.
- La limite d'essais est globale, car l'API ne voit que l'adresse de `web`.
- Il n'y a ni double authentification ni récupération de mot de passe.
