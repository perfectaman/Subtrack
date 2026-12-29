# Installation

## Avec Docker

1. Installez [Docker](https://docs.docker.com/get-docker/) avec Compose v2.
2. Copiez la configuration : `cp .env.example .env`
3. Générez un mot de passe avec `openssl rand -hex 24` et collez-le après `POSTGRES_PASSWORD=`.
4. Démarrez : `docker compose up --build -d`
5. Vérifiez : `docker compose ps` doit afficher `db`, `api` et `web` comme « healthy » ou « running ».
6. Ouvrez <http://localhost:3000> et créez votre compte.

Ne changez pas `POSTGRES_PASSWORD` après le premier démarrage : PostgreSQL ne le lit qu'à la création de la base.

Sous Windows, une fois `.env` rempli, un double-clic sur `demarrer.cmd` fait les étapes 4 à 6.

## Accès depuis le téléphone

Sur le même réseau, ouvrez `http://ADRESSE-DU-SERVEUR:3000`. En HTTP, le mot de passe et les données circulent en clair sur ce réseau.

Pour un accès hors de chez vous, n'ouvrez pas le port 3000 sur Internet. Deux solutions :

- **Réseau privé** (WireGuard, Tailscale) : aucun port n'est exposé publiquement. C'est la solution conseillée, décrite dans [Accès depuis l'iPhone](acces-iphone.md).
- **Proxy inverse HTTPS** (Caddy, Traefik, Nginx) devant `127.0.0.1:3000`. Mettez alors `WEB_BIND=127.0.0.1` et `COOKIE_SECURE=true` dans `.env`, puis relancez `docker compose up -d`.

## Sauvegardes

Le service `backup` crée une sauvegarde à son démarrage, puis chaque jour, dans `backups/`. Il efface celles de plus de 30 jours, seulement après une sauvegarde réussie.

- Voir le résultat : `docker compose logs backup`
- Sauvegarder maintenant : `docker compose run --rm --no-deps --entrypoint sh backup /usr/local/bin/backup.sh`
- Restaurer : `./scripts/restore.sh backups/NOM-DU-FICHIER.dump`

Les fichiers appartiennent à `root` : utilisez `sudo` si l'accès est refusé. **Ils ne sont pas chiffrés** et se trouvent sur le même disque que la base. Copiez-les régulièrement sur un support chiffré, et testez une restauration de temps en temps.

## Mise à jour

```bash
docker compose run --rm --no-deps --entrypoint sh backup /usr/local/bin/backup.sh
git pull
docker compose up --build -d
```

Les migrations de base de données s'appliquent au démarrage de l'API. Sous Windows, `demarrer.cmd` fait la sauvegarde et la mise à jour quand SubTrack est déjà en marche.

## Mot de passe oublié

Il n'y a pas de récupération par courriel. La seule issue est de repartir d'un compte vide, ce qui **efface toutes les données** :

```bash
docker compose exec db psql -U subtrack -c 'DELETE FROM "User"'
```

## Arrêt et désinstallation

- Arrêter en gardant les données : `docker compose down`
- Tout supprimer, base comprise : `docker compose down --volumes`
