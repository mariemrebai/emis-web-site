import { Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, errorMessage } from '../core/api.service';
import { Offer, OfferType, toDate } from '../core/models';
import { IconComponent } from './icon.component';
import { SiteService } from '../core/site.service';

type Status = 'idle' | 'sending' | 'sent' | 'error';
const MAX_CV = 5 * 1024 * 1024;
const CV_EXT = /\.(pdf|docx?|jpe?g|png)$/i;

@Component({
  selector: 'app-offres-page',
  imports: [IconComponent, ReactiveFormsModule],
  template: `
    <section class="page-hero">
      <div class="wrap">
        <p class="kicker">Rejoignez-nous</p>
        <h1>Stage & recrutement</h1>
        <p class="page-intro">Étudiants, techniciens, ingénieurs : construisons ensemble les installations de demain. Consultez nos offres ou envoyez une candidature spontanée.</p>
      </div>
    </section>

    <section class="section section-ink">
      <div class="wrap layout">
        <div>
          @if (loading()) {
            <p class="state">Chargement des offres…</p>
          } @else if (loadError()) {
            <div class="empty"><p>Les offres n’ont pas pu être chargées. Vous pouvez quand même envoyer une candidature spontanée.</p></div>
          } @else if (offers().length) {
            <div class="filters" role="group" aria-label="Filtrer les offres">
              @for (t of filterTypes; track t.value) {
                <button type="button" [class.on]="filter() === t.value" [attr.aria-pressed]="filter() === t.value" (click)="filter.set(t.value)">
                  {{ t.label }} <span>{{ count(t.value) }}</span>
                </button>
              }
            </div>
            <ul class="offers">
              @for (o of visible(); track o.id) {
                <li [id]="'offre-' + o.id" [class.selected]="selectedId() === o.id">
                  <div class="top">
                    <span class="type" [class.job]="o.type === 'Emploi'">{{ o.type }}</span>
                    <span class="date">Publiée le {{ formatDate(o.created_at) }}</span>
                  </div>
                  <h2>{{ o.title }}</h2>
                  <p class="meta"><app-icon name="pin" [size]="16" /> {{ o.place }}@if (o.duration) { · {{ o.duration }} }</p>

                  @if (open().has(o.id)) {
                    @if (o.description) { <h3>Missions</h3><p class="txt">{{ o.description }}</p> }
                    @if (o.profile) { <h3>Profil recherché</h3><p class="txt">{{ o.profile }}</p> }
                  }
                  <div class="acts">
                    @if (o.description || o.profile) {
                      <button type="button" class="ghost" (click)="toggle(o.id)" [attr.aria-expanded]="open().has(o.id)">
                        {{ open().has(o.id) ? 'Masquer le détail' : 'Voir le détail' }}
                      </button>
                    }
                    <button type="button" class="apply" (click)="applyTo(o)">Postuler</button>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <div class="empty">
              <h2>Pas d’offre en ce moment</h2>
              <p>Nous recevons toujours avec plaisir les candidatures spontanées, pour un stage ou un emploi.</p>
            </div>
          }

          @if (company.social.linkedin || company.social.facebook) {
            <div class="share">
              <p>Suivez EMIS :</p>
              <div class="share-btns">
                @if (company.social.linkedin) {
                  <a class="follow" [href]="company.social.linkedin" target="_blank" rel="noopener"><app-icon name="linkedin" [size]="20" /> Suivez-nous sur LinkedIn</a>
                }
                @if (company.social.facebook) {
                  <a class="follow" [href]="company.social.facebook" target="_blank" rel="noopener"><app-icon name="facebook" [size]="20" /> Suivez-nous sur Facebook</a>
                }
              </div>
            </div>
          }        </div>

        <div class="form-card apply-card" #formCard>
          @if (status() === 'sent') {
            <div class="done" role="status">
              <span class="check" aria-hidden="true">✓</span>
              <h3>Candidature envoyée</h3>
              <p>Merci {{ sentName() }}. Nous étudions votre candidature et revenons vers vous.</p>
              <button type="button" class="link" (click)="status.set('idle')">Envoyer une autre candidature</button>
            </div>
          } @else {
            <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
              <h3>Postuler</h3>

              <label for="r-offre">Poste</label>
              <select id="r-offre" formControlName="offer_id" (change)="syncType()">
                @for (o of offers(); track o.id) { <option [value]="o.id">{{ o.type }} – {{ o.title }}</option> }
                <option value="">Candidature spontanée</option>
              </select>

              <div class="row">
                <div>
                  <label for="r-type">Je cherche *</label>
                  <select id="r-type" formControlName="type">
                    <option value="Stage">Un stage</option>
                    <option value="Emploi">Un emploi</option>
                  </select>
                </div>
                <div>
                  <label for="r-nom">Nom et prénom *</label>
                  <input id="r-nom" formControlName="name" autocomplete="name" />
                  @if (f.name.touched && f.name.invalid) { <p class="err">Indiquez votre nom.</p> }
                </div>
              </div>

              <div class="row">
                <div>
                  <label for="r-email">Email *</label>
                  <input id="r-email" type="email" formControlName="email" autocomplete="email" />
                  @if (f.email.touched && f.email.invalid) { <p class="err">Indiquez un email valide.</p> }
                </div>
                <div>
                  <label for="r-tel">Téléphone *</label>
                  <input id="r-tel" type="tel" formControlName="phone" autocomplete="tel" />
                  @if (f.phone.touched && f.phone.invalid) { <p class="err">Indiquez votre numéro.</p> }
                </div>
              </div>

              <label for="r-formation">Formation / spécialité *</label>
              <input id="r-formation" formControlName="education" placeholder="Ex. : Licence en génie électrique, ISET Sfax" />
              @if (f.education.touched && f.education.invalid) { <p class="err">Indiquez votre formation.</p> }

              @if (f.type.value === 'Stage') {
                <label for="r-periode">Période de stage souhaitée</label>
                <input id="r-periode" formControlName="period" placeholder="Ex. : juillet – août 2026" />
              }

              <label for="r-cv">Votre CV (PDF, Word ou photo, 5 Mo max.)</label>
              <input id="r-cv" #cvInput type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" (change)="onFile($event)" />
              @if (fileError()) { <p class="err">{{ fileError() }}</p> }

              <label for="r-cvlink">… ou un lien vers votre CV</label>
              <input id="r-cvlink" type="url" formControlName="cv_link" placeholder="Google Drive, LinkedIn…" />
              @if (f.cv_link.touched && f.cv_link.invalid) { <p class="err">Le lien doit commencer par http:// ou https://</p> }

              <label for="r-message">Votre motivation (facultatif)</label>
              <textarea id="r-message" rows="4" formControlName="message" placeholder="Quelques mots sur votre projet et vos motivations…"></textarea>

              <!-- Piège à robots -->
              <input class="hp" type="text" formControlName="site" tabindex="-1" autocomplete="off" aria-hidden="true" />

              <button type="submit" [disabled]="status() === 'sending'">
                {{ status() === 'sending' ? 'Envoi en cours…' : 'Envoyer ma candidature' }}
              </button>

              @if (status() === 'error') {
                <p class="ko" role="alert">
                  {{ error() }} Réessayez ou appelez-nous au
                  <a [href]="'tel:' + company.tel.replace(spaces, '')">{{ company.tel }}</a>.
                </p>
              }
            </form>
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; align-items: start; }
    @media (max-width: 960px) { .layout { grid-template-columns: 1fr; } }
    .apply-card { position: sticky; top: 100px; }
    @media (max-width: 960px) { .apply-card { position: static; } }
    .state { color: #cdd8f5; }

    .filters { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: 1.25rem; }
    .filters button { font: 500 1rem var(--font-body); padding: .5rem 1rem; border: 1px solid rgba(255, 255, 255, .25); border-radius: 999px; background: transparent; color: #fff; cursor: pointer; }
    .filters button span { color: var(--sky); font-size: .85rem; margin-left: .2rem; }
    .filters button.on { background: #fff; color: var(--ink); }
    .filters button.on span { color: var(--blue); }

    .offers { list-style: none; margin: 0; padding: 0; display: grid; gap: 1rem; }
    .offers li, .empty { background: rgba(255, 255, 255, .06); border: 1px solid rgba(255, 255, 255, .12); border-radius: var(--radius); padding: 1.4rem; scroll-margin-top: 100px; transition: border-color .2s; }
    .offers li.selected { border-color: var(--sky); }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
    .date { font-size: .85rem; color: var(--sky); }
    .type { display: inline-block; font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; padding: .2rem .6rem; border-radius: 999px; background: var(--red); color: #fff; }
    .type.job { background: #3ddc84; color: var(--ink); }
    .offers h2, .empty h2 { color: #fff; font-size: 1.3rem; font-weight: 700; margin-top: .6rem; max-width: none; }
    .empty h2 { margin-top: 0; }
    .offers h3 { font-size: 1rem; margin-top: 1rem; color: #fff; }
    .meta { display: flex; align-items: center; gap: .3rem; color: var(--sky) !important; font-size: .95rem; margin-top: .3rem; }
    .txt { white-space: pre-line; margin-top: .3rem; }
    .empty p { margin-top: .4rem; }
    .acts { display: flex; gap: .5rem; flex-wrap: wrap; margin-top: 1rem; }
    .apply, .ghost { border-radius: 10px; padding: .6rem 1.2rem; font: 600 .95rem var(--font-body); cursor: pointer; }
    .apply { background: #fff; color: var(--ink); border: 0; }
    .apply:hover { background: var(--mist); }
    .ghost { background: transparent; color: #fff; border: 1px solid rgba(255, 255, 255, .3); }
    .ghost:hover { background: rgba(255, 255, 255, .1); }
    .share { margin-top: 1.5rem; }
    .share p { font-weight: 600; }
    .share-btns { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .6rem; }
    .share-btns a { display: inline-flex; align-items: center; gap: .45rem; padding: .55rem .95rem; border-radius: 10px; border: 1px solid rgba(255, 255, 255, .25); color: #fff; text-decoration: none; font-weight: 600; font-size: .95rem; transition: background .15s; }
    .share-btns a:hover { background: rgba(255, 255, 255, .1); }
    .share-btns a.follow { background: #fff; color: var(--ink); border-color: #fff; }
    .share-btns a.follow:hover { background: var(--mist); }

    .form-card { color: var(--text); border: 0; box-shadow: 0 24px 60px rgba(0, 0, 0, .3); }
    .form-card :focus-visible { outline-color: var(--blue); }
    form { display: grid; gap: .4rem; }
    form h3 { color: var(--ink); font-size: 1.35rem; font-weight: 800; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 0 1rem; }
    .row > div { display: grid; gap: .4rem; align-content: start; }
    @media (max-width: 520px) { .row { grid-template-columns: 1fr; } }
    label { font-weight: 600; color: var(--ink); margin-top: .8rem; font-size: .95rem; }
    input, select, textarea { font: inherit; padding: .75rem .9rem; border: 1px solid var(--line); border-radius: 10px; background: #fff; color: var(--text); width: 100%; transition: border-color .15s, box-shadow .15s; }
    input[type=file] { padding: .6rem; background: var(--mist); }
    input:focus, select:focus, textarea:focus { border-color: var(--blue); box-shadow: 0 0 0 4px rgba(35, 80, 216, .12); outline: none; }
    input::placeholder { color: #9aa4bf; }
    .hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
    .err { color: #b3121d !important; font-size: .95rem; }
    button[type=submit] { margin-top: 1.2rem; width: 100%; background: var(--red); color: #fff; border: 0; border-radius: 10px; padding: 1rem 1.6rem; box-shadow: 0 8px 24px rgba(229, 32, 46, .3); font: 600 1rem var(--font-body); cursor: pointer; transition: background .15s, opacity .15s; }
    button[type=submit]:hover { background: #c4131f; }
    button[type=submit]:disabled { opacity: .7; cursor: wait; }
    .ko { margin-top: 1rem; padding: .8rem 1rem; background: #fde8ea; border-left: 4px solid var(--red); border-radius: 8px; color: var(--text) !important; }
    .ko a { color: var(--ink); font-weight: 600; }

    .done { text-align: center; padding: 2rem 1rem; }
    .check { display: inline-grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; background: #e3f8ec; color: #18a058; font-size: 2rem; font-weight: 700; margin-bottom: 1rem; }
    .done h3 { color: var(--ink); font-size: 1.5rem; font-weight: 800; }
    .done p { color: var(--muted) !important; margin-top: .5rem; }
    .link { margin-top: 1.25rem; background: none; border: 0; color: var(--blue); font: 600 1rem var(--font-body); text-decoration: underline; cursor: pointer; }
  `,
})
export class OffresPageComponent {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  /** ?offre=12 dans l'adresse : présélectionne l'offre */
  readonly offre = input<string>();

