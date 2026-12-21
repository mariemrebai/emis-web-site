#!/usr/bin/env bash
# =============================================================================
#  EMIS — Installation initiale du VPS (Ubuntu 22.04 ou 24.04)
#
#  À lancer UNE fois, en root, sur le VPS :
#      bash /root/deploy/install-vps.sh emis.tn contact@exemple.tn
#        1er paramètre : le nom de domaine (sans www)
#        2e paramètre  : un email (avertissements du certificat HTTPS)
#
#  Peut être relancé sans danger : ce qui existe déjà n'est pas écrasé.
#  Installe : Node.js 22, PostgreSQL, Nginx, HTTPS (Let's Encrypt), pare-feu,
#             mises à jour de sécurité automatiques, sauvegarde nocturne.
# =============================================================================
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
HERE="$(cd "$(dirname "$0")" && pwd)"
APP_USER=emis
BASE=/opt/emis
ENV_DIR=/etc/emis
ENV_FILE=$ENV_DIR/emis.env
BACKUP_DIR=/var/backups/emis

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m    ✔ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m    ⚠ %s\033[0m\n' "$*"; }

if [[ $EUID -ne 0 ]]; then echo "Lancez ce script en root (ou avec sudo)."; exit 1; fi
if [[ -z "$DOMAIN" || -z "$EMAIL" ]]; then
  echo "Utilisation : bash install-vps.sh <domaine> <email>"
  echo "Exemple     : bash install-vps.sh emis.tn contact@exemple.tn"
  exit 1
fi
DOMAIN="${DOMAIN#www.}"   # on travaille avec le domaine sans www
export DEBIAN_FRONTEND=noninteractive

# -----------------------------------------------------------------------------
step "1/9  Mise à jour du système et paquets de base"
apt-get update -y
apt-get upgrade -y
apt-get install -y curl ca-certificates gnupg openssl ufw nginx \
  postgresql postgresql-contrib certbot python3-certbot-nginx unattended-upgrades
ok "Paquets installés"

# -----------------------------------------------------------------------------
step "2/9  Node.js 22 (version LTS)"
if ! node -v 2>/dev/null | grep -q '^v22\.'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
ok "Node.js $(node -v), npm $(npm -v)"

# -----------------------------------------------------------------------------
step "3/9  Mémoire d'appoint (swap) si le VPS a peu de RAM"
RAM_MB=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
if [[ $RAM_MB -lt 3000 ]] && ! swapon --show | grep -q .; then
  fallocate -l 1G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  ok "Swap de 1 Go ajouté (RAM : ${RAM_MB} Mo)"
else
  ok "Rien à faire (RAM : ${RAM_MB} Mo)"
fi

# -----------------------------------------------------------------------------
step "4/9  Utilisateur système « $APP_USER » et dossiers"
if ! id -u "$APP_USER" >/dev/null 2>&1; then
  useradd --system --home-dir "$BASE" --shell /usr/sbin/nologin "$APP_USER"
fi
mkdir -p "$BASE/releases"
chown -R "$APP_USER:$APP_USER" "$BASE"
chmod 755 "$BASE"
ok "Application installée dans $BASE (versions dans $BASE/releases)"

# -----------------------------------------------------------------------------
step "5/9  PostgreSQL : base « emis » en UTF-8"
systemctl enable --now postgresql >/dev/null
DB_PASS=""
if [[ ! -f "$ENV_FILE" ]]; then
  DB_PASS=$(openssl rand -hex 24)
  if sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = 'emis'" | grep -q 1; then
    sudo -u postgres psql -qc "ALTER ROLE emis WITH LOGIN PASSWORD '$DB_PASS'"
  else
    sudo -u postgres psql -qc "CREATE ROLE emis WITH LOGIN PASSWORD '$DB_PASS'"
  fi
fi
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'emis'" | grep -q 1; then
  sudo -u postgres createdb --owner=emis --encoding=UTF8 --template=template0 --locale=C.UTF-8 emis
fi
ok "Base prête (accessible uniquement depuis le VPS lui-même)"

# -----------------------------------------------------------------------------
step "6/9  Fichier de configuration $ENV_FILE"
ADMIN_PASS=""
if [[ -f "$ENV_FILE" ]]; then
  ok "Déjà présent : conservé tel quel"
else
  ADMIN_PASS=$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-20)
  mkdir -p "$ENV_DIR"
  cat > "$ENV_FILE" <<EOF
# Configuration du site EMIS en production.
# Après une modification : systemctl restart emis
NODE_ENV=production
HOST=127.0.0.1
PORT=3000

DATABASE_URL=postgres://emis:${DB_PASS}@localhost:5432/emis
DATABASE_SSL=false

