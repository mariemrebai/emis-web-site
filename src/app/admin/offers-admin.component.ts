import { revealPanel } from './reveal';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminService, OfferInput } from '../core/admin.service';
import { errorMessage } from '../core/api.service';
import { AdminOffer, OfferType, toDate } from '../core/models';

@Component({
  selector: 'app-offers-admin',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="page-head">
      <div>
        <h1>Offres d’emploi et de stage</h1>
        <p class="sub">Les offres « en ligne » apparaissent sur la page publique /offres.</p>
      </div>
      <button type="button" class="b b-primary" (click)="startNew()">+ Nouvelle offre</button>
    </div>

    @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }

    <div class="split">
      <section class="box">
        @if (loading()) {
          <p class="empty">Chargement…</p>
        } @else if (offers().length) {
          <ul class="list">
            @for (o of offers(); track o.id) {
              <li>
                <button type="button" class="item" [class.sel]="editing()?.id === o.id" (click)="edit(o)">
                  <div class="item-top">
                    <strong>{{ o.title }}</strong>
                    <span class="badge" [class.on]="o.published">{{ o.published ? 'En ligne' : 'Brouillon' }}</span>
                  </div>
                  <p>{{ o.type }} · {{ o.place }}@if (o.duration) { · {{ o.duration }} } · créée le {{ date(o.created_at) }}</p>
                  <small>{{ o.applications || 0 }} candidature(s)</small>
                </button>
              </li>
            }
          </ul>
        } @else {
          <p class="empty">Aucune offre. Cliquez sur « Nouvelle offre » pour publier votre premier poste.</p>
        }
      </section>

      @if (showForm()) {
        <section class="box panel">
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="panel-head">
              <h2>{{ editing() ? 'Modifier l’offre' : 'Nouvelle offre' }}</h2>
              <button type="button" class="b b-line b-sm" (click)="close()">Fermer</button>
            </div>

            <div class="two">
              <div>
                <label for="o-type">Type *</label>
                <select id="o-type" formControlName="type">
                  <option value="Stage">Stage</option>
                  <option value="Emploi">Emploi</option>
                </select>
              </div>
              <div>
                <label for="o-place">Lieu</label>
                <input id="o-place" formControlName="place" placeholder="Sfax" />
              </div>
            </div>

            <label for="o-title">Intitulé du poste *</label>
            <input id="o-title" formControlName="title" placeholder="Ex. : Technicien en électricité industrielle" />
            @if (form.controls.title.touched && form.controls.title.invalid) { <p class="err">L’intitulé est obligatoire.</p> }

            <label for="o-duration">Durée / contrat</label>
            <input id="o-duration" formControlName="duration" placeholder="Ex. : 2 mois, CDI, CDD 6 mois…" />

            <label for="o-desc">Missions</label>
            <textarea id="o-desc" rows="6" formControlName="description" placeholder="Câblage d’armoires, mise en service, maintenance…"></textarea>

            <label for="o-profile">Profil recherché</label>
            <textarea id="o-profile" rows="4" formControlName="profile" placeholder="Formation, expérience, permis…"></textarea>

            <label class="check"><input type="checkbox" formControlName="published" /> Publier l’offre sur le site</label>

            <div class="actions-row">
              <button type="submit" class="b b-primary" [disabled]="busy()">{{ busy() ? 'Enregistrement…' : 'Enregistrer' }}</button>
              @if (editing(); as o) {
                <a class="b b-line" routerLink="/admin/candidatures" [queryParams]="{ offre: o.id }">Voir les candidatures</a>
                <button type="button" class="b b-danger" (click)="remove(o)" [disabled]="busy()">Supprimer</button>
              }
              @if (saved()) { <span class="saved">Enregistré ✓</span> }
            </div>
          </form>
        </section>
      }
    </div>
  `,
  styles: `
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 1rem; }
    .badge.on { background: #e3f8ec; color: #11733f; }
    .check { display: flex; align-items: center; gap: .5rem; margin-top: 1.1rem; font-weight: 600; cursor: pointer; }
    .err { color: #b3121d; font-size: .9rem; margin-top: .3rem; }
  `,
})
export class OffersAdminComponent {
  private admin = inject(AdminService);
  private fb = inject(FormBuilder);
  /** ?nouvelle=1 : ouvre directement le formulaire */
  readonly nouvelle = input<string>();

  readonly offers = signal<AdminOffer[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly editing = signal<AdminOffer | null>(null);
  readonly creating = signal(false);
  readonly showForm = computed(() => this.creating() || !!this.editing());

  readonly form = this.fb.nonNullable.group({
    type: ['Stage' as OfferType],
    title: ['', Validators.required],
    place: ['Sfax'],
    duration: [''],
    description: [''],
    profile: [''],
    published: [true],
  });

  constructor() {
    this.load();
    queueMicrotask(() => { if (this.nouvelle()) this.startNew(); });
  }

  async load() {
    try {
      this.offers.set(await this.admin.offers());
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  startNew() {
    revealPanel();
    this.editing.set(null);
    this.creating.set(true);
    this.saved.set(false);
    this.form.reset({ type: 'Stage', title: '', place: 'Sfax', duration: '', description: '', profile: '', published: true });
  }

  edit(o: AdminOffer) {
    revealPanel();
    this.creating.set(false);
    this.editing.set(o);
    this.saved.set(false);
    this.form.reset({ type: o.type, title: o.title, place: o.place, duration: o.duration, description: o.description, profile: o.profile, published: !!o.published });
  }

  close() {
    this.editing.set(null);
    this.creating.set(false);
  }

  async save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const data: OfferInput = this.form.getRawValue();
    const cur = this.editing();
    this.busy.set(true);
    this.error.set('');
    try {
      const o = cur ? await this.admin.updateOffer(cur.id, data) : await this.admin.createOffer(data);
      await this.load();
      this.edit(this.offers().find((x) => x.id === o.id) ?? o);
      this.saved.set(true);
    } catch (e) {
      this.error.set(errorMessage(e, 'Enregistrement impossible.'));
    } finally {
      this.busy.set(false);
    }
  }

  async remove(o: AdminOffer) {
    const n = o.applications || 0;
    const warn = n ? `\n\nLes ${n} candidature(s) reçue(s) restent consultables dans « Candidatures ».` : '';
    if (!confirm(`Supprimer définitivement l’offre « ${o.title} » ?${warn}\n\nAstuce : décochez « Publier » pour seulement la retirer du site.`)) return;
    this.busy.set(true);
    try {
      await this.admin.deleteOffer(o.id);
      this.close();
      await this.load();
    } catch (e) {
      this.error.set(errorMessage(e, 'Suppression impossible.'));
    } finally {
      this.busy.set(false);
    }
  }

  date(d: string) { return toDate(d).toLocaleDateString('fr-FR'); }
}
