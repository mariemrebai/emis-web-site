import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Offer } from './models';

/** Message d'erreur lisible à partir d'une réponse de l'API. */
export function errorMessage(e: unknown, fallback = 'Une erreur est survenue.'): string {
  if (e instanceof HttpErrorResponse) {
    if (e.status === 0) return 'Serveur injoignable. Vérifiez votre connexion.';
    return e.error?.error || fallback;
  }
  return fallback;
}

export interface QuoteRequest {
  name: string;
  company: string;
  phone: string;
  email: string;
  sector: string;
  service: string;
  location: string;
  deadline: string;
  message: string;
  site: string; // piège à robots
}

/** API publique du site (offres, candidatures, devis). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  offers() { return firstValueFrom(this.http.get<Offer[]>('/api/offers')); }

  sendApplication(data: FormData) {
    return firstValueFrom(this.http.post<{ ok: boolean }>('/api/applications', data));
  }

  sendQuote(data: QuoteRequest) {
    return firstValueFrom(this.http.post<{ ok: boolean; ref?: string }>('/api/quotes', data));
  }
}
