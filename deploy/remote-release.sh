#!/usr/bin/env bash
# =============================================================================
#  EMIS — Partie « VPS » de deploy.sh (ne pas lancer à la main).
#  Installe la version envoyée dans /opt/emis/releases/<version>, bascule
#  /opt/emis/app dessus, redémarre, vérifie, et revient en arrière si besoin.
# =============================================================================
set -euo pipefail

RELEASE="$1"
BASE=/opt/emis
DIR="$BASE/releases/$RELEASE"
PKG="/tmp/emis-$RELEASE.tgz"
KEEP=3   # nombre de versions gardées (pour revenir en arrière)

SUDO=""; [[ $EUID -ne 0 ]] && SUDO="sudo"

PREVIOUS=$(readlink -f "$BASE/app" 2>/dev/null || true)

$SUDO mkdir -p "$DIR"
$SUDO tar -xzf "$PKG" -C "$DIR"
$SUDO rm -f "$PKG"
$SUDO chown -R emis:emis "$DIR"

echo "    Installation des dépendances du serveur…"
sudo -u emis bash -c "cd '$DIR' && HOME='$BASE' npm ci --omit=dev --no-audit --no-fund --loglevel=error"

$SUDO ln -sfn "$DIR" "$BASE/app"
$SUDO systemctl restart emis

# Vérification : le site doit répondre dans les 20 secondes
for _ in $(seq 1 20); do
  if curl -fsS -o /dev/null http://127.0.0.1:3000/api/site; then
    echo "    ✔ Le site répond."
    # Nettoyage : on garde les $KEEP dernières versions
    ls -1dt "$BASE"/releases/*/ | tail -n +$((KEEP + 1)) | xargs -r $SUDO rm -rf
    exit 0
  fi
  sleep 1
done

echo "    ✖ Le site ne répond pas. Dernières lignes du journal :"
$SUDO journalctl -u emis -n 30 --no-pager || true
if [[ -n "$PREVIOUS" && -d "$PREVIOUS" ]]; then
  echo "    ↩ Retour à la version précédente : $(basename "$PREVIOUS")"
  $SUDO ln -sfn "$PREVIOUS" "$BASE/app"
  $SUDO systemctl restart emis
fi
exit 1
