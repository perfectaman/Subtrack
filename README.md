# SubTrack

Gestionnaire personnel d'abonnements et de finances, hébergé chez soi. Une instance, un compte, aucune dépendance à un service en ligne.

## État du projet

| Version | Contenu | État |
| --- | --- | --- |
| V0.1 | Socle, authentification, dashboard, interface | Terminé |
| V0.2 | Abonnements, paiements confirmés, prévisions, export | Terminé |
| V0.3 | Revenus et dépenses | Terminé |
| V0.4 | Budget, prévisions, abonnements à venir, analyses | À faire |
| V0.5 | Objectifs d'épargne | À faire |
| V0.6 | Connexion bancaire | À faire |
| V0.7 | Centre de résiliation | À faire |
| V0.8 | Notifications | À faire |
| V1.0 | Audit de sécurité, chiffrement des sauvegardes, suppression du compte | À faire |

Les modules à faire apparaissent dans le menu avec leur version. Ils n'affichent aucune donnée fictive.

## Démarrage rapide

Il faut Docker avec Compose v2.

```bash
cp .env.example .env
openssl rand -hex 24          # à coller après POSTGRES_PASSWORD= dans .env
docker compose up --build -d
```

Ouvrez ensuite <http://localhost:3000> et créez votre compte tout de suite : la première personne qui ouvre l'application en devient propriétaire.

La suite est dans le [guide d'installation](docs/installation.md) : accès depuis le téléphone, HTTPS, sauvegardes, mises à jour.

## Principes

- **Réel et prévu sont séparés.** Une échéance reste une prévision jusqu'à ce que vous confirmiez le montant réellement prélevé.
- **Une annulation exige une preuve.** Le statut « Annulé » demande la date de confirmation du fournisseur.
- **Un montant brut n'est jamais traité comme un montant net.** SubTrack ne calcule pas l'impôt : il attend la première somme réellement reçue.
- **Les devises ne sont pas converties.** Chaque devise a son propre total, car aucun taux de change n'est connu de l'application.
- **Aucun numéro de carte.** Le champ « Repère » refuse les suites de huit chiffres ou plus.

## Documentation

- [Installation](docs/installation.md)
- [Accès depuis l'iPhone](docs/acces-iphone.md)
- [Configuration](docs/configuration.md)
- [Architecture](docs/architecture.md)
- [Développement et tests](docs/developpement.md)
- [Description OpenAPI de l'API](docs/openapi.json)
- [Contribuer](CONTRIBUTING.md) et [signaler une faille](SECURITY.md)

Technologies : Next.js, React, Tailwind CSS, composants au format shadcn/ui, Recharts, NestJS, Prisma, PostgreSQL, Docker.

Licence [MIT](LICENSE).
