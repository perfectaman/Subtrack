#!/bin/sh
# Remplace TOUTES les données actuelles par celles d'une sauvegarde.
#   ./scripts/restore.sh backups/subtrack-AAAAMMJJTHHMMSSZ.dump
set -eu

file="${1:?Indiquez le fichier de sauvegarde à restaurer.}"
[ -f "$file" ] || { echo "Fichier introuvable : $file" >&2; exit 1; }

printf 'Les données actuelles seront remplacées par %s. Tapez « oui » pour continuer : ' "$file"
read -r answer
[ "$answer" = "oui" ] || { echo "Restauration annulée."; exit 1; }

docker compose stop api
# Une seule transaction : en cas d'erreur, la base reste dans son état actuel.
status=0
docker compose exec -T db pg_restore --username subtrack --dbname subtrack \
  --clean --if-exists --no-owner --single-transaction < "$file" || status=$?
docker compose start api

[ "$status" -eq 0 ] || { echo "ÉCHEC : la base n'a pas été modifiée." >&2; exit "$status"; }
echo "Restauration terminée."
