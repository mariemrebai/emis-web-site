import { Component, computed, inject, signal } from '@angular/core';
import { SiteService } from '../core/site.service';

@Component({
  selector: 'app-references',
  template: `
    <section id="references" class="section">
      <div class="wrap">
        <header class="sec-head">
          <p class="kicker">Ils nous font confiance</p>
          <h2>Nos références</h2>
        </header>

        <div class="filters" role="group" aria-label="Filtrer par secteur">
          <button type="button" [class.on]="filter() === ''" [attr.aria-pressed]="filter() === ''" (click)="filter.set('')">
            Tous <span>{{ all().length }}</span>
          </button>
          @for (s of sectors(); track s.title) {
            <button type="button" [class.on]="filter() === s.title" [attr.aria-pressed]="filter() === s.title" (click)="filter.set(s.title)">
              {{ s.title }} <span>{{ count(s.title) }}</span>
            </button>
          }
        </div>

        <ul class="refs" [class.all]="expanded() || visible().length <= mobileLimit">
          @for (r of visible(); track $index) {
            <li>
              <div class="head">
                @if (r.logo) {
                  <img [src]="r.logo" [alt]="r.client" loading="lazy" />
                } @else {
                  <span class="avatar" aria-hidden="true">{{ initials(r.client) }}</span>
                }
                <div>
                  <h3>{{ r.client }}</h3>
                  <span class="tag">{{ r.sector }}</span>
                </div>
              </div>
              <p class="project">{{ r.project }}</p>
            </li>
          }
        </ul>
        @if (!expanded() && visible().length > mobileLimit) {
          <button type="button" class="more" (click)="expanded.set(true)">Voir les {{ visible().length }} références</button>
        }
      </div>
    </section>
  `,
  styles: `
    .filters { display: flex; flex-wrap: wrap; gap: .5rem; margin: -1rem 0 1.75rem; }
    .filters button { font: 500 1rem var(--font-body); padding: .55rem 1.1rem; border: 1px solid var(--line); border-radius: 999px; background: #fff; color: var(--ink); cursor: pointer; transition: all .15s; }
    .filters button span { color: var(--muted); font-size: .85rem; margin-left: .25rem; }
    .filters button:hover { border-color: var(--blue); }
    .filters button.on { background: var(--ink); border-color: var(--ink); color: #fff; }
    .filters button.on span { color: var(--sky); }

    .refs { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 1.25rem; }
    .refs > li { background: #fff; border: 1px solid var(--line); border-radius: var(--radius); padding: 1.1rem 1.2rem; box-shadow: var(--shadow); transition: transform .2s, box-shadow .2s; }
    .refs > li:hover { transform: translateY(-3px); box-shadow: var(--shadow-lg); }
    .head { display: flex; align-items: center; gap: .75rem; }
    .head img { height: 44px; width: 44px; object-fit: contain; }
    .avatar { flex-shrink: 0; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: var(--mist); color: var(--blue); font: 800 .95rem var(--font-display); }
    h3 { font-size: 1.05rem; font-weight: 700; }
    .tag { font-size: .75rem; font-weight: 700; color: var(--red); text-transform: uppercase; letter-spacing: .06em; }
    .project { margin-top: .75rem; color: var(--muted); font-size: .95rem; }
    .more { display: none; }

    /* Mobile : cartes plus compactes, 6 premières références puis bouton « Voir les … » */
    @media (max-width: 640px) {
      .filters { margin-top: -.5rem; }
      .refs { gap: .6rem; }
      .refs > li { padding: .8rem .95rem; }
      .project { margin-top: .4rem; font-size: .9rem; }
      .refs:not(.all) > li:nth-child(n + 7) { display: none; }
      .more { display: block; width: 100%; margin-top: 1rem; padding: .85rem; border: 1px solid var(--ink); border-radius: 10px; background: #fff; color: var(--ink); font: 600 1rem var(--font-body); cursor: pointer; }
    }
  `,
})
export class ReferencesComponent {
  private site = inject(SiteService);
  readonly all = this.site.references;
  readonly sectors = this.site.sectors;
  readonly filter = signal('');
  readonly expanded = signal(false);
  readonly mobileLimit = 6;
  readonly visible = computed(() => this.all().filter((r) => !this.filter() || r.sector === this.filter()));

  initials(name: string) {
    const words = name.replace(/^STE\s+/i, '').split(/[\s–-]+/).filter(Boolean);
    return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  }

  count(sector: string) { return this.all().filter((r) => r.sector === sector).length; }
}
