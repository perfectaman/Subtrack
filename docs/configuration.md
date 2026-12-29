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
- « Prévu à la fin du mois » : reçu et encore prévu, moins dépensé et encore prévu. Ce n'est pas le solde de votre compte bancaire.
