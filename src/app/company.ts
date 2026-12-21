export const COMPANY = {
  name: 'EMIS',
  fullName: 'Électricité, Maintenance, Installations et Services',
  founded: 2014,
  taxId: '1358059/K/A/M 000',
  address: 'Route Menzel Chaker Km 8, BP09, Mkz Aloui 3076, Sfax, Tunisie',
  tel: '+216 36 43 37 04',
  fax: '+216 36 43 37 04',
  gsm: ['+216 58 42 22 66', '+216 25 25 22 66'],
  // Horaires du bureau (téléphone fixe), une ligne par période ; en dehors : mobiles pour les urgences
  hours: 'Lundi – vendredi : 8h – 17h\nSamedi : 8h – 15h',
  email: 'direction.emis@gmail.com',
  // Téléphones, email, adresse et réseaux sociaux : modifiables dans l'admin (/admin/coordonnees).
  // Les valeurs ci-dessus servent de départ et de secours.
  // Adresses de vos pages (laisser vide '' pour ne pas afficher l'icône)
  social: {
    linkedin: 'https://www.linkedin.com/company/ste-emis/',
    facebook: '',   // ex. 'https://www.facebook.com/emis.tunisie'
  },
  mission: 'Vous accompagner de la conception à la maintenance, en toute sécurité et dans les délais.',
};

/* ------------------------------------------------------------------
   IMAGES DU SITE
   Placez vos fichiers dans public/images/ puis indiquez leur chemin ici,
   par exemple  logo: 'images/logo.png'.  Laissé vide (''), le site affiche
   une version de remplacement.
   ------------------------------------------------------------------ */
export const IMAGES = {
  logo: 'images/logo.png?v=2', // logo EMIS (PNG ou SVG, fond transparent de préférence)
  hero: 'images/hero.jpg', // grande photo d'accueil (paysage, au moins 1920 px de large)
  etudes: '',      // photo bureau d'études / plans / schémas
  societe: '',     // photo de l'équipe ou des locaux
};

/* ------------------------------------------------------------------
   MÉTIERS : les quatre lettres d'EMIS
   ------------------------------------------------------------------ */
export interface Service {
  id: string;
  letter: string;
  icon: string;
  title: string;
  short: string;
  text: string;
  items: string[];
}

export const SERVICES: Service[] = [
  {
    id: 'electricite', icon: 'bolt', letter: 'E', title: 'Électricité', short: 'Électricité',
    text: 'Courant fort et courant faible.',
    items: ['Armoires, TGBT et distribution', 'Éclairage', 'Mise à la terre et parafoudre'],
  },
  {
    id: 'maintenance', icon: 'wrench', letter: 'M', title: 'Maintenance', short: 'Maintenance',
    text: 'Zéro panne, zéro arrêt.',
    items: ['Préventive et corrective', 'Contrats d’entretien', 'Dépannage 24h/24, 7j/7'],
  },
  {
    id: 'installation', icon: 'building', letter: 'I', title: 'Installations', short: 'Installations',
    text: 'Clé en main, du neuf à la rénovation.',
    items: ['Installations neuves', 'Installations photovoltaïques', 'Rénovation et mise aux normes', 'Bâtiments avicoles et usines'],
  },
  {
    id: 'services', icon: 'chip', letter: 'S', title: 'Services', short: 'Services',
    text: 'Conseil, automatisme et électronique.',
    items: ['Études et conseil', 'Automatisation industrielle', 'Cartes électroniques', 'Économies d’énergie'],
  },
];

/* ÉTUDES & INGÉNIERIE */
export const STUDIES = [
  { title: 'Études', items: ['Analyse du besoin', 'Schémas et plans', 'Calculs et chiffrage'] },
  { title: 'Ingénierie', items: ['Bâtiments d’élevage et couvoirs', 'Ventilation, alimentation, abreuvement', 'Plans CAO/DAO'] },
  { title: 'Résultat', items: ['Moins d’erreurs sur chantier', 'Coûts maîtrisés', 'Conformité garantie'] },
];

/* SECTEURS D'INTERVENTION
   Modifiables dans l'admin (/admin/secteurs). Cette liste ne sert plus que
   de valeur de départ et de secours si le serveur ne répond pas. */
export const SECTORS = [
  { icon: 'egg', image: '', title: 'Avicole', text: 'Élevages, couvoirs, abattoirs' },
  { icon: 'factory', image: '', title: 'Industrie', text: 'Usines, ateliers' },
  { icon: 'office', image: '', title: 'Bâtiment', text: 'Bureaux, commerces' },
  { icon: 'health', image: '', title: 'Santé', text: 'Cliniques, laboratoires' },
  { icon: 'drop', image: '', title: 'Pétrolier', text: 'Stations, équipements' },
];

/* ------------------------------------------------------------------
   PRESTATIONS EN IMAGES (galerie)
   Une carte par grande famille de services. Déposez la photo dans
   public/images/realisations/ avec EXACTEMENT le nom indiqué dans `src`.
   Tant qu'une photo manque, une carte avec icône s'affiche à la place.
   ------------------------------------------------------------------ */
export interface Project {
  id: string;
  title: string;
  icon: string;
  src: string;
  alt: string;
}

const R = 'images/realisations/';

