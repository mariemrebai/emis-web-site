import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Offer } from '../core/models';

/** Section « Stage & recrutement » de l'accueil : les dernières offres et un lien vers la page complète. */
@Component({
  selector: 'app-offers-teaser',
  imports: [RouterLink],
  template: `
    <section id="recrutement" class="section section-ink">
      <div class="wrap">
        <header class="sec-head head">
          <div>
            <p class="kicker">Rejoignez-nous</p>
            <h2>Stage & recrutement</h2>
            <p class="section-intro">Étudiants, techniciens, ingénieurs : construisons ensemble les installations de demain.</p>
          </div>
          <a class="btn btn-primary" routerLink="/offres">
            {{ offers().length ? 'Voir toutes les offres' : 'Candidature spontanée' }}
          </a>
        </header>

        @if (offers().length) {
          <ul class="offers">
            @for (o of offers().slice(0, 3); track o.id) {
              <li>
                <span class="type" [class.job]="o.type === 'Emploi'">{{ o.type }}</span>
                <h3>{{ o.title }}</h3>
                <p class="meta">{{ o.place }}@if (o.duration) { · {{ o.duration }} }</p>
                <a class="more" routerLink="/offres" [queryParams]="{ offre: o.id }">Voir l’offre et postuler →</a>
              </li>
            }
          </ul>
          @if (offers().length > 3) {
            <p class="all"><a routerLink="/offres">+ {{ offers().length - 3 }} autre(s) offre(s)</a></p>
          }
        } @else if (loaded()) {
          <div class="empty">
            <p>Pas d’offre ouverte en ce moment, mais nous recevons avec plaisir les candidatures spontanées, pour un stage ou un emploi.</p>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1.5rem; }
    .offers { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
    @media (max-width: 900px) { .offers { grid-template-columns: 1fr; } }
    .offers li, .empty { background: rgba(255, 255, 255, .06); border: 1px solid rgba(255, 255, 255, .12); border-radius: var(--radius); padding: 1.4rem; }
    .type { display: inline-block; font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; padding: .2rem .6rem; border-radius: 999px; background: var(--red); color: #fff; }
    .type.job { background: #3ddc84; color: var(--ink); }
    h3 { font-size: 1.2rem; font-weight: 700; margin-top: .6rem; }
    .meta { color: var(--sky) !important; font-size: .9rem; margin-top: .2rem; }
    .more { display: inline-block; margin-top: 1rem; color: #fff; font-weight: 600; text-decoration: none; }
    .more:hover { text-decoration: underline; }
    .all { margin-top: 1rem; }
    .all a { color: #fff; font-weight: 600; }
  `,
})
export class OffersTeaserComponent {
  private api = inject(ApiService);
  readonly offers = signal<Offer[]>([]);
  readonly loaded = signal(false);

  constructor() {
    this.api.offers()
      .then((o) => this.offers.set(o))
      .catch(() => { /* serveur indisponible : la section reste simple */ })
      .finally(() => this.loaded.set(true));
  }
}
