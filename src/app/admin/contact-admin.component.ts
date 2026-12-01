import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/api.service';
import { SiteService } from '../core/site.service';

const HTTPS = Validators.pattern(/^(https:\/\/\S+)?$/i);

@Component({
  selector: 'app-contact-admin',
  imports: [ReactiveFormsModule],
  template: `
    <div class="page-head">
      <div>
        <h1>Coordonnées</h1>
        <p class="sub">Affichées dans l’en-tête, le pied de page, la section Contact et la page Devis.</p>
      </div>
    </div>

    @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }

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

      <label for="c-gsm">Mobiles (un numéro par ligne)</label>
      <textarea id="c-gsm" rows="3" formControlName="gsm"></textarea>

      <label for="c-email">Email *</label>
      <input id="c-email" type="email" formControlName="email" />
      @if (form.controls.email.touched && form.controls.email.invalid) { <p class="err">Email invalide.</p> }

      <label for="c-address">Adresse *</label>
      <textarea id="c-address" rows="2" formControlName="address"></textarea>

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
  `,
})
export class ContactAdminComponent {
  private admin = inject(AdminService);
  private site = inject(SiteService);
  private fb = inject(FormBuilder);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    tel: ['', Validators.required],
    fax: [''],
    gsm: [''],
    email: ['', [Validators.required, Validators.email]],
    address: ['', Validators.required],
    linkedin: ['', HTTPS],
    facebook: ['', HTTPS],
  });

  constructor() {
    this.admin.contact()
      .then((c) => this.form.reset({ ...c, gsm: c.gsm.join('\n') }))
      .catch((e) => this.error.set(errorMessage(e)))
      .finally(() => this.loading.set(false));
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
      this.form.reset({ ...c, gsm: c.gsm.join('\n') });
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
