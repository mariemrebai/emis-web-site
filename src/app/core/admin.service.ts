import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminOffer, Application, Quote, Stats } from './models';
import { Brand, ClientRef, Contact, Sector } from './site.service';

export type OfferInput = Pick<AdminOffer, 'type' | 'title' | 'place' | 'duration' | 'description' | 'profile'> & { published: boolean };

/** API de l'espace admin (le jeton est ajouté par authInterceptor). */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);
  private base = '/api/admin';

  me() { return firstValueFrom(this.http.get<{ user: string }>(`${this.base}/me`)); }
  stats() { return firstValueFrom(this.http.get<Stats>(`${this.base}/stats`)); }

  offers() { return firstValueFrom(this.http.get<AdminOffer[]>(`${this.base}/offers`)); }
  createOffer(o: OfferInput) { return firstValueFrom(this.http.post<AdminOffer>(`${this.base}/offers`, o)); }
  updateOffer(id: number, o: OfferInput) { return firstValueFrom(this.http.put<AdminOffer>(`${this.base}/offers/${id}`, o)); }
  deleteOffer(id: number) { return firstValueFrom(this.http.delete<void>(`${this.base}/offers/${id}`)); }

  applications() { return firstValueFrom(this.http.get<Application[]>(`${this.base}/applications`)); }
  updateApplication(id: number, patch: Partial<Pick<Application, 'status' | 'notes'>>) {
    return firstValueFrom(this.http.patch<Application>(`${this.base}/applications/${id}`, patch));
  }
  deleteApplication(id: number) { return firstValueFrom(this.http.delete<void>(`${this.base}/applications/${id}`)); }
  cv(id: number) { return firstValueFrom(this.http.get(`${this.base}/applications/${id}/cv`, { responseType: 'blob' })); }

  quotes() { return firstValueFrom(this.http.get<Quote[]>(`${this.base}/quotes`)); }
  updateQuote(id: number, patch: Partial<Pick<Quote, 'status' | 'notes' | 'amount'>>) {
    return firstValueFrom(this.http.patch<Quote>(`${this.base}/quotes/${id}`, patch));
  }
  cahier(id: number) { return firstValueFrom(this.http.get(`${this.base}/quotes/${id}/cahier`, { responseType: 'blob' })); }
  deleteQuote(id: number) { return firstValueFrom(this.http.delete<void>(`${this.base}/quotes/${id}`)); }

  /* --- Contenu du site --- */
  contact() { return firstValueFrom(this.http.get<Contact>(`${this.base}/contact`)); }
  saveContact(c: Contact) { return firstValueFrom(this.http.put<Contact>(`${this.base}/contact`, c)); }
  brand() { return firstValueFrom(this.http.get<Brand>(`${this.base}/brand`)); }
  setBrand(which: 'logo' | 'icon', file: File) {
    const data = new FormData();
    data.append('logo', file);
    return firstValueFrom(this.http.put<Brand>(`${this.base}/brand/${which}`, data));
  }
  resetBrand(which: 'logo' | 'icon') { return firstValueFrom(this.http.delete<Brand>(`${this.base}/brand/${which}`)); }

  sectors() { return firstValueFrom(this.http.get<Sector[]>(`${this.base}/sectors`)); }
  createSector(s: Sector) { return firstValueFrom(this.http.post<Sector>(`${this.base}/sectors`, s)); }
  updateSector(id: number, s: Sector) { return firstValueFrom(this.http.put<Sector>(`${this.base}/sectors/${id}`, s)); }
  deleteSector(id: number) { return firstValueFrom(this.http.delete<void>(`${this.base}/sectors/${id}`)); }
  orderSectors(ids: number[]) { return firstValueFrom(this.http.put<void>(`${this.base}/sectors-order`, { ids })); }

  references() { return firstValueFrom(this.http.get<ClientRef[]>(`${this.base}/references`)); }
  createReference(data: FormData) { return firstValueFrom(this.http.post<ClientRef>(`${this.base}/references`, data)); }
  updateReference(id: number, data: FormData) { return firstValueFrom(this.http.put<ClientRef>(`${this.base}/references/${id}`, data)); }
  deleteReference(id: number) { return firstValueFrom(this.http.delete<void>(`${this.base}/references/${id}`)); }
  orderReferences(ids: number[]) { return firstValueFrom(this.http.put<void>(`${this.base}/references-order`, { ids })); }
}
