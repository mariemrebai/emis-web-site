import { Component, computed, inject } from '@angular/core';
import { IconComponent } from './icon.component';
import { SiteService } from '../core/site.service';

/** Coordonnées d'EMIS (horaires, téléphones, email, adresse, fax) : page d'accueil et page Contact. */
@Component({
  selector: 'app-contact-infos',
  imports: [IconComponent],
  template: `
    <ul class="infos">
      @if (hours().length) {
        <li>
          <span class="ico"><app-icon name="clock" /></span>
          <div>
            <small>Horaires du bureau</small>
            @for (h of hours(); track $index) { <span>{{ h }}</span> }
          </div>
        </li>
      }
      <li>
        <span class="ico"><app-icon name="phone" /></span>
        <div>
          <small>Téléphone fixe@if (hours().length) { · aux horaires du bureau }</small>
          <a [href]="tel(company.tel)">{{ company.tel }}</a>
        </div>
      </li>
      @if (company.gsm.length) {
        <li class="urgent">
          <span class="ico"><app-icon name="mobile" /></span>
          <div>
            <small>Urgences, en dehors des horaires</small>
            @for (g of company.gsm; track g) { <a [href]="tel(g)">{{ g }}</a> }
          </div>
        </li>
      }
      <li>
        <span class="ico"><app-icon name="mail" /></span>
        <div><small>Email</small><a [href]="'mailto:' + company.email">{{ company.email }}</a></div>
      </li>
      <li>
        <span class="ico"><app-icon name="pin" /></span>
        <div>
          <small>Adresse</small>
          <span>{{ company.address }}</span>
          <a class="map-link" [href]="mapsUrl" target="_blank" rel="noopener">Voir sur la carte</a>
        </div>
      </li>
      @if (company.fax) {
        <li>
          <span class="ico"><app-icon name="fax" /></span>
          <div><small>Fax</small><span>{{ company.fax }}</span></div>
        </li>
      }
    </ul>
  `,
  styles: `
    .infos { list-style: none; margin: 0; padding: 0; display: grid; gap: .75rem; }
    .infos li { display: flex; gap: 1rem; align-items: flex-start; background: #fff; box-shadow: var(--shadow); border-radius: var(--radius); padding: 1rem 1.1rem; }
    .infos .ico { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: 12px; background: var(--mist); color: var(--blue); }
    .infos .urgent .ico { background: #fde8ea; color: var(--red); }
    .infos small { display: block; color: var(--muted); font-size: .85rem; }
    .infos div > a, .infos div > span { display: block; color: var(--ink); font-weight: 600; text-decoration: none; }
    .infos div > a:hover { color: var(--blue); }
    .infos div > a.map-link { margin-top: .25rem; font-weight: 500; color: var(--blue); font-size: .95rem; }
  `,
})
export class ContactInfosComponent {
  private site = inject(SiteService);
  get company() { return this.site.company(); }
  /** Horaires : une ligne par période (ex. « Lundi – vendredi : 8h – 17h ») */
  readonly hours = computed(() => (this.site.company().hours || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
  get mapsUrl() { return this.company.map || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(this.company.address); }
  tel(n: string) { return 'tel:' + n.replace(/\s/g, ''); }
}
