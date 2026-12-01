import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, errorMessage } from '../core/api.service';
import { PROJECTS } from '../company';
import { SiteService } from '../core/site.service';

type Status = 'idle' | 'sending' | 'sent' | 'error';

export const DEADLINES = ['Urgent (dépannage)', 'Sous 1 mois', '1 à 3 mois', 'Plus de 3 mois', 'Pas encore défini'];

/**
 * Formulaire de demande de devis, enregistré dans l'espace admin.
 * `detailed` ajoute société, secteur, lieu et délai (page /devis).
 */
@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule],
  template: `
    @if (status() === 'sent') {
      <div class="done" role="status">
        <span class="check" aria-hidden="true">✓</span>
        <h3>Demande envoyée</h3>
        <p>Merci {{ sentName() }}. EMIS vous recontacte rapidement.</p>
        @if (ref()) { <p class="ref">Votre référence : <strong>{{ ref() }}</strong></p> }
        <button type="button" class="link" (click)="reset()">Envoyer une autre demande</button>
      </div>
    } @else {
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="row">
          <div>
            <label for="q-nom">Nom *</label>
            <input id="q-nom" formControlName="name" autocomplete="name" />
            @if (f.name.touched && f.name.invalid) { <p class="err">Indiquez votre nom.</p> }
          </div>
          <div>
            <label for="q-tel">Téléphone *</label>
            <input id="q-tel" type="tel" formControlName="phone" autocomplete="tel" />
            @if (f.phone.touched && f.phone.invalid) { <p class="err">Indiquez un numéro pour vous rappeler.</p> }
          </div>
        </div>

        <div class="row">
          <div>
            <label for="q-email">Email</label>
            <input id="q-email" type="email" formControlName="email" autocomplete="email" />
            @if (f.email.touched && f.email.invalid) { <p class="err">Cette adresse email n’est pas valide.</p> }
          </div>
          @if (detailed()) {
            <div>
              <label for="q-societe">Société</label>
              <input id="q-societe" formControlName="company" autocomplete="organization" />
            </div>
          }
        </div>

        <div class="row">
          @if (detailed()) {
            <div>
              <label for="q-secteur">Secteur</label>
              <select id="q-secteur" formControlName="sector">
                <option value="">Choisir…</option>
                @for (s of sectors; track s.title) { <option [value]="s.title">{{ s.title }}</option> }
                <option value="Particulier">Particulier</option>
                <option value="Autre">Autre</option>
              </select>
            </div>
          }
          <div [class.full]="!detailed()">
            <label for="q-service">Service concerné</label>
            <select id="q-service" formControlName="service">
              <option value="">Je ne sais pas encore</option>
              @for (s of services; track s) { <option [value]="s">{{ s }}</option> }
            </select>
          </div>
        </div>

        @if (detailed()) {
          <div class="row">
            <div>
              <label for="q-lieu">Lieu du chantier</label>
              <input id="q-lieu" formControlName="location" placeholder="Ex. : Sfax, zone industrielle" />
            </div>
            <div>
              <label for="q-delai">Délai souhaité</label>
              <select id="q-delai" formControlName="deadline">
                <option value="">Choisir…</option>
                @for (d of deadlines; track d) { <option [value]="d">{{ d }}</option> }
              </select>
            </div>
          </div>
        }

        <label for="q-message">Votre besoin *</label>
        <textarea id="q-message" [rows]="detailed() ? 7 : 5" formControlName="message"
                  [placeholder]="detailed() ? 'Décrivez les travaux : type de bâtiment, puissance, équipements, surface…' : ''"></textarea>
        @if (f.message.touched && f.message.invalid) { <p class="err">Décrivez votre besoin en quelques mots (10 caractères minimum).</p> }

        <!-- Piège à robots : champ invisible pour les humains -->
        <input class="hp" type="text" formControlName="site" tabindex="-1" autocomplete="off" aria-hidden="true" />

        <button type="submit" [disabled]="status() === 'sending'">
          {{ status() === 'sending' ? 'Envoi en cours…' : 'Envoyer la demande de devis' }}
        </button>

        @if (status() === 'error') {
          <p class="ko" role="alert">
            {{ error() }} Réessayez, appelez-nous au {{ company.tel }}
            ou <a [href]="mailtoLink()">envoyez la demande par email</a>.
          </p>
        }
      </form>
    }
  `,
  styles: `
    form { display: grid; gap: .4rem; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 0 1rem; }
    .row > div { display: grid; gap: .4rem; align-content: start; }
    .row > .full { grid-column: 1 / -1; }
    @media (max-width: 520px) { .row { grid-template-columns: 1fr; } }
    label { font-weight: 600; color: var(--ink); margin-top: .8rem; font-size: .95rem; }
    input, select, textarea { font: inherit; padding: .75rem .9rem; border: 1px solid var(--line); border-radius: 10px; transition: border-color .15s, box-shadow .15s; background: #fff; color: var(--text); width: 100%; }
    input:focus, select:focus, textarea:focus { border-color: var(--blue); box-shadow: 0 0 0 4px rgba(35, 80, 216, .12); outline: none; }
    ::placeholder { color: #9aa4bf; }
    .hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
    .err { color: #b3121d; font-size: .95rem; }
    button[type=submit] { margin-top: 1.2rem; width: 100%; background: var(--red); color: #fff; border: 0; border-radius: 10px; padding: 1rem 1.6rem; box-shadow: 0 8px 24px rgba(229, 32, 46, .3); transition: background .15s, opacity .15s; font: 600 1rem var(--font-body); cursor: pointer; }
    button[type=submit]:hover { background: #c4131f; }
    button[type=submit]:disabled { opacity: .7; cursor: wait; }
    .ko { margin-top: 1rem; padding: .8rem 1rem; background: #fde8ea; border-left: 4px solid var(--red); border-radius: 8px; }
    .ko a { color: var(--ink); font-weight: 600; }

    .done { text-align: center; padding: 2rem 1rem; }
    .check { display: inline-grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; background: #e3f8ec; color: #18a058; font-size: 2rem; font-weight: 700; margin-bottom: 1rem; }
    .done h3 { font-size: 1.5rem; font-weight: 800; }
    .done p { color: var(--muted); margin-top: .5rem; }
    .done .ref strong { color: var(--ink); font-family: var(--font-display); letter-spacing: .04em; }
    .link { margin-top: 1.25rem; background: none; border: 0; color: var(--blue); font: 600 1rem var(--font-body); text-decoration: underline; cursor: pointer; }
  `,
})
export class ContactComponent {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  readonly detailed = input(false);
  private site = inject(SiteService);
  get company() { return this.site.company(); }
  get sectors() { return this.site.sectors(); }
  readonly deadlines = DEADLINES;
  readonly services = [...PROJECTS.map((p) => p.title), 'Études et conseil', 'Contrat de maintenance', 'Autre'];
  readonly status = signal<Status>('idle');
  readonly sentName = signal('');
  readonly ref = signal('');
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    phone: ['', Validators.required],
    email: ['', Validators.email],
    company: [''],
    sector: [''],
    service: [''],
    location: [''],
    deadline: [''],
    message: ['', [Validators.required, Validators.minLength(10)]],
    site: [''], // piège à robots
  });

  get f() { return this.form.controls; }

  async submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.status.set('sending');
    try {
      const r = await this.api.sendQuote(v);
      this.sentName.set(v.name);
      this.ref.set(r.ref ?? '');
      this.status.set('sent');
      this.form.reset();
    } catch (e) {
      this.error.set(errorMessage(e, 'L’envoi n’a pas abouti.'));
      this.status.set('error');
    }
  }

  reset() { this.status.set('idle'); }

  /* Solution de secours : ouvrir la messagerie avec la demande pré-remplie */
  mailtoLink() {
    const v = this.form.getRawValue();
    const subject = encodeURIComponent(`Demande de devis – ${v.service || 'EMIS'}`);
    const lines = [
      `Nom : ${v.name}`, `Téléphone : ${v.phone}`, `Email : ${v.email}`,
      v.company && `Société : ${v.company}`, v.sector && `Secteur : ${v.sector}`, `Service : ${v.service}`,
      v.location && `Lieu : ${v.location}`, v.deadline && `Délai : ${v.deadline}`, '\n' + v.message,
    ].filter(Boolean);
    return `mailto:${this.company.email}?subject=${subject}&body=${encodeURIComponent(lines.join('\n'))}`;
  }
}
