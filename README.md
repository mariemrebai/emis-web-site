# Site web EMIS (Angular + serveur Node.js + PostgreSQL)

## Première installation

```bash
npm install
cp server/.env.example server/.env   # puis choisissez ADMIN_PASSWORD dans server/.env
npm run db:start                     # lance PostgreSQL avec Docker (Docker Desktop doit être ouvert)
```

Ancienne base SQLite (`server/data/emis.db`) : pour transférer son contenu dans PostgreSQL,
lancez une seule fois `npm run migrate-sqlite` (les CV et logos sont copiés aussi).

## Développement (deux terminaux, PostgreSQL démarré)

```bash
npm run server     # API sur http://localhost:3000
npm start          # site sur http://localhost:4200 (les appels /api sont redirigés vers le serveur)
```

## Production

```bash
npm run build      # compile le site dans dist/emis-site
npm run server     # sert le site ET l'API sur le port PORT (3000 par défaut)
```

- L'hébergement doit pouvoir faire tourner Node.js (VPS, Render, Railway…).
- La base PostgreSQL peut être chez le même hébergeur ou ailleurs (Neon, Supabase…) :
  renseignez `DATABASE_URL` (et `DATABASE_SSL=true` si demandé) dans les variables d'environnement.
- Toutes les données sont dans PostgreSQL, y compris les CV et les logos :
  le serveur Node n'a besoin d'aucun disque permanent. **Sauvegardez la base** (`pg_dump`
  ou les sauvegardes automatiques de l'hébergeur).
- La base doit être en UTF-8 (c'est le cas avec Docker et les hébergeurs).

## Pages

| Adresse               | Contenu                                                     |
|-----------------------|-------------------------------------------------------------|
| `/`                   | Page d'accueil (aperçu des offres, formulaire de contact)   |
| `/offres`             | Offres de stage / emploi et formulaire de candidature (CV)  |
| `/devis`              | Formulaire de demande de devis détaillé                     |
| `/admin`              | Espace admin : offres, candidatures, devis, références, secteurs, coordonnées |

## Fichiers utiles

- Textes fixes du site (métiers, études, prestations…) : `src/app/company.ts`
- Pages publiques : `src/app/public/` — Espace admin : `src/app/admin/`
- Serveur : `server/index.js` (API), `server/content.js` (contenu), `server/db.js` (tables PostgreSQL)
- Transfert depuis SQLite : `server/migrate-sqlite.js`