ADMIN_USER=admin
ADMIN_PASSWORD=${ADMIN_PASS}
SESSION_SECRET=$(openssl rand -hex 48)
SESSION_HOURS=8

NOTIFY_DEVIS=https://formsubmit.co/ajax/direction.emis@gmail.com
NOTIFY_RECRUTEMENT=https://formsubmit.co/ajax/emis-stageetrecrutement@gmail.com
EOF
  chown root:"$APP_USER" "$ENV_DIR" "$ENV_FILE"
  chmod 750 "$ENV_DIR"
  chmod 640 "$ENV_FILE"
  ok "Créé (mots de passe générés aléatoirement)"
fi

# -----------------------------------------------------------------------------
step "7/9  Service systemd « emis » (démarrage auto, redémarrage en cas de panne)"
install -m 644 "$HERE/emis.service" /etc/systemd/system/emis.service
systemctl daemon-reload
systemctl enable emis >/dev/null
ok "Service activé (il démarrera au premier envoi du site avec deploy.sh)"

# -----------------------------------------------------------------------------
step "8/9  Nginx, pare-feu et mises à jour automatiques"
# Adresses autorisées pour l'espace admin : créé une seule fois, jamais écrasé ensuite
if [[ ! -f /etc/nginx/emis-admin-access.conf ]]; then
  cat > /etc/nginx/emis-admin-access.conf <<'EOF'
# Qui peut ouvrir l'espace admin (/admin) ?
# Pour le réserver au bureau : remplacez « allow all; » par
#     allow 102.173.144.160;   # adresse publique du bureau
#     deny all;
# puis : nginx -t && systemctl reload nginx
allow all;
EOF
fi
sed "s/__DOMAIN__/$DOMAIN/g" "$HERE/nginx-emis.conf" > /etc/nginx/sites-available/emis
ln -sfn /etc/nginx/sites-available/emis /etc/nginx/sites-enabled/emis
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx
ok "Nginx configuré pour $DOMAIN et www.$DOMAIN"

ufw allow OpenSSH >/dev/null
ufw allow 'Nginx Full' >/dev/null
ufw --force enable >/dev/null
ok "Pare-feu actif : seuls SSH (22), HTTP (80) et HTTPS (443) sont ouverts"

dpkg-reconfigure -f noninteractive unattended-upgrades >/dev/null 2>&1 || true
ok "Mises à jour de sécurité automatiques activées"

# Sauvegarde chaque nuit à 2 h 30
install -m 755 "$HERE/backup-db.sh" /usr/local/bin/emis-backup
install -m 755 "$HERE/restore-db.sh" /usr/local/bin/emis-restore
install -d -m 700 -o postgres -g postgres "$BACKUP_DIR"
echo "30 2 * * * postgres /usr/local/bin/emis-backup" > /etc/cron.d/emis-backup
chmod 644 /etc/cron.d/emis-backup
ok "Sauvegarde nocturne dans $BACKUP_DIR (14 jours conservés)"

# -----------------------------------------------------------------------------
step "9/9  Certificat HTTPS (Let's Encrypt)"
if certbot --nginx --non-interactive --agree-tos -m "$EMAIL" --redirect -d "$DOMAIN" -d "www.$DOMAIN"; then
  ok "HTTPS actif pour $DOMAIN et www.$DOMAIN (renouvelé automatiquement)"
elif certbot --nginx --non-interactive --agree-tos -m "$EMAIL" --redirect -d "$DOMAIN"; then
  ok "HTTPS actif pour $DOMAIN"
  warn "www.$DOMAIN ne pointe pas encore vers ce VPS : relancez plus tard"
  warn "  certbot --nginx -d $DOMAIN -d www.$DOMAIN"
else
  warn "Certificat non obtenu : le domaine ne pointe sans doute pas encore vers ce VPS."
  warn "Quand le DNS sera à jour, lancez :"
  warn "  certbot --nginx --redirect -m $EMAIL -d $DOMAIN -d www.$DOMAIN"
fi

# -----------------------------------------------------------------------------
printf '\n\033[1;32m================ Installation terminée ================\033[0m\n'
if [[ -n "$ADMIN_PASS" ]]; then
  echo "  Identifiants de l'espace admin (NOTEZ-LES maintenant) :"
  echo "     identifiant  : admin"
  echo "     mot de passe : $ADMIN_PASS"
  echo "  (modifiables dans $ENV_FILE, puis : systemctl restart emis)"
fi
echo
echo "  Étape suivante, depuis votre PC (Git Bash, dossier du projet) :"
echo "     bash deploy/deploy.sh root@ADRESSE-IP-DU-VPS"
echo
