#!/usr/bin/env bash
# =============================================================================
#  EMIS — Envoyer le site sur le VPS (première fois ET chaque mise à jour)
#
#  Depuis votre PC, dans Git Bash, à la racine du projet :
#      bash deploy/deploy.sh root@51.68.12.34
#
#  Ce que fait le script :
#    1. compile le site (npm run build) sur votre PC ;
#    2. prépare un paquet (site compilé + serveur, sans .env ni données) ;
#    3. l'envoie sur le VPS et l'installe dans une nouvelle version ;
#    4. redémarre le site et vérifie qu'il répond ;
#       en cas de problème, l'ancienne version est remise automatiquement.
# =============================================================================
set -euo pipefail

TARGET="${1:-}"
if [[ -z "$TARGET" ]]; then
  echo "Utilisation : bash deploy/deploy.sh root@ADRESSE-IP-DU-VPS"
  exit 1
fi

cd "$(dirname "$0")/.."
RELEASE=$(date +%Y%m%d-%H%M%S)
PKG="$(mktemp -d)/emis-$RELEASE.tgz"

echo "==> 1/4  Compilation du site"
npm run build

echo "==> 2/4  Préparation du paquet $RELEASE"
tar -czf "$PKG" \
  package.json package-lock.json \
  server/*.js server/seed.json \
  dist/emis-site/browser
echo "    $(du -h "$PKG" | cut -f1)"

echo "==> 3/4  Envoi vers $TARGET"
scp -q "$PKG" "$TARGET:/tmp/emis-$RELEASE.tgz"
rm -f "$PKG"

echo "==> 4/4  Installation et redémarrage sur le VPS"
ssh "$TARGET" "bash -s -- $RELEASE" < deploy/remote-release.sh

echo
echo "✔ Mise en ligne terminée (version $RELEASE)."
