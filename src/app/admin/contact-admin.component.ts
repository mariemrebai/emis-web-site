import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/api.service';
import { Brand, SiteService } from '../core/site.service';
import { COMPANY } from '../company';

const HTTPS = Validators.pattern(/^(https:\/\/\S+)?$/i);

@Component({
  selector: 'app-contact-admin',
  imports: [ReactiveFormsModule],
  template: `
    <div class="page-head">
      <div>
        <h1>Coordonnées et logo</h1>
        <p class="sub">Les coordonnées sont affichées sur la page Contact, la section Contact de l’accueil, la page Devis, l’en-tête et le pied de page. Un champ laissé vide (fax, mobiles, horaires) n’est pas affiché.</p>
      </div>
    </div>

    @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }

    <section class="box panel brand">
      <h2>Logo du site</h2>
      <p class="muted">Affiché dans l’en-tête, le pied de page et l’espace admin. PNG, JPG ou WebP, 1 Mo max. Un PNG à fond transparent donne le meilleur résultat.</p>
      @if (brandError()) { <p class="alert" role="alert">{{ brandError() }}</p> }
      <div class="brand-grid">
        <div class="brand-item">
          <div class="preview wide"><img [src]="site.logo()" alt="Logo actuel" /></div>
          <div class="brand-actions">
            <label class="b b-primary b-sm file-btn">
              {{ brandBusy() === 'logo' ? 'Envoi…' : 'Changer le logo' }}
              <input type="file" accept=".png,.jpg,.jpeg,.webp" (change)="upload('logo', $event)" [disabled]="!!brandBusy()" />
            </label>
            @if (brand().logo) { <button type="button" class="b b-line b-sm" (click)="reset('logo')" [disabled]="!!brandBusy()">Remettre le logo d’origine</button> }
          </div>
        </div>
        <div class="brand-item">
          <div class="preview square"><img [src]="brand().icon || 'favicon-192.png'" alt="Icône actuelle" /></div>
          <div class="brand-actions">
            <p class="small"><strong>Icône de l’onglet</strong> du navigateur : une image carrée, par exemple le symbole du logo.</p>
            <label class="b b-line b-sm file-btn">
              {{ brandBusy() === 'icon' ? 'Envoi…' : 'Changer l’icône' }}
              <input type="file" accept=".png,.jpg,.jpeg,.webp" (change)="upload('icon', $event)" [disabled]="!!brandBusy()" />
            </label>
            @if (brand().icon) { <button type="button" class="b b-line b-sm" (click)="reset('icon')" [disabled]="!!brandBusy()">Remettre l’icône d’origine</button> }
          </div>
        </div>
      </div>
      @if (brandSaved()) { <p class="saved">Enregistré ✓ Le site est à jour.</p> }
    </section>

    <h2 class="sec-title">Coordonnées</h2>

    <form class="box panel form" [formGroup]="form" (ngSubmit)="save()">
      <div class="two">
        <div>
          <label for="c-tel">Téléphone principal *</label>
          <input id="c-tel" formControlName="tel" placeholder="+216 36 43 37 04" />
        </div>
        <div>
          <label for="c-fax">Fax</label>
          <input id="c-fax" formControlName="fax" />
        </div>
      </div>

      <label for="c-hours">Horaires du bureau, téléphone fixe (une ligne par période)</label>
      <textarea id="c-hours" rows="3" formControlName="hours" placeholder="Lundi – vendredi : 8h – 17h&#10;Samedi : 8h – 15h"></textarea>

      <label for="c-gsm">Mobiles pour les urgences, en dehors des horaires (un numéro par ligne)</label>
      <textarea id="c-gsm" rows="3" formControlName="gsm"></textarea>

      <label for="c-email">Email *</label>
      <input id="c-email" type="email" formControlName="email" />
      @if (form.controls.email.touched && form.controls.email.invalid) { <p class="err">Email invalide.</p> }

      <label for="c-address">Adresse *</label>
      <textarea id="c-address" rows="2" formControlName="address"></textarea>

      <label for="c-map">Emplacement exact sur la carte (lien « Voir sur la carte »)</label>
      <input id="c-map" formControlName="map" placeholder="https://maps.app.goo.gl/…  ou  34.7955, 10.6120" />
      <p class="muted">Dans Google Maps, trouvez EMIS, cliquez sur <strong>Partager</strong> › <strong>Copier le lien</strong> et collez-le ici. Vous pouvez aussi coller des coordonnées GPS. Laissé vide, la carte cherche l’adresse ci-dessus.</p>

      <div class="two">
        <div>
          <label for="c-in">Page LinkedIn</label>
          <input id="c-in" formControlName="linkedin" placeholder="https://www.linkedin.com/company/…" />
        </div>
        <div>
          <label for="c-fb">Page Facebook</label>
          <input id="c-fb" formControlName="facebook" placeholder="https://www.facebook.com/…" />
        </div>
      </div>
      @if (form.controls.linkedin.invalid || form.controls.facebook.invalid) { <p class="err">Les liens doivent commencer par https://</p> }
      <p class="muted">Laissez un lien vide pour masquer l’icône correspondante.</p>

      <div class="actions-row">
        <button type="submit" class="b b-primary" [disabled]="busy() || loading()">{{ busy() ? 'Enregistrement…' : 'Enregistrer' }}</button>
        @if (saved()) { <span class="saved">Enregistré ✓ Le site est à jour.</span> }
      </div>
    </form>
  `,
  styles: `
    .form { max-width: 760px; position: static; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 1rem; }
    @media (max-width: 600px) { .two { grid-template-columns: 1fr; } }
    .err { color: #b3121d; font-size: .9rem; margin-top: .3rem; }
    .muted { margin-top: .4rem; }
    .brand { max-width: 760px; margin-bottom: 1.5rem; position: static; }
    .brand h2, .sec-title { font: 700 1.1rem var(--font-display); margin: 0 0 .3rem; }
    .sec-title { margin: 0 0 .7rem; }
    .brand-grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 1.2rem; margin-top: 1rem; }
    @media (max-width: 700px) { .brand-grid { grid-template-columns: 1fr; } }
    .brand-item { display: flex; flex-direction: column; gap: .8rem; }
    .preview { display: grid; place-items: center; border: 1px dashed var(--line); border-radius: 12px; padding: 1rem;
      background: repeating-conic-gradient(#f1f4f9 0 25%, #fff 0 50%) 0 0 / 18px 18px; }
    .preview.wide { height: 120px; }
    .preview.wide img { max-height: 88px; max-width: 100%; object-fit: contain; }
    .preview.square { height: 120px; }
    .preview.square img { width: 72px; height: 72px; object-fit: contain; }
    .brand-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
    .small { font-size: .88rem; color: var(--muted, #5b6575); margin: 0; flex-basis: 100%; }
    .file-btn { position: relative; overflow: hidden; cursor: pointer; }
    .file-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .saved { margin-top: .8rem; }
  `,
})
export class ContactAdminComponent {
  private admin = inject(AdminService);
  readonly site = inject(SiteService);
  private fb = inject(FormBuilder);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly error = signal('');
  readonly brand = signal<Brand>({ logo: '', icon: '' });
  readonly brandBusy = signal<'' | 'logo' | 'icon'>('');
  readonly brandError = signal('');
  readonly brandSaved = signal(false);

