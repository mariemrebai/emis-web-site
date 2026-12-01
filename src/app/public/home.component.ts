import { Component, afterNextRender, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContactComponent } from './contact.component';
import { IconComponent } from './icon.component';
import { OffersTeaserComponent } from './offers-teaser.component';
import { ProcessComponent } from './process.component';
import { RealisationsComponent } from './realisations.component';
import { ReferencesComponent } from './references.component';
import { IMAGES, REASONS, SERVICES, STUDIES, VALUES } from '../company';
import { SiteService } from '../core/site.service';

@Component({
  selector: 'app-home',
  imports: [ContactComponent, IconComponent, OffersTeaserComponent, ProcessComponent, RealisationsComponent, ReferencesComponent, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  private site = inject(SiteService);
  get company() { return this.site.company(); }
  readonly images = IMAGES;
  readonly services = SERVICES;
  readonly studies = STUDIES;
  get sectors() { return this.site.sectors(); }
  readonly reasons = REASONS;
  readonly values = VALUES;
  get referenceCount() { return this.site.references().length; }
  readonly year = new Date().getFullYear();
  get mapsUrl() { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(this.company.address); }

  constructor() {
    // Apparition douce des blocs au défilement
    afterNextRender(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        }
      }, { rootMargin: '0px 0px -8% 0px' });
      document.querySelectorAll('app-home .section .wrap > *').forEach((el) => {
        el.classList.add('reveal');
        io.observe(el);
      });
    });
  }

  tel(n: string) { return 'tel:' + n.replace(/\s/g, ''); }
}
