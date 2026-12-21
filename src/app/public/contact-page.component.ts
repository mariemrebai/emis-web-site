import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContactComponent } from './contact.component';
import { ContactInfosComponent } from './contact-infos.component';

/** Page Contact : horaires, téléphones (fixe et urgences), email, adresse et demande de consultation. */
@Component({
  selector: 'app-contact-page',
  imports: [ContactComponent, ContactInfosComponent, RouterLink],
  template: `
    <section class="page-hero">
      <div class="wrap">
        <p class="kicker">Contact</p>
        <h1>Contactez EMIS</h1>
        <p class="page-intro">Notre bureau vous répond aux horaires d’ouverture. En dehors de ces horaires, pour une urgence, appelez directement nos mobiles.</p>
      </div>
    </section>

    <section class="section section-mist">
      <div class="wrap layout">
        <app-contact-infos />
        <div class="form-card">
          <h2 class="form-title">Demande de consultation</h2>
          <p class="hint">Une question, un conseil technique, un dépannage ? Écrivez-nous. Pour chiffrer un projet, utilisez notre <a routerLink="/devis">formulaire de devis</a>.</p>
          <app-contact />
        </div>
      </div>
    </section>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: .9fr 1.1fr; gap: 2rem; align-items: start; }
    @media (max-width: 860px) { .layout { grid-template-columns: 1fr; } }
    .form-title { font-size: 1.4rem; font-weight: 800; color: var(--ink); }
    .hint { color: var(--muted); margin-top: .4rem; font-size: .95rem; }
    .hint a { color: var(--blue); font-weight: 600; }
  `,
})
export class ContactPageComponent {}