  private site = inject(SiteService);
  get company() { return this.site.company(); }
  readonly spaces = /\s/g;
  readonly offers = signal<Offer[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly filter = signal<'' | OfferType>('');
  readonly open = signal(new Set<number>());
  readonly selectedId = signal<number | null>(null);
  readonly visible = computed(() => this.offers().filter((o) => !this.filter() || o.type === this.filter()));
  readonly filterTypes: { value: '' | OfferType; label: string }[] = [
    { value: '', label: 'Toutes' }, { value: 'Stage', label: 'Stages' }, { value: 'Emploi', label: 'Emplois' },
  ];

  readonly status = signal<Status>('idle');
  readonly sentName = signal('');
  readonly error = signal('');
  readonly fileError = signal('');
  private file: File | null = null;
  private readonly formCard = viewChild<ElementRef<HTMLElement>>('formCard');
  private readonly cvInput = viewChild<ElementRef<HTMLInputElement>>('cvInput');


  readonly form = this.fb.nonNullable.group({
    offer_id: [''],
    type: ['Stage' as OfferType],
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.required],
    education: ['', Validators.required],
    period: [''],
    cv_link: ['', Validators.pattern(/^https?:\/\/\S+$/i)],
    message: [''],
    site: [''], // piège à robots
  });

