# Journal des versions

## 0.3.1

- Accès privé depuis un téléphone avec Tailscale : `activer-iphone.cmd` et guide.
- SubTrack s'installe sur l'écran d'accueil d'un téléphone.

## 0.3.0

- Revenus récurrents et ponctuels, montants nets ou bruts, horaires variables.
- Dépenses fixes, variables, récurrentes et ponctuelles, par mois et par catégorie. Les abonnements payés y sont inclus.
- Dashboard : revenus, dépenses et différence du mois, réel et prévu.
- La première sauvegarde attend la création de la base, et `demarrer.cmd` sauvegarde avant une mise à jour.

## 0.2.1

- Le démarrage de l'API ne contacte plus le registre npm : il fonctionne sans Internet.
- La rotation des sauvegardes ne dépend plus d'une option absente de certaines versions de BusyBox.
- Une suppression ne déclenche plus de requête vers l'abonnement supprimé.

## 0.2.0

- Abonnements : ajout, modification, archivage, suppression, recherche et filtre.
- Paiements confirmés, échéances à confirmer ou à passer.
- Dashboard : coûts, 30 prochains jours, prévision sur 12 mois, coût par catégorie.
- Export JSON des données.
- Docker Compose, sauvegardes quotidiennes, restauration et documentation.

## 0.1.0

- Socle Next.js, NestJS, Prisma et PostgreSQL.
- Compte unique, sessions et changement de mot de passe.
- Interface responsive et navigation.
