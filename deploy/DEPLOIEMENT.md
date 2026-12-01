# Mise en ligne du site EMIS sur un VPS

Guide pas à pas. Chaque commande est à copier-coller.
Durée : environ 1 heure la première fois, 2 minutes pour les mises à jour.

```
Internet ──► Nginx (HTTPS, ports 80/443) ──► Node.js (127.0.0.1:3000) ──► PostgreSQL (local)
```

| Fichier | Rôle |
|---|---|
| `install-vps.sh` | Prépare le VPS (une seule fois) : Node.js, PostgreSQL, Nginx, HTTPS, pare-feu, sauvegardes |
| `deploy.sh` | Envoie le site depuis votre PC (première fois et chaque mise à jour) |
| `remote-release.sh` | Partie VPS de `deploy.sh` (ne pas lancer à la main) |
| `rollback.sh` | Revient à la version précédente du site |
| `backup-db.sh` | Sauvegarde de la base (automatique chaque nuit) |
| `restore-db.sh` | Restaure une sauvegarde |
| `nginx-emis.conf`, `emis.service` | Configuration de Nginx et du service (installées par `install-vps.sh`) |

---

## 0. Ce qu'il vous faut

- **Un VPS Ubuntu 24.04** (ou 22.04) : 1 à 2 vCPU, **2 Go de RAM**, 20 Go de disque.
  L'hébergeur vous envoie son **adresse IP** et le **mot de passe root** (ou une clé SSH).
- **Un nom de domaine**, par exemple `emis.tn`.
- Sur votre PC : **Git Bash** (installé avec Git pour Windows). Toutes les commandes « PC » se tapent dans Git Bash,
  **à la racine du projet** (le dossier `emis-site`).

Dans ce guide, remplacez :
- `51.68.12.34` par l'adresse IP de votre VPS ;
- `emis.tn` par votre domaine ;
- `contact@exemple.tn` par votre email.

---

## 1. Faire pointer le domaine vers le VPS

Dans l'espace client du fournisseur du domaine, zone **DNS**, créez (ou modifiez) :

| Type | Nom | Valeur |
|---|---|---|
| A | `@` (ou vide) | `51.68.12.34` |
| A | `www` | `51.68.12.34` |

La prise en compte prend de quelques minutes à quelques heures. Pour vérifier, depuis le PC :
```bash
nslookup emis.tn
```
La réponse doit afficher l'adresse IP du VPS.

---

## 2. Première connexion au VPS

**PC :**
```bash
ssh root@51.68.12.34
```
Répondez `yes` à la première question, puis saisissez le mot de passe root. Tapez `exit` pour revenir au PC.

> Conseil sécurité (facultatif mais recommandé) : utiliser une clé SSH plutôt qu'un mot de passe.
> PC : `ssh-keygen -t ed25519` (Entrée à chaque question), puis `ssh-copy-id root@51.68.12.34`.
> Ensuite, plus besoin de taper le mot de passe.

---

## 3. Installer le VPS (une seule fois)

**PC :** envoyer le dossier `deploy` sur le VPS :
```bash
scp -r deploy root@51.68.12.34:/root/
```

**PC :** lancer l'installation :
```bash
ssh root@51.68.12.34 "bash /root/deploy/install-vps.sh emis.tn contact@exemple.tn"
```

À la fin, le script affiche les **identifiants de l'espace admin** (mot de passe généré aléatoirement) :
**notez-les tout de suite.**

> Si le domaine ne pointe pas encore vers le VPS, tout s'installe quand même, sauf le certificat HTTPS.
> Le script affiche alors la commande `certbot` à relancer plus tard (voir § 8).

---

## 4. Envoyer le site

**PC :**
```bash
bash deploy/deploy.sh root@51.68.12.34
```
Le script compile le site, l'envoie, l'installe et vérifie qu'il répond.

Ouvrez **https://emis.tn** : le site est en ligne. 🎉
L'espace admin : **https://emis.tn/admin** (identifiants du § 3).

Au premier démarrage, la base contient les secteurs, les références et les coordonnées de départ.

---

## 5. Transférer vos données du PC (facultatif)

Pour retrouver en ligne ce que vous avez saisi sur votre PC (offres, références modifiées, coordonnées…).
⚠ Cela **remplace** tout le contenu de la base du VPS : faites-le avant d'utiliser le site en ligne.

