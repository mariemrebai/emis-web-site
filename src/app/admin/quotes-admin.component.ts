import { revealPanel } from './reveal';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/api.service';
import { QUOTE_STATUS, Quote, QuoteKind, QuoteStatus, quoteRef, toDate } from '../core/models';
import { downloadCsv } from './csv';

@Component({
  selector: 'app-quotes-admin',
  imports: [FormsModule],
  template: `
    <div class="page-head">
      <div>
        <h1>Devis et consultations</h1>
        <p class="sub">Demandes de devis (page Devis) et demandes de consultation (formulaire de la page d’accueil).</p>
      </div>
      <button type="button" class="b b-line" (click)="exportCsv()" [disabled]="!filtered().length">Exporter (CSV)</button>
    </div>

    @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }

    <div class="toolbar">
      <input class="search" type="search" placeholder="Rechercher : nom, société, référence, lieu…" [ngModel]="q()" (ngModelChange)="q.set($event)" aria-label="Rechercher" />
      <select [ngModel]="kind()" (ngModelChange)="kind.set($event)" aria-label="Type de demande">
        <option value="">Devis et consultations</option>
        <option value="devis">Devis seulement</option>
        <option value="consultation">Consultations seulement</option>
      </select>
    </div>
    <div class="toolbar chips" role="group" aria-label="Filtrer par statut">
      <button type="button" [class.on]="status() === ''" (click)="status.set('')">Tous <span>{{ items().length }}</span></button>
      @for (s of statusList; track s) {
        <button type="button" [class.on]="status() === s" (click)="status.set(s)">{{ labels[s] }} <span>{{ count(s) }}</span></button>
      }
    </div>

    <div class="split">
      <section class="box">
        @if (loading()) {
          <p class="empty">Chargement…</p>
        } @else if (filtered().length) {
          <ul class="list">
            @for (d of filtered(); track d.id) {
              <li>
                <button type="button" class="item" [class.sel]="selected()?.id === d.id" (click)="select(d)">
                  <div class="item-top">
                    <strong>{{ ref(d) }} · {{ d.name }}</strong>
                    <span class="badge" [class]="'st-' + d.status">{{ labels[d.status] }}</span>
                  </div>
                  <p>@if (d.kind === 'consultation') { <span class="kind">Consultation</span> }{{ d.service || 'Service non précisé' }}@if (d.company) { · {{ d.company }} }@if (d.spec_file) { · 📎 Cahier des charges }</p>
                  <small>{{ date(d.created_at) }}@if (d.location) { · {{ d.location }} }@if (d.amount) { · {{ d.amount }} }</small>
                </button>
              </li>
            }
          </ul>
        } @else {
          <p class="empty">{{ items().length ? 'Aucune demande ne correspond aux filtres.' : 'Aucune demande de devis reçue pour l’instant.' }}</p>
        }
      </section>

      @if (selected(); as d) {
        <section class="box panel">
          <div class="panel-head">
            <div>
              <h2>{{ ref(d) }} · {{ d.name }}</h2>
              <p class="muted">{{ d.kind === 'consultation' ? 'Demande de consultation' : 'Demande de devis' }} reçue le {{ dateTime(d.created_at) }}</p>
            </div>
            <button type="button" class="b b-line b-sm" (click)="selected.set(null)">Fermer</button>
          </div>

          <dl>
            @if (d.company) { <dt>Société</dt><dd>{{ d.company }}</dd> }
            <dt>Téléphone</dt><dd><a [href]="'tel:' + d.phone.replace(spaces, '')">{{ d.phone }}</a></dd>
            <dt>Email</dt><dd>@if (d.email) { <a [href]="'mailto:' + d.email">{{ d.email }}</a> } @else { <span class="muted">Non renseigné</span> }</dd>
            <dt>Service</dt><dd>{{ d.service || 'Non précisé' }}</dd>
            @if (d.sector) { <dt>Secteur</dt><dd>{{ d.sector }}</dd> }
            @if (d.location) { <dt>Lieu</dt><dd>{{ d.location }}</dd> }
            @if (d.deadline) { <dt>Délai</dt><dd>{{ d.deadline }}</dd> }
          </dl>

          @if (d.message) { <p class="msg">{{ d.message }}</p> }
          @if (d.spec_file) {
            <p><button type="button" class="b b-line b-sm" (click)="openCahier(d)">Ouvrir le cahier des charges ({{ d.spec_name }})</button></p>
          }

          <div class="two">
            <div>
              <label for="d-status">Statut</label>
              <select id="d-status" [ngModel]="d.status" (ngModelChange)="patch(d, { status: $event })">
                @for (s of statusList; track s) { <option [value]="s">{{ labels[s] }}</option> }
              </select>
            </div>
            <div>
              <label for="d-amount">Montant du devis</label>
              <input id="d-amount" [(ngModel)]="amount" placeholder="Ex. : 12 500 DT HT" />
            </div>
          </div>

          <label for="d-notes">Notes internes</label>
          <textarea id="d-notes" rows="4" [(ngModel)]="notes" placeholder="Visite prévue le…, matériel, remarques…"></textarea>

          <div class="actions-row">
            <button type="button" class="b b-primary" (click)="patch(d, { notes: notes, amount: amount })" [disabled]="busy() || (notes === d.notes && amount === d.amount)">Enregistrer</button>
            @if (d.email) { <a class="b b-line" [href]="replyLink(d)">Répondre par email</a> }
            <button type="button" class="b b-danger" (click)="remove(d)" [disabled]="busy()">Supprimer</button>
            @if (saved()) { <span class="saved">Enregistré ✓</span> }
          </div>
        </section>
      }
    </div>
  `,
  styles: `.kind { display: inline-block; margin-right: .4rem; padding: 0 .45rem; border-radius: 6px; background: #e8eefc; color: var(--blue); font-size: .8rem; font-weight: 600; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 1rem; } @media (max-width: 520px) { .two { grid-template-columns: 1fr; } }`,
})
export class QuotesAdminComponent {
  private admin = inject(AdminService);
  /** ?id=12 : ouvre directement une demande */
  readonly id = input<string>();

