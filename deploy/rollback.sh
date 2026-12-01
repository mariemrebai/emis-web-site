#!/usr/bin/env bash
# =============================================================================
#  EMIS — Revenir à la version précédente du site (sans toucher aux données)
#
#  Depuis votre PC (Git Bash) :   ssh root@IP-DU-VPS 'bash -s' < deploy/rollback.sh
#  Ou directement sur le VPS  :   bash rollback.sh
# =============================================================================
set -euo pipefail

BASE=/opt/emis
SUDO=""; [[ $EUID -ne 0 ]] && SUDO="sudo"

CURRENT=$(readlink -f "$BASE/app")
PREVIOUS=$(ls -1dt "$BASE"/releases/*/ | sed 's:/$::' | grep -vx "$CURRENT" | head -n 1 || true)

if [[ -z "$PREVIOUS" ]]; then
  echo "Aucune version précédente disponible."
  exit 1
fi

echo "Version actuelle   : $(basename "$CURRENT")"
echo "Retour à la version: $(basename "$PREVIOUS")"
$SUDO ln -sfn "$PREVIOUS" "$BASE/app"
$SUDO systemctl restart emis
sleep 2
$SUDO systemctl is-active --quiet emis && echo "✔ Fait." || echo "✖ Problème : journalctl -u emis -n 50"
