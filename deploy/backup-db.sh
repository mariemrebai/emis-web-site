#!/usr/bin/env bash
# =============================================================================
#  EMIS — Sauvegarde de la base PostgreSQL
#  Installé dans /usr/local/bin/emis-backup, lancé chaque nuit à 2 h 30 (cron).
#  Lancement manuel :  sudo -u postgres emis-backup
#  Une sauvegarde contient TOUT : offres, candidatures, devis, CV, logos, contenu du site.
# =============================================================================
set -euo pipefail

DIR=/var/backups/emis
KEEP_DAYS=14
FILE="$DIR/emis-$(date +%F_%H%M).dump"

mkdir -p "$DIR"
pg_dump --format=custom --dbname=emis --file="$FILE.tmp"
mv "$FILE.tmp" "$FILE"
find "$DIR" -name 'emis-*.dump' -mtime +"$KEEP_DAYS" -delete

echo "Sauvegarde créée : $FILE ($(du -h "$FILE" | cut -f1))"
