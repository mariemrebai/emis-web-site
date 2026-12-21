import { Component, HostListener, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from './icon.component';
import { IMAGES } from '../company';
import { SiteService } from '../core/site.service';

/** Cadre commun des pages publiques : en-tête, pied de page, barre d'appel mobile. */
@Component({
  selector: 'app-public-layout',
  imports: [IconComponent, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <a class="skip" href="#contenu">Aller au contenu</a>

    <header class="top" [class.scrolled]="scrolled()">
      <div class="wrap top-in">
        <a class="brand" routerLink="/" fragment="accueil" (click)="closeMenu()" aria-label="EMIS, accueil">
          @if (site.logo()) {
            <img class="brand-logo" [src]="site.logo()" alt="EMIS" />
          } @else {
            <span class="brand-mark" aria-hidden="true"><app-icon name="bolt" [size]="20" /></span>
            <span class="brand-name">EMIS</span>
          }
        </a>

        <button class="burger" type="button" (click)="toggleMenu()"
                [attr.aria-expanded]="menuOpen()" aria-controls="nav">{{ menuOpen() ? 'Fermer' : 'Menu' }}</button>

        <nav id="nav" [class.open]="menuOpen()" aria-label="Navigation principale">
          @for (l of anchors; track l.id) {
            <a routerLink="/" [fragment]="l.id" (click)="closeMenu()">{{ l.label }}</a>
          }
          <a routerLink="/offres" routerLinkActive="active" (click)="closeMenu()">Recrutement</a>
          <a routerLink="/contact" routerLinkActive="active" (click)="closeMenu()">Contact</a>
          <a class="nav-cta" routerLink="/devis" (click)="closeMenu()">Demander un devis</a>
        </nav>
      </div>
    </header>

    <main id="contenu">
      <router-outlet />
    </main>

    <footer class="foot">
      <div class="wrap foot-grid">
        <div>
          @if (site.logo()) {
            <img class="foot-logo" [src]="site.logo()" alt="EMIS" />
          } @else {
            <p class="foot-brand"><app-icon name="bolt" [size]="20" /> EMIS</p>
          }
          <p>{{ company.fullName }}</p>
          @if (company.social.linkedin || company.social.facebook) {
            <div class="social">
              @if (company.social.linkedin) {
                <a [href]="company.social.linkedin" target="_blank" rel="noopener" aria-label="EMIS sur LinkedIn"><app-icon name="linkedin" [size]="20" /></a>
              }
              @if (company.social.facebook) {
                <a [href]="company.social.facebook" target="_blank" rel="noopener" aria-label="EMIS sur Facebook"><app-icon name="facebook" [size]="20" /></a>
              }
            </div>
          }
        </div>
        <nav aria-label="Plan du site">
          <p class="foot-title">Plan du site</p>
          <a routerLink="/" fragment="a-propos">À propos</a>
          <a routerLink="/" fragment="metiers">Métiers</a>
          <a routerLink="/" fragment="etudes">Études</a>
          <a routerLink="/" fragment="secteurs">Secteurs</a>
          <a routerLink="/" fragment="references">Références</a>
          <a routerLink="/offres">Stage & recrutement</a>
          <a routerLink="/devis">Demande de devis</a>
          <a routerLink="/contact">Contact</a>
        </nav>
        <div>
          <p class="foot-title">Nous joindre</p>
          <p><a [href]="tel(company.tel)">{{ company.tel }}</a></p>
          <p><a [href]="'mailto:' + company.email">{{ company.email }}</a></p>
          <p>{{ company.address }}</p>
        </div>
      </div>
      <div class="wrap foot-bottom">
        <p>© {{ year }} {{ company.name }}</p>
        <p>MF : {{ company.taxId }}</p>
      </div>
    </footer>

    <div class="callbar">
      <a [href]="tel(company.tel)"><app-icon name="phone" [size]="18" /> Appeler</a>
      <a routerLink="/devis">Devis gratuit</a>
    </div>
  `,
  styleUrl: './layout.component.css',
})
export class PublicLayoutComponent {
  readonly site = inject(SiteService);
  get company() { return this.site.company(); }
  readonly images = IMAGES;
  readonly year = new Date().getFullYear();
  readonly menuOpen = signal(false);
  readonly scrolled = signal(false);
  readonly anchors = [
    { id: 'a-propos', label: 'À propos' },
    { id: 'metiers', label: 'Métiers' },
    { id: 'etudes', label: 'Études' },
    { id: 'secteurs', label: 'Secteurs' },
    { id: 'prestations', label: 'Prestations' },
    { id: 'references', label: 'Références' },
  ];

  @HostListener('window:scroll')
  onScroll() { this.scrolled.set(window.scrollY > 8); }

  toggleMenu() { this.menuOpen.update((v) => !v); }
  closeMenu() { this.menuOpen.set(false); }
  tel(n: string) { return 'tel:' + n.replace(/\s/g, ''); }
}
