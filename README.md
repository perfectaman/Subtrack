# SubTrack

Application web personnelle pour suivre ses abonnements, ses revenus, ses dépenses, son budget, son épargne et ses cartes de crédit. Elle tourne chez soi avec Docker : une instance, un seul compte, aucune dépendance à un service en ligne.

![Dashboard avec des données fictives](docs/images/dashboard.png)

- [Installer SubTrack](#installer-subtrack)
- [Ouvrir SubTrack sur son téléphone](#ouvrir-subtrack-sur-son-téléphone)
- [Travailler sur le code](#travailler-sur-le-code)
- [Proposer un changement](#proposer-un-changement)
- [État du projet](#état-du-projet)

## Installer SubTrack

Il faut [Git](https://git-scm.com/downloads) et [Docker Desktop](https://docs.docker.com/get-docker/), ouvert et démarré.

```bash
git clone https://github.com/perfectaman/Subtrack.git subtrack
cd subtrack
```

Créez ensuite le fichier `.env`, qui contient le mot de passe de la base de données.

**Windows (PowerShell)**

```powershell
Copy-Item .env.example .env
$mdp = [guid]::NewGuid().ToString('N')
(Get-Content .env) -replace '^POSTGRES_PASSWORD=.*', "POSTGRES_PASSWORD=$mdp" | Set-Content .env
```

Double-cliquez ensuite sur `demarrer.cmd`.

**macOS ou Linux**

```bash
cp .env.example .env
openssl rand -hex 24          # à coller après POSTGRES_PASSWORD= dans .env
docker compose up --build -d
```

Ouvrez <http://localhost:3000> et créez votre compte tout de suite : la première personne qui ouvre l'application en devient propriétaire. Le premier démarrage prend plusieurs minutes.

Chaque installation a sa propre base. Cloner le dépôt ne donne accès aux données de personne : `.env` et `backups/` ne sont jamais envoyés sur GitHub.

Pour la suite, voyez le [guide d'installation](docs/installation.md) (sauvegardes, mises à jour, HTTPS).

## Ouvrir SubTrack sur son téléphone

L'ordinateur sert de serveur et [Tailscale](https://tailscale.com) le relie au téléphone par un réseau privé et chiffré. SubTrack n'est pas visible sur Internet et aucun port n'est ouvert sur le routeur.

**Sur l'ordinateur (Windows)**

1. Installez [Tailscale](https://tailscale.com/download/windows) et connectez-vous.
2. Démarrez SubTrack avec `demarrer.cmd`, puis double-cliquez sur `activer-iphone.cmd`.
3. Si un lien s'affiche, ouvrez-le et acceptez d'activer HTTPS.
4. Notez l'adresse affichée, du type `https://nom-du-pc.quelque-chose.ts.net`.

**Sur l'iPhone**

1. Installez Tailscale depuis l'App Store et connectez-vous avec **le même compte**.
2. Acceptez la configuration VPN et activez la connexion.
3. Ouvrez l'adresse dans Safari et connectez-vous à SubTrack.
4. Touchez Partager, puis « Sur l'écran d'accueil ».

L'ordinateur doit rester allumé, sans mise en veille, avec Docker et Tailscale actifs. Le téléphone affiche toujours la version qui tourne sur l'ordinateur : après une mise à jour, il suffit de recharger la page.

Chacun relie son téléphone à sa propre installation. N'utilisez pas `tailscale funnel`, qui rendrait SubTrack public. Les réglages de veille, la perte du téléphone et le retour en arrière sont expliqués dans le [guide complet](docs/acces-iphone.md).

## Travailler sur le code

Il faut en plus [Node.js](https://nodejs.org) 22.18 ou plus récent. Dans ce mode, seule la base de données tourne dans Docker, et le code se recharge à chaque modification.

1. Arrêtez la version Docker si elle tourne, car elle occupe le port 3000 : `docker compose down` (vos données sont conservées).
2. Installez et préparez la base :

   ```bash
   npm ci
   docker compose -f docker-compose.dev.yml up -d
   npm run db:generate
   npm run db:deploy
   ```

3. Lancez l'API, puis l'interface dans un second terminal :

   ```bash
   npm run dev:api    # http://localhost:4000
   npm run dev:web    # http://localhost:3000
   ```

Cette base de développement est séparée de celle de votre installation Docker : utilisez-la avec des données fictives.

### Où se trouve quoi

| Dossier | Contenu |
| --- | --- |
| `apps/web` | Interface : Next.js, React, Tailwind CSS, Recharts |
| `apps/api` | API : NestJS, Prisma, PostgreSQL |
| `apps/api/prisma` | Schéma de la base et migrations |
| `docs` | Guides, architecture et description OpenAPI |

Commencez par [l'architecture](docs/architecture.md), qui explique aussi les choix du projet. Les règles de calcul (prévisions, limites, solde estimé) sont dans [la configuration](docs/configuration.md#calculs).

### Vérifications

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Les tests de l'API sur une vraie base demandent une étape de plus, décrite dans [le guide de développement](docs/developpement.md). GitHub lance toutes ces vérifications à chaque pull request, et démarre aussi l'application complète dans Docker.

## Proposer un changement

1. Partez de `main` à jour : `git switch main`, puis `git pull`.
2. Créez une branche : `git switch -c nom-du-changement`.
3. Faites le changement et ajoutez un test pour toute règle de calcul nouvelle ou corrigée.
4. Lancez les vérifications ci-dessus.
5. Envoyez la branche : `git push -u origin nom-du-changement`.
6. Ouvrez une pull request vers `main` et attendez la relecture avant de fusionner.

Pour un changement important, ouvrez d'abord une issue afin d'en discuter. Les règles du projet sont dans [CONTRIBUTING.md](CONTRIBUTING.md). Ne mettez jamais de vraies données financières dans une issue, une capture ou un test.

## État du projet

| Version | Contenu | État |
| --- | --- | --- |
| V0.1 | Socle, authentification, dashboard, interface | Terminé |
| V0.2 | Abonnements, paiements confirmés, prévisions, export | Terminé |
| V0.3 | Revenus et dépenses | Terminé |
| V0.4 | Budget, prévisions, abonnements à venir, analyses | Terminé |
| V0.5 | Objectifs d'épargne | Terminé |
| V0.9.1 | Cartes de crédit, fonds d'urgence, autonomie sans salaire | Terminé |
| V0.9.2 | Remboursement des dettes, répartition de l'épargne | À faire |
| V0.9.3 | CELI, simulations, historique et rapport | À faire |
| V0.6 | Connexion bancaire | À faire |
| V0.7 | Centre de résiliation | À faire |
| V0.8 | Notifications | À faire |
| V1.0 | Audit de sécurité, chiffrement des sauvegardes, suppression du compte | À faire |

Les modules à faire apparaissent dans le menu avec leur version, sans donnée fictive. La V0.9 a été avancée, son [cahier des charges](docs/v0.9.md) explique le découpage. Le détail des versions est dans le [journal](CHANGELOG.md).

## Principes

- **Réel et prévu sont séparés.** Une échéance reste une prévision jusqu'à ce que vous confirmiez le montant réellement prélevé.
- **Une annulation exige une preuve.** Le statut « Annulé » demande la date de confirmation du fournisseur.
- **Un montant brut n'est jamais traité comme un montant net.** SubTrack ne calcule pas l'impôt : il attend la première somme réellement reçue.
- **Les devises ne sont pas converties.** Aucun taux de change n'est connu de l'application.
- **Épargner n'est pas dépenser.** Un versement quitte le solde du compte, mais ne compte pas dans les dépenses.
- **Le crédit n'est pas une épargne.** Le crédit disponible n'entre jamais dans l'argent disponible ni dans l'autonomie.
- **Aucun numéro de carte.** Les noms et repères de cartes refusent les suites de huit chiffres ou plus.

Pour signaler une faille, suivez [SECURITY.md](SECURITY.md). Licence [MIT](LICENSE).
