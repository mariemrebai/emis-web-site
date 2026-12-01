export type OfferType = 'Stage' | 'Emploi';

export interface Offer {
  id: number;
  type: OfferType;
  title: string;
  place: string;
  duration: string;
  description: string;
  profile: string;
  created_at: string;
}

export interface AdminOffer extends Offer {
  published: boolean;
  updated_at: string;
  applications?: number;
}

export type ApplicationStatus = 'nouvelle' | 'etude' | 'entretien' | 'retenue' | 'refusee';

export interface Application {
  id: number;
  offer_id: number | null;
  offer_title: string;
  type: OfferType;
  name: string;
  email: string;
  phone: string;
  education: string;
  period: string;
  cv_link: string;
  cv_file: string;
  cv_name: string;
  message: string;
  status: ApplicationStatus;
  notes: string;
  created_at: string;
}

export type QuoteStatus = 'nouveau' | 'en_cours' | 'envoye' | 'accepte' | 'refuse';

export interface Quote {
  id: number;
  name: string;
  company: string;
  phone: string;
  email: string;
  sector: string;
  service: string;
  location: string;
  deadline: string;
  message: string;
  status: QuoteStatus;
  amount: string;
  notes: string;
  created_at: string;
}

export interface Stats {
  offers: number;
  offersTotal: number;
  applications: number;
  applicationsNew: number;
  quotes: number;
  quotesNew: number;
  quotesOpen: number;
  recentApplications: Pick<Application, 'id' | 'name' | 'offer_title' | 'status' | 'created_at'>[];
  recentQuotes: Pick<Quote, 'id' | 'name' | 'company' | 'service' | 'status' | 'created_at'>[];
}

export const APPLICATION_STATUS: Record<ApplicationStatus, string> = {
  nouvelle: 'Nouvelle',
  etude: 'À l’étude',
  entretien: 'Entretien',
  retenue: 'Retenue',
  refusee: 'Refusée',
};

export const QUOTE_STATUS: Record<QuoteStatus, string> = {
  nouveau: 'Nouveau',
  en_cours: 'En préparation',
  envoye: 'Devis envoyé',
  accepte: 'Accepté',
  refuse: 'Refusé',
};

/** Date renvoyée par l'API (format ISO avec fuseau, ex. 2026-11-26T10:42:25.000Z). */
export function toDate(value: string): Date {
  // Ancien format sans fuseau (« 2026-11-26 10:42:25 », en UTC) encore accepté
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : value.replace(' ', 'T') + 'Z');
}

export function quoteRef(id: number) {
  return 'D-' + String(id).padStart(4, '0');
}
