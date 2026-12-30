# Journal des versions

## 0.9.1

- Cartes de crédit : solde, limite, taux, paiement minimum, échéance, part de la limite utilisée et paiements enregistrés. Jamais de numéro de carte.
- Une dépense ou un abonnement peut être lié à une carte : l'achat augmente son solde, et le compte ne baisse qu'au paiement.
- Paiements de cartes comptés dans les échéances, le solde prévu et la capacité d'épargne.
- Sécurité financière : autonomie sans salaire en jours et en mois, selon trois scénarios, avec le détail du calcul et un simulateur.
- Dépenses essentielles ou facultatives, revenus qui continueraient, autres comptes et espèces.
- Fonds d'urgence : paliers de 1 à 12 mois de dépenses essentielles, versement conseillé et date estimée.
- Dashboard : autonomie, fonds d'urgence, dettes de cartes et crédit utilisé.
- Export JSON en version 5 : cartes, paiements, autres comptes et réglages compris.

## 0.5.0

- Épargne : objectifs avec montant cible, date limite, versement mensuel et progression.
- Versements et retraits enregistrés par objectif, retirés du solde estimé ou rendus à celui-ci.
- Montant à mettre de côté par mois et par semaine pour tenir une date, et date estimée au rythme prévu.
- Versements prévus comptés dans le solde prévu, avec un avertissement s'ils dépassent la capacité d'épargne.
- Dashboard : montant épargné, épargne du mois, capacité restante et objectifs en cours.
- Export JSON en version 4 : objectifs et versements compris.

## 0.4.0

- Budget : limites mensuelles par catégorie, avec dépassements réels et prévus.
- Solde du compte relevé à la main, puis estimé d'après les mouvements enregistrés.
- Prévisions sur 12 mois : revenus, dépenses, solde de fin de mois, jour le plus bas et capacité d'épargne.
- Abonnements à venir : simulation d'un ou plusieurs engagements, puis passage aux abonnements ou aux dépenses.
- Analyses : réponses calculées sur les données enregistrées et historique de six mois.
- Les limites de budget comptent dans « Encore prévu » et dans les prévisions, au rythme des jours restants pour le mois en cours.
- Export JSON en version 3 : limites, solde et engagements compris.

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
