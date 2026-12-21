import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { COMPANY, IMAGES, REFERENCES, SECTORS } from '../company';

export interface Contact {
  tel: string;
  fax: string;
  gsm: string[];
  hours?: string;
  email: string;
  address: string;
  /** Lien Google Maps exact (sinon, recherche de l'adresse) */
  map?: string;
  linkedin: string;
  facebook: string;
}

export interface Sector {
  id?: number;
  title: string;
  text: string;
  icon: string;
  image?: string;
  refs?: number;
}

/** Logo et icône d'onglet choisis dans l'admin ('' = fichiers d'origine) */
export interface Brand {
  logo: string;
  icon: string;
}

const LOGO_CACHE = 'emis-logo';

export interface ClientRef {
  id?: number;
  client: string;
  sector: string;
  project: string;
  logo?: string;
}

/**
 * Contenu modifiable depuis l'admin (coordonnées, secteurs, références).
 * Les valeurs de company.ts s'affichent tout de suite, puis sont remplacées
 * par celles du serveur ; elles restent en secours si le serveur ne répond pas.
 */
@Injectable({ providedIn: 'root' })
export class SiteService {
  private http = inject(HttpClient);

  readonly contact = signal<Contact>({
    tel: COMPANY.tel, fax: COMPANY.fax, gsm: COMPANY.gsm, hours: COMPANY.hours, email: COMPANY.email, address: COMPANY.address,
    linkedin: COMPANY.social.linkedin, facebook: COMPANY.social.facebook,
  });
  readonly sectors = signal<Sector[]>(SECTORS);
  readonly references = signal<ClientRef[]>(REFERENCES);
  /** Logo affiché (en-tête, pied de page, admin). Le dernier connu est gardé
   *  dans le navigateur pour éviter d'afficher l'ancien logo une fraction de seconde. */
  readonly logo = signal<string>(localStorage.getItem(LOGO_CACHE) || IMAGES.logo);

  /** Infos de l'entreprise (fixes) + coordonnées (modifiables) */
  readonly company = computed(() => {
    const c = this.contact();
    return { ...COMPANY, ...c, hours: c.hours ?? COMPANY.hours, social: { linkedin: c.linkedin, facebook: c.facebook } };
  });

  private lastLoad = 0;

  constructor() {
    this.reload();
    // Retour sur l'onglet du site : on relit le contenu, pour voir tout de suite
    // les changements faits dans l'admin (au plus une fois toutes les 5 secondes).
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - this.lastLoad > 5000) this.reload();
    });
  }

  async reload() {
    this.lastLoad = Date.now();
    try {
      const d = await firstValueFrom(this.http.get<{ contact: Contact; sectors: Sector[]; references: ClientRef[]; brand?: Brand }>('/api/site'));
      this.contact.set(d.contact);
      this.sectors.set(d.sectors);
      this.references.set(d.references);
      if (d.brand) this.applyBrand(d.brand);
    } catch {
      /* serveur indisponible : on garde les valeurs de company.ts */
    }
  }

  /** Applique le logo et l'icône de l'onglet (appelé aussi par l'admin après un changement). */
  applyBrand(b: Brand) {
    const logo = b.logo || IMAGES.logo;
    this.logo.set(logo);
    if (b.logo) localStorage.setItem(LOGO_CACHE, b.logo);
    else localStorage.removeItem(LOGO_CACHE);
    // Icône de l'onglet : celle de l'admin, sinon les fichiers favicon d'origine
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((l) => {
      l.dataset['orig'] ??= l.getAttribute('href') ?? '';
      l.href = b.icon || l.dataset['orig'];
      if (b.icon) l.removeAttribute('type');
    });
  }
}
