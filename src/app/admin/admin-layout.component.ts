import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AdminService } from '../core/admin.service';
import { AuthService } from '../core/auth.service';
import { NotificationsService } from '../core/notifications.service';
import { quoteRef } from '../core/models';
import { SiteService } from '../core/site.service';
import { IconComponent } from '../public/icon.component';

@Component({
  selector: 'app-admin-layout',
  imports: [IconComponent, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="adm shell">
      <aside class="side" [class.open]="menu()">
        <a class="brand" routerLink="/admin">
          @if (logo()) { <img [src]="logo()" alt="EMIS" /> }
          <span>Administration</span>
        </a>
        <nav aria-label="Menu admin">
          <a routerLink="/admin" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }"><app-icon name="grid" [size]="19" /><span>Tableau de bord</span></a>
          <a routerLink="/admin/devis" routerLinkActive="on"><app-icon name="file" [size]="19" /><span>Devis et consultations</span>
            @if (badges().quotes) { <b class="count">{{ badges().quotes }}</b> }
          </a>
          <a routerLink="/admin/candidatures" routerLinkActive="on"><app-icon name="users" [size]="19" /><span>Candidatures</span>
            @if (badges().applications) { <b class="count">{{ badges().applications }}</b> }
          </a>
          <a routerLink="/admin/offres" routerLinkActive="on"><app-icon name="briefcase" [size]="19" /><span>Offres d’emploi</span></a>
          <p class="group">Contenu du site</p>
          <a routerLink="/admin/references" routerLinkActive="on"><app-icon name="award" [size]="19" /><span>Références clients</span></a>
          <a routerLink="/admin/secteurs" routerLinkActive="on"><app-icon name="layers" [size]="19" /><span>Secteurs</span></a>
          <a routerLink="/admin/coordonnees" routerLinkActive="on"><app-icon name="card" [size]="19" /><span>Coordonnées & logo</span></a>
        </nav>

      </aside>

      @if (menu()) { <button type="button" class="backdrop" aria-label="Fermer le menu" (click)="menu.set(false)"></button> }

      <div class="main">
        <header class="topbar">
          <button type="button" class="menu-btn" (click)="menu.set(!menu())" [attr.aria-expanded]="menu()">Menu</button>
          <strong class="mob-title">EMIS · Admin</strong>
          <!-- Résumé utile : date du jour et demandes en attente (cliquables) -->
          <div class="summary">
            <p class="hello">Bonjour {{ auth.user() }} · <span>{{ today }}</span></p>
            <div class="todo">
              @if (badges().quotes) {
                <a class="todo-item red" routerLink="/admin/devis"><app-icon name="file" [size]="16" /> {{ badges().quotes }} {{ badges().quotes > 1 ? 'demandes de devis à traiter' : 'demande de devis à traiter' }}</a>
              }
              @if (badges().applications) {
                <a class="todo-item blue" routerLink="/admin/candidatures"><app-icon name="users" [size]="16" /> {{ badges().applications }} {{ badges().applications > 1 ? 'nouvelles candidatures' : 'nouvelle candidature' }}</a>
              }
              @if (!badges().quotes && !badges().applications) {
                <span class="todo-item ok">✓ Tout est à jour : aucune demande en attente</span>
              }
            </div>
          </div>

          <div class="actions">
            <!-- Notifications de cet appareil -->
            <div class="pop-wrap">
              <button type="button" class="icon-btn" (click)="toggle('notif')" [attr.aria-expanded]="open() === 'notif'"
                      [title]="push.state() === 'on' ? 'Notifications actives' : 'Notifications'" aria-label="Notifications">
                <app-icon name="bell" [size]="20" />
                @if (push.state() === 'on') { <span class="dot on"></span> } @else if (push.state() === 'off') { <span class="dot"></span> }
              </button>
              @if (open() === 'notif') {
                <div class="pop">
                  <p class="pop-title">Notifications</p>
                  @switch (push.state()) {
                    @case ('on') {
                      <p>Actives sur cet appareil : vous êtes prévenu à chaque nouvelle demande, même site fermé.</p>
                      <div class="pop-btns">
                        <button type="button" class="b b-line b-sm" (click)="push.test()">Tester</button>
                        <button type="button" class="b b-line b-sm" (click)="push.disable()" [disabled]="push.busy()">Désactiver</button>
                      </div>
                    }
                    @case ('off') {
                      <p>Recevez une alerte sur cet appareil à chaque nouvelle demande, même site fermé.</p>
                      <div class="pop-btns"><button type="button" class="b b-primary b-sm" (click)="push.enable()" [disabled]="push.busy()">Activer sur cet appareil</button></div>
                    }
                    @case ('denied') { <p>Bloquées par le navigateur : autorisez les notifications pour ce site dans ses réglages (cadenas à gauche de l’adresse).</p> }
                    @case ('ios-install') { <p>Sur iPhone : touchez Partager puis « Sur l’écran d’accueil », ouvrez EMIS Admin depuis l’écran d’accueil, puis activez ici.</p> }
                    @default { <p>Non disponibles sur ce navigateur. Les alertes s’affichent quand l’espace admin est ouvert.</p> }
                  }
                  @if (push.message()) { <p class="pop-msg">{{ push.message() }}</p> }
                </div>
              }
            </div>

            <a class="icon-btn" href="/" target="_blank" rel="noopener" title="Voir le site" aria-label="Voir le site"><app-icon name="external" [size]="19" /></a>

            <!-- Compte -->
            <div class="pop-wrap">
              <button type="button" class="user-btn" (click)="toggle('user')" [attr.aria-expanded]="open() === 'user'" aria-label="Mon compte">
                <span class="avatar">{{ (auth.user() || 'A').charAt(0).toUpperCase() }}</span>
                <span class="user-name">{{ auth.user() }}</span>
              </button>
              @if (open() === 'user') {
                <div class="pop pop-user">
                  <p class="pop-title">Connecté : {{ auth.user() }}</p>
                  <button type="button" class="pop-link out" (click)="auth.logout()"><app-icon name="logout" [size]="17" /> Se déconnecter</button>
                </div>
              }
            </div>
          </div>
        </header>
        <div class="content"><router-outlet /></div>
      </div>
    </div>

    <!-- Alertes des nouvelles demandes reçues pendant que l'espace admin est ouvert -->
    <div class="toasts" aria-live="polite">
      @for (t of toasts(); track t.key) {
        <div class="toast">
          <a [routerLink]="t.link" [queryParams]="{ id: t.id }" (click)="dismiss(t.key)">
            <strong>{{ t.title }}</strong>
            <span>{{ t.body }}</span>
          </a>
          <button type="button" aria-label="Fermer" (click)="dismiss(t.key)">×</button>
        </div>
      }
    </div>
  `,
  styles: `
    .shell { display: grid; grid-template-columns: 248px 1fr; min-height: 100vh; background: var(--bg); }
    .side { background: linear-gradient(180deg, #0b1d4d 0%, #081740 100%); color: #cdd8f5; display: flex; flex-direction: column; padding: 1.1rem .9rem; position: sticky; top: 0; height: 100vh; overflow-y: auto; }
    .brand { display: flex; flex-direction: column; gap: .45rem; padding: .2rem .6rem 1.1rem; border-bottom: 1px solid rgba(255, 255, 255, .08); text-decoration: none; }
    .brand img { height: 50px; width: fit-content; }
    .brand span { font: 700 .72rem var(--font-body); letter-spacing: .16em; text-transform: uppercase; color: #8fa6e0; }
    nav { display: flex; flex-direction: column; gap: .15rem; margin-top: .9rem; }
    nav a { position: relative; display: flex; align-items: center; gap: .75rem; padding: .6rem .75rem; border-radius: 10px; color: #c7d3f3; text-decoration: none; font-weight: 500; font-size: .95rem; transition: background .15s, color .15s; }
    nav a app-icon { color: #8fa6e0; transition: color .15s; }
    nav a span { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    nav a:hover { background: rgba(255, 255, 255, .06); color: #fff; }
    nav a:hover app-icon { color: #fff; }
    nav a.on { background: rgba(255, 255, 255, .11); color: #fff; font-weight: 600; }
    nav a.on app-icon { color: #ff6b75; }
    nav a.on::before { content: ''; position: absolute; left: -.9rem; top: .45rem; bottom: .45rem; width: 4px; border-radius: 0 4px 4px 0; background: var(--red); }
    .group { margin: 1rem 0 .35rem; padding: 0 .75rem; font-size: .7rem; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #6f86c4; }
    .count { min-width: 1.4rem; text-align: center; background: var(--red); color: #fff; font-size: .72rem; font-weight: 700; border-radius: 999px; padding: .1rem .45rem; }
    .side :focus-visible { outline-color: #fff; }
    /* Ordinateur : pas de bande, juste un petit groupe de boutons en haut à droite, sur le fond de la page */
    /* Barre du haut : bleu très clair, chemin de la page à gauche, boutons à droite */
    .topbar { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 1rem; height: 62px; padding: 0 clamp(1rem, 3vw, 2rem); background: #dde7fb; border-bottom: 1px solid #c7d6f6; }
    .summary { display: flex; align-items: center; gap: 1.25rem; min-width: 0; }
    .hello { font-size: .92rem; font-weight: 600; color: var(--ink); white-space: nowrap; }
    .hello span { font-weight: 400; color: #5a6a93; }
    .todo { display: flex; gap: .5rem; min-width: 0; overflow: hidden; }
    .todo-item { display: inline-flex; align-items: center; gap: .4rem; padding: .32rem .8rem; border-radius: 999px; font-size: .85rem; font-weight: 600; white-space: nowrap; text-decoration: none; background: #fff; border: 1px solid #c7d6f6; }
    .todo-item.red { color: #b3121d; border-color: #f3c2c6; }
    .todo-item.blue { color: var(--blue); }
    a.todo-item:hover { box-shadow: 0 2px 8px rgba(10, 30, 79, .1); }
    .todo-item.ok { color: #11733f; border-color: #bfe8cf; background: #effaf3; font-weight: 500; }
    @media (max-width: 1200px) { .hello { display: none; } }
    .menu-btn, .mob-title { display: none; }
    .actions { margin-left: auto; display: flex; align-items: center; gap: .25rem; }
    .icon-btn { position: relative; display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 10px; background: none; color: #3d4f80; cursor: pointer; text-decoration: none; transition: background .15s, color .15s; }
    .icon-btn:hover, .icon-btn[aria-expanded=true] { background: #fff; color: var(--blue); box-shadow: 0 2px 8px rgba(10, 30, 79, .08); }
    .dot { position: absolute; top: 9px; right: 9px; width: 8px; height: 8px; border-radius: 50%; background: #f5a524; box-shadow: 0 0 0 2px #dde7fb; }
    .dot.on { background: #18a058; }
    .user-btn { display: flex; align-items: center; gap: .5rem; margin-left: .35rem; padding: .22rem .85rem .22rem .22rem; border: 1px solid #d5e0f7; border-radius: 999px; background: #fff; color: var(--ink); font: 600 .9rem var(--font-body); cursor: pointer; transition: border-color .15s, box-shadow .15s; }
    .user-btn:hover, .user-btn[aria-expanded=true] { border-color: var(--blue); box-shadow: 0 2px 8px rgba(10, 30, 79, .08); }
    .avatar { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--red); color: #fff; font-weight: 700; font-size: .85rem; }
    .pop-wrap { position: relative; }
    .pop { position: absolute; right: 0; top: calc(100% + .5rem); z-index: 40; width: 300px; padding: 1rem; background: #fff; border: 1px solid #e3e8f3; border-radius: 12px; box-shadow: 0 16px 40px rgba(10, 30, 79, .16); font-size: .9rem; color: var(--text); display: grid; gap: .6rem; }
    .pop-user { width: 220px; padding: .6rem; }
    .pop-title { font-weight: 700; color: var(--ink); }
    .pop-user .pop-title { padding: .3rem .5rem; font-weight: 600; color: var(--muted); font-size: .85rem; }
    .pop-btns { display: flex; gap: .5rem; }
    .pop-msg { color: #11733f; font-size: .85rem; }
    .pop-link { display: flex; align-items: center; gap: .6rem; width: 100%; padding: .55rem .5rem; border: 0; border-radius: 8px; background: none; font: 500 .92rem var(--font-body); text-align: left; cursor: pointer; color: var(--ink); }
    .pop-link:hover { background: var(--mist); }
    .pop-link.out { color: #b3121d; }
    .toasts { position: fixed; right: 1rem; bottom: 1rem; z-index: 50; display: grid; gap: .6rem; width: min(360px, calc(100vw - 2rem)); }
    .toast { display: flex; align-items: flex-start; gap: .5rem; background: #fff; border-left: 5px solid var(--red); border-radius: 10px; box-shadow: 0 12px 32px rgba(10, 30, 79, .25); padding: .8rem .8rem .8rem 1rem; animation: pop .25s ease-out; }
    .toast a { flex: 1; display: grid; gap: .2rem; color: var(--text); text-decoration: none; }
    .toast strong { color: var(--ink); }
    .toast span { font-size: .9rem; color: var(--muted); }
    .toast button { background: none; border: 0; font-size: 1.3rem; line-height: 1; color: var(--muted); cursor: pointer; }
    @keyframes pop { from { transform: translateY(12px); opacity: 0; } }
    .main { min-width: 0; }
    .content { padding: clamp(1rem, 2.5vw, 1.75rem) clamp(1rem, 3vw, 2rem) clamp(1rem, 3vw, 2rem); max-width: 1400px; }
    .backdrop { display: none; }
    @media (max-width: 860px) {
      .shell { grid-template-columns: 1fr; }
      .side { display: none; position: fixed; top: 0; bottom: 0; left: 0; width: min(280px, 82vw); z-index: 30; overflow-y: auto; box-shadow: 8px 0 30px rgba(0, 0, 0, .3); }
      .side.open { display: flex; }
      .backdrop { display: block; position: fixed; inset: 0; z-index: 25; border: 0; padding: 0; background: rgba(10, 30, 79, .55); cursor: pointer; }
      .content { padding: 1rem; }
      .topbar { height: auto; padding: .6rem 1rem; background: var(--ink); border-bottom: 0; }
      .summary { display: none; }
      .icon-btn { color: #fff; }
      .icon-btn:hover, .icon-btn[aria-expanded=true] { background: rgba(255, 255, 255, .12); color: #fff; }
      .dot { box-shadow: 0 0 0 2px var(--ink); }
      .icon-btn:hover, .icon-btn[aria-expanded=true] { box-shadow: none; }
      .content { padding-top: 1rem; }
      .menu-btn { display: block; background: rgba(255, 255, 255, .12); color: #fff; border: 0; border-radius: 8px; padding: .45rem .9rem; font: 600 .95rem var(--font-body); cursor: pointer; }
      .mob-title { display: block; color: #fff; }
      .user-btn { padding: 0; border: 0; background: none; }
      .user-name { display: none; }
    }
  `,
})
export class AdminLayoutComponent {
  readonly auth = inject(AuthService);
  private admin = inject(AdminService);
  readonly logo = inject(SiteService).logo;
  readonly menu = signal(false);
  /** Date du jour, ex. « jeudi 17 décembre » */
  readonly today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  /** Menu déroulant ouvert dans la barre du haut */
  readonly open = signal<'' | 'notif' | 'user'>('');

  toggle(p: 'notif' | 'user') { this.open.update((o) => (o === p ? '' : p)); }

  @HostListener('document:click', ['$event'])
  closeOutside(e: MouseEvent) {
    if (this.open() && !(e.target as HTMLElement).closest('.pop-wrap')) this.open.set('');
  }

  @HostListener('document:keydown.escape')
  closeOnEscape() { this.open.set(''); }
  readonly badges = signal({ applications: 0, quotes: 0 });

  readonly push = inject(NotificationsService);
  readonly toasts = signal<Toast[]>([]);
  private router = inject(Router);
  /** Dernières demandes déjà vues (null : pas encore chargé, on ne signale rien au premier chargement) */
  private lastQuote: number | null = null;
  private lastApp: number | null = null;
  private readonly baseTitle = document.title;

  constructor() {
    this.refresh();
    this.push.init();
    this.admin.me().then((r) => this.auth.user.set(r.user)).catch(() => {});
    // Ferme le menu mobile et met à jour les compteurs à chaque changement de page
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => {
      this.menu.set(false);
      this.open.set('');
      this.refresh();
    });

    // Vérifie les nouvelles demandes toutes les 30 s, et dès que l'onglet redevient visible
    const timer = setInterval(() => this.refresh(), 30_000);
    const onVisible = () => { if (document.visibilityState === 'visible') this.refresh(); };
    document.addEventListener('visibilitychange', onVisible);

    // Clic sur une notification alors que l'espace admin est ouvert : on ouvre la demande ici
    const onMessage = (e: MessageEvent) => { if (e.data?.type === 'emis-open') this.router.navigateByUrl(e.data.url); };
    navigator.serviceWorker?.addEventListener('message', onMessage);

    // Manifeste « EMIS Admin » : permet d'installer l'espace admin sur l'écran d'accueil (exigé par l'iPhone)
    const manifest = Object.assign(document.createElement('link'), { rel: 'manifest', href: '/admin.webmanifest' });
    document.head.appendChild(manifest);

    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      navigator.serviceWorker?.removeEventListener('message', onMessage);
      manifest.remove();
      document.title = this.baseTitle;
    });
  }

  dismiss(key: string) { this.toasts.update((l) => l.filter((t) => t.key !== key)); }

  private refresh() {
    this.admin.stats()
      .then((s) => {
        this.badges.set({ applications: s.applicationsNew, quotes: s.quotesNew });
        const total = s.applicationsNew + s.quotesNew;
        document.title = total ? `(${total}) ${this.baseTitle}` : this.baseTitle;

        const fresh: Toast[] = [];
        if (this.lastQuote !== null) {
          for (const q of s.recentQuotes.filter((x) => x.id > this.lastQuote!).reverse()) {
            const ref = quoteRef(q);
            fresh.push({
              key: 'q' + q.id, id: q.id, link: '/admin/devis',
              title: q.kind === 'consultation' ? `Nouvelle consultation ${ref}` : `Nouvelle demande de devis ${ref}`,
              body: [q.name, q.company, q.service].filter(Boolean).join(' – '),
            });
          }
        }
        if (this.lastApp !== null) {
          for (const a of s.recentApplications.filter((x) => x.id > this.lastApp!).reverse()) {
            fresh.push({ key: 'a' + a.id, id: a.id, link: '/admin/candidatures', title: 'Nouvelle candidature', body: `${a.name} – ${a.offer_title}` });
          }
        }
        this.lastQuote = Math.max(this.lastQuote ?? 0, ...s.recentQuotes.map((x) => x.id));
        this.lastApp = Math.max(this.lastApp ?? 0, ...s.recentApplications.map((x) => x.id));

        if (fresh.length) {
          this.toasts.update((l) => [...l, ...fresh].slice(-4));
          for (const t of fresh) {
            setTimeout(() => this.dismiss(t.key), 15_000);
            this.push.showLocal(t.title, t.body, `${t.link}?id=${t.id}`, t.key);
          }
          beep();
        }
      })
      .catch(() => {});
  }
}

interface Toast { key: string; id: number; link: string; title: string; body: string; }

/** Petit son d'alerte (deux notes), sans fichier audio. */
function beep() {
  try {
    const ctx = new AudioContext();
    [880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.17);
    });
    setTimeout(() => ctx.close(), 600);
  } catch { /* son bloqué par le navigateur : l'alerte reste visible */ }
}
