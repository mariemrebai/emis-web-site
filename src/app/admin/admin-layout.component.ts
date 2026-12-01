import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AdminService } from '../core/admin.service';
import { AuthService } from '../core/auth.service';
import { IMAGES } from '../company';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="adm shell">
      <aside class="side" [class.open]="menu()">
        <div class="brand">
          @if (logo) { <img [src]="logo" alt="EMIS" /> }
          <span>Administration</span>
        </div>
        <nav aria-label="Menu admin">
          <a routerLink="/admin" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }">Tableau de bord</a>
          <a routerLink="/admin/offres" routerLinkActive="on">Offres d’emploi</a>
          <a routerLink="/admin/candidatures" routerLinkActive="on">Candidatures
            @if (badges().applications) { <span class="count">{{ badges().applications }}</span> }
          </a>
          <a routerLink="/admin/devis" routerLinkActive="on">Demandes de devis
            @if (badges().quotes) { <span class="count">{{ badges().quotes }}</span> }
          </a>
          <p class="group">Contenu du site</p>
          <a routerLink="/admin/references" routerLinkActive="on">Références clients</a>
          <a routerLink="/admin/secteurs" routerLinkActive="on">Secteurs</a>
          <a routerLink="/admin/coordonnees" routerLinkActive="on">Coordonnées</a>
        </nav>
        <div class="side-foot">
          @if (auth.user()) { <p class="who">Connecté : {{ auth.user() }}</p> }
          <a href="/" target="_blank" rel="noopener">Voir le site ↗</a>
          <button type="button" (click)="auth.logout()">Se déconnecter</button>
        </div>
      </aside>

      @if (menu()) { <button type="button" class="backdrop" aria-label="Fermer le menu" (click)="menu.set(false)"></button> }

      <div class="main">
        <header class="mob">
          <button type="button" (click)="menu.set(!menu())" [attr.aria-expanded]="menu()">Menu</button>
          <strong>EMIS · Admin</strong>
        </header>
        <div class="content"><router-outlet /></div>
      </div>
    </div>
  `,
  styles: `
    .shell { display: grid; grid-template-columns: 250px 1fr; min-height: 100vh; background: var(--bg); }
    .side { background: var(--ink); color: #cdd8f5; display: flex; flex-direction: column; padding: 1.25rem 1rem; position: sticky; top: 0; height: 100vh; }
    .brand { display: flex; flex-direction: column; gap: .6rem; padding: 0 .5rem 1.25rem; border-bottom: 1px solid rgba(255, 255, 255, .1); }
    .brand img { height: 52px; width: fit-content; background: #fff; padding: .3rem .5rem; border-radius: 8px; }
    .brand span { font: 700 .8rem var(--font-body); letter-spacing: .12em; text-transform: uppercase; color: var(--sky); }
    nav { display: flex; flex-direction: column; gap: .2rem; margin-top: 1rem; }
    nav a { display: flex; align-items: center; justify-content: space-between; padding: .65rem .8rem; border-radius: 8px; color: #dbe5ff; text-decoration: none; font-weight: 500; }
    nav a:hover { background: rgba(255, 255, 255, .08); }
    nav a.on { background: rgba(255, 255, 255, .14); color: #fff; }
    .group { margin: .9rem 0 .5rem; padding: .75rem .8rem; border-top: 1px solid rgba(255, 255, 255, .14); border-bottom: 1px solid rgba(255, 255, 255, .14); font-size: .75rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--sky); }
    .count { background: var(--red); color: #fff; font-size: .75rem; font-weight: 700; border-radius: 999px; padding: .05rem .5rem; }
    .side-foot { margin-top: auto; display: grid; gap: .5rem; padding: 1rem .5rem 0; border-top: 1px solid rgba(255, 255, 255, .1); font-size: .9rem; }
    .who { color: var(--sky); }
    .side-foot a { color: #dbe5ff; }
    .side-foot button { text-align: left; background: none; border: 0; color: #ff8a92; font: 600 .9rem var(--font-body); cursor: pointer; padding: 0; }
    .side :focus-visible { outline-color: #fff; }
    .main { min-width: 0; }
    .content { padding: clamp(1rem, 3vw, 2rem); max-width: 1400px; }
    .mob, .backdrop { display: none; }
    @media (max-width: 860px) {
      .shell { grid-template-columns: 1fr; }
      .side { display: none; position: fixed; top: 0; bottom: 0; left: 0; width: min(280px, 82vw); z-index: 30; overflow-y: auto; box-shadow: 8px 0 30px rgba(0, 0, 0, .3); }
      .side.open { display: flex; }
      .backdrop { display: block; position: fixed; inset: 0; z-index: 25; border: 0; padding: 0; background: rgba(10, 30, 79, .55); cursor: pointer; }
      .content { padding: 1rem; }
      .mob { display: flex; align-items: center; gap: 1rem; padding: .75rem 1rem; background: var(--ink); color: #fff; position: sticky; top: 0; z-index: 20; }
      .mob button { background: rgba(255, 255, 255, .12); color: #fff; border: 0; border-radius: 8px; padding: .45rem .9rem; font: 600 .95rem var(--font-body); }
    }
  `,
})
export class AdminLayoutComponent {
  readonly auth = inject(AuthService);
  private admin = inject(AdminService);
  readonly logo = IMAGES.logo;
  readonly menu = signal(false);
  readonly badges = signal({ applications: 0, quotes: 0 });

  constructor() {
    this.refresh();
    this.admin.me().then((r) => this.auth.user.set(r.user)).catch(() => {});
    // Ferme le menu mobile et met à jour les compteurs à chaque changement de page
    inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => {
      this.menu.set(false);
      this.refresh();
    });
  }

  private refresh() {
    this.admin.stats()
      .then((s) => this.badges.set({ applications: s.applicationsNew, quotes: s.quotesNew }))
      .catch(() => {});
  }
}