  readonly form = this.fb.nonNullable.group({
    tel: ['', Validators.required],
    fax: [''],
    gsm: [''],
    hours: [''],
    email: ['', [Validators.required, Validators.email]],
    address: ['', Validators.required],
    map: [''],
    linkedin: ['', HTTPS],
    facebook: ['', HTTPS],
  });

  constructor() {
    this.admin.contact()
      .then((c) => this.form.reset({ ...c, gsm: c.gsm.join('\n'), hours: c.hours ?? COMPANY.hours }))
      .catch((e) => this.error.set(errorMessage(e)))
      .finally(() => this.loading.set(false));
    this.admin.brand().then((b) => this.brand.set(b)).catch(() => {});
  }

  async upload(which: 'logo' | 'icon', ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) { this.brandError.set('L’image ne doit pas dépasser 1 Mo.'); return; }
    await this.runBrand(which, () => this.admin.setBrand(which, file));
  }

  reset(which: 'logo' | 'icon') {
    const what = which === 'logo' ? 'le logo' : 'l’icône';
    if (!confirm(`Remettre ${what} d’origine du site ?`)) return;
    return this.runBrand(which, () => this.admin.resetBrand(which));
  }

  private async runBrand(which: 'logo' | 'icon', call: () => Promise<Brand>) {
    this.brandBusy.set(which);
    this.brandError.set('');
    try {
      const b = await call();
      this.brand.set(b);
      this.site.applyBrand(b);
      this.brandSaved.set(true);
      setTimeout(() => this.brandSaved.set(false), 3000);
    } catch (e) {
      this.brandError.set(errorMessage(e, 'Envoi impossible.'));
    } finally {
      this.brandBusy.set('');
    }
  }

  async save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Vérifiez les champs obligatoires.');
      return;
    }
    const v = this.form.getRawValue();
    this.busy.set(true);
    this.error.set('');
    try {
      const c = await this.admin.saveContact({ ...v, gsm: v.gsm.split(/\r?\n/).map((g) => g.trim()).filter(Boolean) });
      this.form.reset({ ...c, gsm: c.gsm.join('\n'), hours: c.hours ?? COMPANY.hours });
      this.site.reload();
      this.saved.set(true);
      setTimeout(() => this.saved.set(false), 3000);
    } catch (e) {
      this.error.set(errorMessage(e, 'Enregistrement impossible.'));
    } finally {
      this.busy.set(false);
    }
  }
}
