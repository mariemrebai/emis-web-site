#!/usr/bin/env bash
# =============================================================================
#  EMIS — Restaurer une sauvegarde dans la base PostgreSQL du VPS
#  Installé dans /usr/local/bin/emis-restore.
#
#      emis-restore /var/backups/emis/emis-2026-12-01_0230.dump
#      emis-restore /tmp/emis-pc.dump          (sauvegarde venue de votre PC)
#
#  ⚠ Remplace TOUT le contenu actuel de la base par celui de la sauvegarde.
#    Par précaution, une sauvegarde de l'état actuel est faite juste avant.
# =============================================================================
set -euo pipefail

FILE="${1:-}"
if [[ $EUID -ne 0 ]]; then echo "Lancez en root (ou avec sudo)."; exit 1; fi
if [[ -z "$FILE" || ! -f "$FILE" ]]; then
  echo "Utilisation : emis-restore <fichier.dump>"
  echo "Sauvegardes disponibles :"; ls -1t /var/backups/emis/*.dump 2>/dev/null | head -n 10 || true
  exit 1
fi

read -r -p "Remplacer tout le contenu de la base par « $FILE » ? Tapez OUI : " ANSWER
[[ "$ANSWER" == "OUI" ]] || { echo "Annulé."; exit 1; }

echo "→ Sauvegarde de sécurité de l'état actuel…"
sudo -u postgres /usr/local/bin/emis-backup

echo "→ Arrêt du site…"
systemctl stop emis

# Le fichier doit être lisible par l'utilisateur postgres
TMP=$(mktemp /tmp/emis-restore-XXXXXX.dump)
cp "$FILE" "$TMP"
chown postgres "$TMP"

echo "→ Restauration…"
sudo -u postgres pg_restore --clean --if-exists --no-owner --role=emis --dbname=emis "$TMP"
rm -f "$TMP"

echo "→ Redémarrage du site…"
systemctl start emis
sleep 2
systemctl is-active --quiet emis && echo "✔ Restauration terminée, site redémarré." || { echo "✖ Le site ne redémarre pas : journalctl -u emis -n 50"; exit 1; }