  get f() { return this.form.controls; }

  constructor() {
    this.api.offers()
      .then((list) => {
        this.offers.set(list);
        if (list.length) this.form.patchValue({ offer_id: String(list[0].id), type: list[0].type });
      })
      .catch(() => this.loadError.set(true))
      .finally(() => this.loading.set(false));

    // Offre demandée dans l'adresse (?offre=ID) : on la sélectionne et on l'affiche
    effect(() => {
      const id = Number(this.offre());
      const o = this.offers().find((x) => x.id === id);
      if (!o) return;
      this.selectedId.set(o.id);
      this.open.update((s) => new Set(s).add(o.id));
      this.form.patchValue({ offer_id: String(o.id), type: o.type });
      setTimeout(() => document.getElementById('offre-' + o.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    });
  }

  count(t: '' | OfferType) { return this.offers().filter((o) => !t || o.type === t).length; }
  formatDate(d: string) { return toDate(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); }

  toggle(id: number) {
    this.open.update((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  syncType() {
    const o = this.offers().find((x) => String(x.id) === this.f.offer_id.value);
    if (o) this.form.patchValue({ type: o.type });
  }

  applyTo(o: Offer) {
    this.status.set('idle');
    this.selectedId.set(o.id);
    this.form.patchValue({ offer_id: String(o.id), type: o.type });
    this.formCard()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  onFile(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0] ?? null;
    this.fileError.set('');
    this.file = null;
    if (!f) return;
    if (!CV_EXT.test(f.name)) this.fileError.set('Format accepté : PDF, Word, JPG ou PNG.');
    else if (f.size > MAX_CV) this.fileError.set('Le fichier dépasse 5 Mo.');
    else this.file = f;
  }

  async submit() {
    if (this.form.invalid || this.fileError()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const data = new FormData();
    for (const [k, val] of Object.entries(v)) {
      if (k === 'period' && v.type !== 'Stage') continue;
      data.append(k, val);
    }
    if (this.file) data.append('cv', this.file);

    this.status.set('sending');
    try {
      await this.api.sendApplication(data);
      this.sentName.set(v.name);
      this.status.set('sent');
      this.form.reset({ offer_id: v.offer_id, type: v.type });
      this.file = null;
      const input = this.cvInput()?.nativeElement;
      if (input) input.value = '';
    } catch (e) {
      this.error.set(errorMessage(e, 'L’envoi n’a pas abouti.'));
      this.status.set('error');
    }
  }
}
