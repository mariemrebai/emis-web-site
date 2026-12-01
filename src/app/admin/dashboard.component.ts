import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/api.service';
import { APPLICATION_STATUS, QUOTE_STATUS, Stats, quoteRef, toDate } from '../core/models';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink],
  template: `
    <div class="page-head">
      <div>
        <h1>Tableau de bord</h1>
        <p class="sub">Vue d’ensemble du recrutement et des demandes de devis.</p>
      </div>
      <a class="b b-primary" routerLink="/admin/offres" [queryParams]="{ nouvelle: 1 }">+ Nouvelle offre</a>
    </div>

    @if (error()) { <p class="alert">{{ error() }}</p> }

    @if (s(); as s) {
      <ul class="kpis">
        <li class="box"><a routerLink="/admin/devis"><strong>{{ s.quotesNew }}</strong><span>nouveau(x) devis à traiter</span><small>{{ s.quotesOpen }} en cours · {{ s.quotes }} au total</small></a></li>
        <li class="box"><a routerLink="/admin/candidatures"><strong>{{ s.applicationsNew }}</strong><span>nouvelle(s) candidature(s)</span><small>{{ s.applications }} au total</small></a></li>
        <li class="box"><a routerLink="/admin/offres"><strong>{{ s.offers }}</strong><span>offre(s) en ligne</span><small>{{ s.offersTotal }} créée(s) au total</small></a></li>
      </ul>

      <div class="cols">
        <section class="box">
          <header><h2>Derniers devis</h2><a routerLink="/admin/devis">Tout voir</a></header>
          @if (s.recentQuotes.length) {
            <ul class="list">
              @for (q of s.recentQuotes; track q.id) {
                <li><a class="item" routerLink="/admin/devis" [queryParams]="{ id: q.id }">
                  <div class="item-top"><strong>{{ ref(q.id) }} · {{ q.name }}</strong><span class="badge" [class]="'st-' + q.status">{{ qs[q.status] }}</span></div>
                  <p>{{ q.company || q.service || 'Service non précisé' }} · {{ date(q.created_at) }}</p>
                </a></li>
              }
            </ul>
          } @else { <p class="empty">Aucune demande de devis pour l’instant.</p> }
        </section>

        <section class="box">
          <header><h2>Dernières candidatures</h2><a routerLink="/admin/candidatures">Tout voir</a></header>
          @if (s.recentApplications.length) {
            <ul class="list">
              @for (a of s.recentApplications; track a.id) {
                <li><a class="item" routerLink="/admin/candidatures" [queryParams]="{ id: a.id }">
                  <div class="item-top"><strong>{{ a.name }}</strong><span class="badge" [class]="'st-' + a.status">{{ appSt[a.status] }}</span></div>
                  <p>{{ a.offer_title }} · {{ date(a.created_at) }}</p>
                </a></li>
              }
            </ul>
          } @else { <p class="empty">Aucune candidature pour l’instant.</p> }
        </section>
      </div>
    } @else if (!error()) {
      <p class="muted">Chargement…</p>
    }
  `,
  styles: `
    .kpis { list-style: none; margin: 0 0 1.25rem; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
    @media (max-width: 900px) { .kpis { grid-template-columns: minmax(0, 1fr); } }
    .kpis a { display: grid; padding: 1.25rem 1.4rem; text-decoration: none; color: inherit; border-radius: inherit; }
    .kpis a:hover { background: var(--mist); }
    .kpis strong { font: 800 2.4rem/1.1 var(--font-display); color: var(--ink); }
    .kpis span { color: var(--ink); font-weight: 600; }
    .kpis small { color: var(--muted); margin-top: .2rem; }
    @media (max-width: 600px) {
      .kpis { gap: .6rem; }
      .kpis a { grid-template-columns: auto 1fr; column-gap: 1rem; align-items: center; padding: .85rem 1.1rem; }
      .kpis strong { grid-row: span 2; font-size: 2rem; min-width: 1.6ch; text-align: center; }
    }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } }
    section header { display: flex; justify-content: space-between; align-items: center; padding: 1rem 1.1rem; border-bottom: 1px solid var(--line); }
    section header a { color: var(--blue); font-weight: 600; font-size: .9rem; }
    .item { text-decoration: none; }
  `,
})
export class DashboardComponent {
  private admin = inject(AdminService);
  readonly s = signal<Stats | null>(null);
  readonly error = signal('');
  readonly qs = QUOTE_STATUS;
  readonly appSt = APPLICATION_STATUS;

  constructor() {
    this.admin.stats().then((s) => this.s.set(s)).catch((e) => this.error.set(errorMessage(e)));
  }

  ref = quoteRef;
  date(d: string) { return toDate(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); }
}
