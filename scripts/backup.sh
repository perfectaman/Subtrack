#!/bin/sh
# Sauvegarde PostgreSQL. Connexion par les variables PG* habituelles.
#   backup.sh          une sauvegarde
#   backup.sh --loop   une sauvegarde toutes les BACKUP_INTERVAL_SECONDS
set -eu
umask 077

dir="${BACKUP_DIR:-./backups}"
keep_days="${BACKUP_KEEP_DAYS:-30}"

backup() {
  target="$dir/subtrack-$(date -u +%Y%m%dT%H%M%SZ).dump"
  # Fichier temporaire : une sauvegarde interrompue ne passe jamais pour une bonne.
  if pg_dump --format=custom --no-owner --file="$target.partial" && mv "$target.partial" "$target"; then
    echo "Sauvegarde créée : $target"
    # La rotation n'a lieu qu'après un succès : une panne n'efface pas les anciennes.
    find "$dir" -name 'subtrack-*.dump' -mtime "+$keep_days" -exec rm -f {} +
  else
    rm -f "$target.partial"
    echo "ÉCHEC de la sauvegarde" >&2
    return 1
  fi
}

mkdir -p "$dir"
if [ "${1:-}" = "--loop" ]; then
  trap 'exit 0' TERM INT
  while true; do
    backup || true
    sleep "${BACKUP_INTERVAL_SECONDS:-86400}" &
    wait $!
  done
fi
backup
