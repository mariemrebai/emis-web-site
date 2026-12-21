import { Component, inject } from '@angular/core';
import { ContactComponent } from './contact.component';
import { IconComponent } from './icon.component';
import { STEPS } from '../company';
import { SiteService } from '../core/site.service';

@Component({
  selector: 'app-devis-page',
  imports: [ContactComponent, IconComponent],
  template: `
    <section class="page-hero">
      <div class="wrap">
        <p class="kicker">Devis gratuit</p>
        <h1>Demande de devis</h1>
        <p class="page-intro">Décrivez votre projet : installation, rénovation, photovoltaïque, automatisme ou maintenance. Nous revenons vers vous avec un prix clair, sans surprise.</p>
      </div>
    </section>

    <section class="section section-mist">
      <div class="wrap layout">
        <aside>
          <h2>Comment ça se passe</h2>
          <ol class="steps">
            @for (s of steps; track s.title; let i = $index) {
              <li><span class="n">{{ i + 1 }}</span><div><strong>{{ s.title }}</strong><p>{{ s.text }}</p></div></li>
            }
          </ol>

          <div class="direct">
            <h3>Besoin urgent ?</h3>
            <p>Aux horaires du bureau, appelez notre téléphone fixe :</p>
            @if (hours.length) { <p class="hours">@for (h of hours; track $index) { <span>{{ h }}</span> }</p> }
            <a class="btn btn-primary" [href]="tel(company.tel)"><app-icon name="phone" [size]="18" /> {{ company.tel }}</a>
            @if (company.gsm.length) {
              <p class="after">En dehors des horaires, pour une urgence :</p>
              @for (g of company.gsm; track g) { <a class="gsm" [href]="tel(g)"><app-icon name="mobile" [size]="16" /> {{ g }}</a> }
            }
          </div>
        </aside>

        <div class="form-card">
          <h2 class="form-title">Votre projet</h2>
          <p class="hint">Les champs marqués * sont obligatoires. Plus votre description est précise, plus le devis sera juste.</p>
          <app-contact [detailed]="true" />
        </div>
      </div>
    </section>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: .8fr 1.2fr; gap: 2.5rem; align-items: start; }
    @media (max-width: 900px) { .layout { grid-template-columns: 1fr; } .form-card { order: -1; } }
    aside h2, .form-title { font-size: 1.4rem; font-weight: 800; }
    .steps { list-style: none; margin: 1.25rem 0 0; padding: 0; display: grid; gap: 1rem; }
    .steps li { display: flex; gap: .9rem; align-items: flex-start; }
    .n { flex-shrink: 0; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--red); color: #fff; font: 700 1rem var(--font-display); }
    .steps strong { color: var(--ink); }
    .steps p { color: var(--muted); }
    .direct { margin-top: 2rem; background: var(--ink); color: #cdd8f5; border-radius: var(--radius); padding: 1.5rem; }
    .direct h3 { color: #fff; font-size: 1.2rem; }
    .direct p { margin: .4rem 0 1rem; }
    .direct p.after { margin: 1.2rem 0 0; }
    .direct .hours { margin: -.6rem 0 1rem; font-size: .9rem; color: #9fb0dc; }
    .direct .hours span { display: block; }
    .gsm { display: flex; align-items: center; gap: .4rem; margin-top: .6rem; color: #fff; font-weight: 600; text-decoration: none; }
    .hint { color: var(--muted); margin-top: .4rem; font-size: .95rem; }
  `,
})
export class DevisPageComponent {
  private site = inject(SiteService);
  get company() { return this.site.company(); }
  get hours() { return (this.company.hours || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean); }
  readonly steps = STEPS;
  tel(n: string) { return 'tel:' + n.replace(/\s/g, ''); }
}