  readonly labels = QUOTE_STATUS;
  readonly statusList = Object.keys(QUOTE_STATUS) as QuoteStatus[];
  readonly spaces = /\s/g;
  readonly ref = quoteRef;
  readonly items = signal<Quote[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly selected = signal<Quote | null>(null);
  readonly q = signal('');
  readonly status = signal<'' | QuoteStatus>('');
  readonly kind = signal<'' | QuoteKind>('');
  notes = '';
  amount = '';

  readonly filtered = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.items().filter((d) =>
      (!this.status() || d.status === this.status()) &&
      (!this.kind() || d.kind === this.kind()) &&
      (!q || [quoteRef(d), d.name, d.company, d.phone, d.email, d.service, d.location, d.sector].some((v) => v.toLowerCase().includes(q))));
  });

  constructor() {
    this.load();
    effect(() => {
      const id = Number(this.id());
      const found = id ? this.items().find((d) => d.id === id) : undefined;
      if (found && this.selected()?.id !== found.id) this.select(found);
    });
  }

  async load() {
    try {
      this.items.set(await this.admin.quotes());
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  count(s: QuoteStatus) { return this.items().filter((d) => d.status === s).length; }

  select(d: Quote) {
    revealPanel();
    this.selected.set(d);
    this.notes = d.notes;
    this.amount = d.amount;
    this.saved.set(false);
  }

  async patch(d: Quote, p: Partial<Pick<Quote, 'status' | 'notes' | 'amount'>>) {
    this.busy.set(true);
    this.error.set('');
    try {
      const updated = await this.admin.updateQuote(d.id, p);
      this.items.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
      this.selected.set(updated);
      this.saved.set(true);
      setTimeout(() => this.saved.set(false), 2500);
    } catch (e) {
      this.error.set(errorMessage(e, 'Enregistrement impossible.'));
    } finally {
      this.busy.set(false);
    }
  }

  async openCahier(d: Quote) {
    // Ouvre la fenêtre tout de suite (sinon le navigateur la bloque), puis y charge le fichier
    const win = window.open('', '_blank');
    try {
      const blob = await this.admin.cahier(d.id);
      const url = URL.createObjectURL(blob);
      if (win) win.location.href = url;
      else {
        const link = Object.assign(document.createElement('a'), { href: url, download: d.spec_name || 'cahier-des-charges' });
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      win?.close();
      this.error.set(errorMessage(e, 'Cahier des charges introuvable.'));
    }
  }

  async remove(d: Quote) {
    const extra = d.spec_file ? ' (et son cahier des charges)' : '';
    if (!confirm(`Supprimer définitivement la demande ${quoteRef(d)} de ${d.name}${extra} ?`)) return;
    this.busy.set(true);
    try {
      await this.admin.deleteQuote(d.id);
      this.items.update((list) => list.filter((x) => x.id !== d.id));
      this.selected.set(null);
    } catch (e) {
      this.error.set(errorMessage(e, 'Suppression impossible.'));
    } finally {
      this.busy.set(false);
    }
  }

  replyLink(d: Quote) {
    const what = d.kind === 'consultation' ? 'consultation' : 'devis';
    const subject = encodeURIComponent(`Votre demande de ${what} ${quoteRef(d)} – EMIS`);
    return `mailto:${d.email}?subject=${subject}&body=${encodeURIComponent(`Bonjour ${d.name},\n\n`)}`;
  }

  exportCsv() {
    downloadCsv('devis-consultations-emis.csv',
      ['Référence', 'Type', 'Date', 'Nom', 'Société', 'Téléphone', 'Email', 'Secteur', 'Service', 'Lieu', 'Délai', 'Statut', 'Montant', 'Message', 'Cahier des charges', 'Notes'],
      this.filtered().map((d) => [quoteRef(d), d.kind === 'consultation' ? 'Consultation' : 'Devis', this.dateTime(d.created_at), d.name, d.company, d.phone, d.email, d.sector, d.service,
        d.location, d.deadline, this.labels[d.status], d.amount, d.message, d.spec_name, d.notes]));
  }

  date(d: string) { return toDate(d).toLocaleDateString('fr-FR'); }
  dateTime(d: string) { return toDate(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }); }
}
