import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { COMPANY, REFERENCES, SECTORS } from '../company';

export interface Contact {
  tel: string;
  fax: string;
  gsm: string[];
  email: string;
  address: string;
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
    tel: COMPANY.tel, fax: COMPANY.fax, gsm: COMPANY.gsm, email: COMPANY.email, address: COMPANY.address,
    linkedin: COMPANY.social.linkedin, facebook: COMPANY.social.facebook,
  });
  readonly sectors = signal<Sector[]>(SECTORS);
  readonly references = signal<ClientRef[]>(REFERENCES);

  /** Infos de l'entreprise (fixes) + coordonnées (modifiables) */
  readonly company = computed(() => {
    const c = this.contact();
    return { ...COMPANY, ...c, social: { linkedin: c.linkedin, facebook: c.facebook } };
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
      const d = await firstValueFrom(this.http.get<{ contact: Contact; sectors: Sector[]; references: ClientRef[] }>('/api/site'));
      this.contact.set(d.contact);
      this.sectors.set(d.sectors);
      this.references.set(d.references);
    } catch {
      /* serveur indisponible : on garde les valeurs de company.ts */
    }
  }
}
