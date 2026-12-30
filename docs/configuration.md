# Configuration

Toutes les valeurs se trouvent dans `.env`, à la racine. L'API refuse de démarrer si une valeur est invalide.

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | aucun | Obligatoire avec Docker. Lettres et chiffres seulement. |
| `WEB_BIND` | `0.0.0.0` | Adresse d'écoute. `127.0.0.1` limite l'accès au serveur lui-même. |
| `WEB_PORT` | `3000` | Port de l'interface. |
| `COOKIE_SECURE` | `false` | `true` en HTTPS. En HTTP, `true` empêche la connexion. |
| `APP_TIMEZONE` | `America/Moncton` | Fuseau qui détermine la date du jour. |
| `API_DOCS` | `false` | Documentation interactive à `/api/docs`. |
| `BACKUP_KEEP_DAYS` | `30` | Durée de conservation des sauvegardes. |
| `BACKUP_INTERVAL_SECONDS` | `86400` | Intervalle entre deux sauvegardes. |
| `DATABASE_URL` | aucun | Développement seulement. Compose construit la sienne. |
| `API_PORT` | `4000` | Développement seulement. |

`API_INTERNAL_URL` est un argument de construction de l'image web (défaut : `http://api:4000`). Le modifier demande de reconstruire l'image.

## Calculs

- Coût annuel : prix multiplié par 12 mois, 52 semaines ou 365 jours, divisé par l'intervalle. Le coût mensuel en est le douzième.
- Un prélèvement du 31 tombe le dernier jour des mois plus courts, puis revient au 31.
- Le coût mensuel ne compte que les abonnements actifs. Les prévisions ajoutent les abonnements à venir. Les abonnements suspendus, annulés ou archivés sont exclus des deux.
- Les dépenses du mois additionnent les dépenses saisies, les dépenses récurrentes confirmées et les paiements d'abonnements confirmés, même archivés depuis.
- « Encore prévu » compte les échéances du mois qui ne sont pas confirmées.
- Un revenu net à montant fixe est estimé d'après le montant déclaré. Un revenu à horaires variables, ou déclaré en brut, est estimé d'après la moyenne des six dernières sommes reçues.
- Un revenu brut sans aucune somme reçue est exclu des estimations nettes et signalé.
- « Encore prévu » ajoute aux échéances une estimation tirée des limites de budget : ce qui reste de la limite, sans dépasser la part du mois encore à venir (nombre de jours restants, jour courant compris, sur le nombre de jours du mois). Une échéance déjà prévue dans la catégorie est déduite du reste.
- « Prévu à la fin du mois » : reçu et encore prévu, moins dépensé et encore prévu. Ce n'est pas le solde de votre compte bancaire.

## Budget et simulation

Tout est en dollars canadiens. Les autres devises sont exclues et signalées à l'écran.

- **Solde estimé** : solde relevé, plus les revenus et moins les dépenses datés après le relevé. Le jour du relevé, seuls comptent les mouvements saisis après lui.
- **Carte de crédit** : un achat est retiré du solde à sa date, et non au paiement de la carte.
- **Capacité d'épargne** : revenus moins dépenses prévus, en moyenne sur les 12 prochains mois complets. Elle n'est affichée que si un revenu net récurrent est connu.
- **Solde le plus bas** : suivi jour par jour. Le même jour, les sorties passent avant les rentrées. Les dépenses estimées d'après les limites sont placées en fin de mois.
- **Échéances non confirmées** : celles du mois en cours restent prévues, celles des mois précédents sont ignorées. Confirmez-les pour garder un solde juste.
- **Simulation** : compare les prévisions avec et sans les engagements cochés. Une date passée est ramenée à aujourd'hui, ou à la prochaine échéance si l'engagement est récurrent.
- **Engagement décidé** : récurrent, il devient un abonnement ou une dépense récurrente. Unique, il reste une prévision jusqu'à la confirmation du montant réel.
- **Catégories en hausse** : dernier mois complet comparé à la moyenne des trois mois précédents, seulement si ces quatre mois contiennent des dépenses.

## Épargne

- **Montant épargné** : épargne de départ, plus les versements, moins les retraits enregistrés. Il ne peut pas être négatif.
- **Effet sur le compte** : un versement est retiré du solde estimé, un retrait y revient. L'épargne de départ n'y change rien. Relevez donc le solde du compte courant sans l'épargne.
- **Montant par mois** : ce qui manque, réparti sur les fins de mois d'ici la date limite, mois en cours compris. Ce qui est déjà versé ce mois-ci fait partie du versement du mois.
- **Montant par semaine** : ce qui manque, réparti sur les semaines entières restantes. Les deux montants sont arrondis au cent supérieur.
- **Date estimée** : fin du mois du dernier versement au rythme prévu, sans intérêts.
- **Prévisions** : les versements prévus sont placés en fin de mois et s'arrêtent quand l'objectif est atteint ou terminé.
- **Capacité restante** : capacité d'épargne moins les versements mensuels prévus.
