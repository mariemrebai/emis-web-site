import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../public/icon.component';
import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/api.service';
import { APPLICATION_STATUS, QUOTE_STATUS, Stats, quoteRef, toDate } from '../core/models';

@Component({
  selector: 'app-dashboard',
  imports: [IconComponent, RouterLink],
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
        <li class="box k-red"><a routerLink="/admin/devis">
          <span class="k-ico"><app-icon name="file" [size]="22" /></span>
          <strong>{{ s.quotesNew }}</strong><span class="k-label">Devis et consultations à traiter</span><small>{{ s.quotesOpen }} en cours · {{ s.quotes }} au total</small>
        </a></li>
        <li class="box k-blue"><a routerLink="/admin/candidatures">
          <span class="k-ico"><app-icon name="users" [size]="22" /></span>
          <strong>{{ s.applicationsNew }}</strong><span class="k-label">Nouvelles candidatures</span><small>{{ s.applications }} au total</small>
        </a></li>
        <li class="box k-green"><a routerLink="/admin/offres">
          <span class="k-ico"><app-icon name="briefcase" [size]="22" /></span>
          <strong>{{ s.offers }}</strong><span class="k-label">Offres en ligne</span><small>{{ s.offersTotal }} créée(s) au total</small>
        </a></li>
      </ul>

      <div class="cols">
        <section class="box">
          <header><h2>Derniers devis et consultations</h2><a routerLink="/admin/devis">Tout voir</a></header>
          @if (s.recentQuotes.length) {
            <ul class="list">
              @for (q of s.recentQuotes; track q.id) {
                <li><a class="item" routerLink="/admin/devis" [queryParams]="{ id: q.id }">
                  <div class="item-top"><strong>{{ ref(q) }} · {{ q.name }}</strong><span class="badge" [class]="'st-' + q.status">{{ qs[q.status] }}</span></div>
                  <p>{{ q.company || q.service || 'Service non précisé' }} · {{ date(q.created_at) }}</p>
                </a></li>
              }
            </ul>
          } @else { <p class="empty">Aucune demande pour l’instant.</p> }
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
    .kpis li { transition: transform .15s, box-shadow .15s; }
    .kpis li:hover { transform: translateY(-2px); box-shadow: 0 12px 28px rgba(10, 30, 79, .1); }
    .kpis a { display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto auto auto; column-gap: 1rem; padding: 1.2rem 1.3rem; text-decoration: none; color: inherit; border-radius: inherit; }
    .k-ico { grid-row: span 3; display: grid; place-items: center; width: 48px; height: 48px; border-radius: 12px; }
    .k-red .k-ico { background: #fde8ea; color: var(--red); }
    .k-blue .k-ico { background: #e3ebff; color: var(--blue); }
    .k-green .k-ico { background: #e3f8ec; color: #11733f; }
    .kpis strong { font: 800 2.2rem/1 var(--font-display); color: var(--ink); }
    .k-label { color: var(--ink); font-weight: 600; margin-top: .3rem; }
    .kpis small { color: var(--muted); margin-top: .15rem; }
    @media (max-width: 600px) {
      .kpis { gap: .6rem; }
      .kpis a { padding: .9rem 1rem; }
      .kpis strong { font-size: 1.8rem; }
    }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } }
    section header { display: flex; justify-content: space-between; align-items: center; padding: 1rem 1.1rem; border-bottom: 1px solid var(--line); }
    section header a { color: var(--blue); font-weight: 600; font-size: .85rem; text-decoration: none; padding: .3rem .7rem; border-radius: 999px; background: var(--mist); }
    section header a:hover { background: #e3ebff; }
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