**PC** (Docker Desktop ouvert) :
```bash
docker compose exec -T postgres pg_dump -Fc -U emis emis > emis-pc.dump
scp emis-pc.dump root@51.68.12.34:/tmp/
```

**PC :**
```bash
ssh -t root@51.68.12.34 "emis-restore /tmp/emis-pc.dump"
```
Tapez `OUI` pour confirmer. Supprimez ensuite `emis-pc.dump` de votre PC (il contient des données personnelles).

---

## 6. Juste après la mise en ligne

1. **Emails FormSubmit** : envoyez un devis de test et une candidature de test depuis le site.
   FormSubmit envoie un email d'activation à `direction.emis@gmail.com` et à
   `emis-stageetrecrutement@gmail.com` : cliquez sur le lien d'activation dans chacun.
   Supprimez ensuite les deux tests dans l'admin.
2. **Aperçu lors des partages** : dans `src/index.html`, remplacez les chemins `images/og-image.jpg`
   par l'adresse complète (`https://emis.tn/images/og-image.jpg`) et ajoutez
   `<meta property="og:url" content="https://emis.tn/">`, puis refaites le § 4.
3. **Mot de passe admin** : pour le changer, voir § 8.

---

## 7. Mettre à jour le site

Après chaque modification sur le PC (textes, design…) :
```bash
bash deploy/deploy.sh root@51.68.12.34
```
Les données (offres, devis, candidatures…) ne sont jamais touchées : elles sont dans la base.

Si la nouvelle version pose problème, revenir à la précédente :
```bash
ssh root@51.68.12.34 'bash -s' < deploy/rollback.sh
```

---

## 8. Commandes utiles (sur le VPS, après `ssh root@51.68.12.34`)

| Besoin | Commande |
|---|---|
| Le site tourne-t-il ? | `systemctl status emis` |
| Voir les journaux en direct (Ctrl+C pour quitter) | `journalctl -u emis -f` |
| Redémarrer le site | `systemctl restart emis` |
| Modifier la configuration (mot de passe admin…) | `nano /etc/emis/emis.env` puis `systemctl restart emis` |
| Faire une sauvegarde maintenant | `sudo -u postgres emis-backup` |
| Lister les sauvegardes | `ls -lh /var/backups/emis` |
| Restaurer une sauvegarde | `emis-restore /var/backups/emis/emis-AAAA-MM-JJ_HHMM.dump` |
| Ouvrir la base en SQL (`\q` pour quitter) | `sudo -u postgres psql emis` |
| Obtenir / refaire le certificat HTTPS | `certbot --nginx --redirect -m contact@exemple.tn -d emis.tn -d www.emis.tn` |
| Tester la config Nginx | `nginx -t` |
| Espace disque | `df -h` |

Dans `nano` : modifiez, puis **Ctrl+O**, **Entrée** (enregistrer) et **Ctrl+X** (quitter).

---

## 9. Sauvegardes

- Automatiques **chaque nuit à 2 h 30**, dans `/var/backups/emis/`, **14 jours** conservés.
- Une sauvegarde contient tout : offres, candidatures, **CV**, devis, références, **logos**, coordonnées.
- **Gardez aussi une copie hors du VPS** (si le VPS disparaît, ses sauvegardes aussi).
  Une fois par semaine, depuis le **PC** :
  ```bash
  scp "root@51.68.12.34:/var/backups/emis/*.dump" ./sauvegardes/
  ```
  Ces fichiers contiennent des données personnelles (CV) : rangez-les dans un endroit protégé.
  Beaucoup d'hébergeurs proposent aussi des « snapshots » automatiques du VPS : activez-les si possible.

---

## 10. En cas de problème

| Symptôme | Que faire |
|---|---|
| `deploy.sh` : « Permission denied » | Vérifiez l'IP et le mot de passe / la clé SSH (`ssh root@IP` doit fonctionner) |
| `deploy.sh` : « Le site ne répond pas » | L'ancienne version a été remise automatiquement. Lisez les lignes de journal affichées |
| Page « 502 Bad Gateway » | Le serveur Node est arrêté : `systemctl restart emis`, puis `journalctl -u emis -n 50` |
| « Connexion à PostgreSQL impossible » dans le journal | `systemctl status postgresql` puis `systemctl restart postgresql` |
| Pas de cadenas HTTPS | Le DNS ne pointe pas encore vers le VPS (§ 1), puis relancez la commande certbot (§ 8) |
| Les emails de devis n'arrivent pas | Activation FormSubmit non faite (§ 6) ; regardez aussi les spams |