export const PROJECTS: Project[] = [
  { id: 'electricite', title: 'Électricité industrielle', icon: 'bolt', src: R + 'tgbt-armoire-ouverte.jpg', alt: 'Armoire électrique ouverte avec jeu de barres et disjoncteurs' },
  { id: 'avicole', title: 'Bâtiments avicoles', icon: 'egg', src: R + 'armoire-batiment-elevage.jpg', alt: 'Armoire de commande dans un bâtiment d’élevage' },
  { id: 'maintenance', title: 'Maintenance et dépannage', icon: 'wrench', src: R + 'maintenance.jpg', alt: 'Technicien en intervention sur une armoire électrique' },
  { id: 'automatisme', title: 'Automatisme et supervision', icon: 'chip', src: R + 'automatisme-supervision.jpg', alt: 'Carte connectée, capteurs et tableau de bord de supervision (température, humidité)' },
  { id: 'pv', title: 'Photovoltaïque', icon: 'sun', src: R + 'photovoltaique.jpg', alt: 'Centrale de panneaux photovoltaïques au soleil' },
  { id: 'cartes', title: 'Cartes électroniques', icon: 'board', src: R + 'carte-electronique.jpg', alt: 'Réparation d’une carte électronique au fer à souder' },
];

/* ------------------------------------------------------------------
   RÉFÉRENCES CLIENTS
   Modifiables dans l'admin (/admin/references), logos compris. Cette liste
   ne sert plus que de valeur de départ et de secours si le serveur ne répond pas.
   ------------------------------------------------------------------ */
export interface Reference {
  client: string;
  sector: string;
  project: string;
  logo?: string;
}

export const REFERENCES: Reference[] = [
  { client: 'STE Boudabous Frères', sector: 'Avicole', project: '2 bâtiments de poules pondeuses' },
  { client: 'STE Gallina', sector: 'Avicole', project: 'Centre de poules pondeuses (6 bâtiments)' },
  { client: 'STE Hayla Poultry Production', sector: 'Avicole', project: '2 centres de poules pondeuses (7 bâtiments)' },
  { client: 'Chahia', sector: 'Avicole', project: 'Automatisation de bâtiments avicoles' },
  { client: 'Miamy’s', sector: 'Avicole', project: 'Bâtiment d’élevage avicole' },
  { client: 'Sotupa', sector: 'Avicole', project: 'Automatisation de bâtiments avicoles' },
  { client: 'El Amen', sector: 'Avicole', project: 'Bâtiments d’élevage automatisés' },
  { client: 'Sovosud', sector: 'Avicole', project: 'Automatisation de bâtiments avicoles' },
  { client: 'Big Dutchman (Algérie)', sector: 'Avicole', project: 'Mise en service de bâtiments' },
  { client: 'Elhana', sector: 'Avicole', project: 'Bâtiments d’élevage et automatisation' },
  { client: 'Albaytari', sector: 'Avicole', project: 'Bâtiments de pondeuses' },
  { client: 'SSD', sector: 'Industrie', project: 'Office des Céréales : port de Radès et silos' },
  { client: 'STPA', sector: 'Industrie', project: 'Automatisation et extension industrielle' },
  { client: 'GTS', sector: 'Industrie', project: 'Coffret électrique industriel' },
  { client: 'Charbon Vert', sector: 'Industrie', project: 'Machine d’emballage' },
  { client: 'Sisra Smaoui', sector: 'Industrie', project: 'Maintenance industrielle' },
  { client: 'ONAS – Station d’épuration Chotrana', sector: 'Industrie', project: 'Station de traitement des eaux usées' },
  { client: 'AVA Tunisie', sector: 'Industrie', project: 'Maintenance d’équipements de laboratoire' },
  { client: 'STE Twins', sector: 'Industrie', project: 'Usine et bureaux' },
  { client: 'SEMA', sector: 'Bâtiment', project: 'Bâtiments d’élevage' },
  { client: 'CBS', sector: 'Santé', project: 'Maintenance d’équipements de laboratoire' },
  { client: 'Polyclinique Riadh', sector: 'Santé', project: 'Maintenance d’équipements électriques' },
  { client: 'New Park', sector: 'Pétrolier', project: 'Stabilisation de tension' },
];

/* ------------------------------------------------------------------
   POURQUOI CHOISIR EMIS
   ------------------------------------------------------------------ */
export const REASONS = [
  { icon: 'user', title: 'Un seul interlocuteur', text: 'De l’étude à la maintenance.' },
  { icon: 'shield', title: 'Sécurité', text: 'Normes respectées, matériel certifié.' },
  { icon: 'clock', title: 'Délais tenus', text: 'Devis clair, budget maîtrisé.' },
];

export const VALUES = ['Rigueur', 'Réactivité', 'Transparence', 'Sécurité'];

/* MÉTHODE DE TRAVAIL */
export const STEPS = [
  { title: 'Étude', text: 'Visite et analyse du besoin.' },
  { title: 'Devis', text: 'Un prix clair, sans surprise.' },
  { title: 'Réalisation', text: 'Travaux suivis de près.' },
  { title: 'Suivi', text: 'Mise en service et maintenance.' },
];

/* STAGE & RECRUTEMENT : les offres se gèrent dans l'espace admin (/admin/offres). */
