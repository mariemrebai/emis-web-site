import { revealPanel } from './reveal';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/api.service';
import { APPLICATION_STATUS, Application, ApplicationStatus, toDate } from '../core/models';
import { downloadCsv } from './csv';

@Component({
  selector: 'app-applications-admin',
  imports: [FormsModule],
  template: `
    <div class="page-head">
      <div>
        <h1>Candidatures</h1>
        <p class="sub">Candidatures reçues depuis la page Stage & recrutement.</p>
      </div>
      <button type="button" class="b b-line" (click)="exportCsv()" [disabled]="!filtered().length">Exporter (CSV)</button>
    </div>

    @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }

    <div class="toolbar">
      <input class="search" type="search" placeholder="Rechercher un nom, email, formation…" [ngModel]="q()" (ngModelChange)="q.set($event)" aria-label="Rechercher" />
      <select class="offer-filter" [ngModel]="offerFilter()" (ngModelChange)="offerFilter.set($event)" aria-label="Filtrer par poste">
        <option value="">Tous les postes</option>
        @for (t of offerTitles(); track t) { <option [value]="t">{{ t }}</option> }
      </select>
    </div>
    <div class="toolbar chips" role="group" aria-label="Filtrer par statut">
      <button type="button" [class.on]="status() === ''" (click)="status.set('')">Toutes <span>{{ items().length }}</span></button>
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
            @for (a of filtered(); track a.id) {
              <li>
                <button type="button" class="item" [class.sel]="selected()?.id === a.id" (click)="select(a)">
                  <div class="item-top">
                    <strong>{{ a.name }}</strong>
                    <span class="badge" [class]="'st-' + a.status">{{ labels[a.status] }}</span>
                  </div>
                  <p>{{ a.offer_title }}</p>
                  <small>{{ a.education }} · {{ date(a.created_at) }}</small>
                </button>
              </li>
            }
          </ul>
        } @else {
          <p class="empty">{{ items().length ? 'Aucune candidature ne correspond aux filtres.' : 'Aucune candidature reçue pour l’instant.' }}</p>
        }
      </section>

      @if (selected(); as a) {
        <section class="box panel">
          <div class="panel-head">
            <div>
              <h2>{{ a.name }}</h2>
              <p class="muted">Reçue le {{ dateTime(a.created_at) }}</p>
            </div>
            <button type="button" class="b b-line b-sm" (click)="selected.set(null)">Fermer</button>
          </div>

          <dl>
            <dt>Poste</dt><dd>{{ a.offer_title }}</dd>
            <dt>Recherche</dt><dd>{{ a.type }}</dd>
            <dt>Email</dt><dd><a [href]="'mailto:' + a.email">{{ a.email }}</a></dd>
            <dt>Téléphone</dt><dd><a [href]="'tel:' + a.phone.replace(spaces, '')">{{ a.phone }}</a></dd>
            <dt>Formation</dt><dd>{{ a.education }}</dd>
            @if (a.period) { <dt>Période</dt><dd>{{ a.period }}</dd> }
            <dt>CV</dt>
            <dd>
              @if (a.cv_file) { <button type="button" class="b b-line b-sm" (click)="openCv(a)">Ouvrir le CV ({{ a.cv_name }})</button> }
              @else { <span class="muted">Non fourni</span> }
            </dd>
            @if (a.cv_link) {
              <dt>LinkedIn</dt>
              <dd><a [href]="a.cv_link" target="_blank" rel="noopener noreferrer">{{ a.cv_link }}</a></dd>
            }
          </dl>

          @if (a.message) {
            <p class="msg">{{ a.message }}</p>
          } @else {
            <p class="msg muted">Pas de lettre de motivation.</p>
          }

          <label for="a-status">Statut</label>
          <select id="a-status" [ngModel]="a.status" (ngModelChange)="setStatus(a, $event)">
            @for (s of statusList; track s) { <option [value]="s">{{ labels[s] }}</option> }
          </select>

          <label for="a-notes">Notes internes</label>
          <textarea id="a-notes" rows="4" [(ngModel)]="notes" placeholder="Entretien prévu le…, compétences, avis…"></textarea>

          <div class="actions-row">
            <button type="button" class="b b-primary" (click)="saveNotes(a)" [disabled]="busy() || notes === a.notes">Enregistrer les notes</button>
            <a class="b b-line" [href]="replyLink(a)">Répondre par email</a>
            <button type="button" class="b b-danger" (click)="remove(a)" [disabled]="busy()">Supprimer</button>
            @if (saved()) { <span class="saved">Enregistré ✓</span> }
          </div>
        </section>
      }
    </div>
  `,
  styles: `.offer-filter { flex: 0 1 280px; }`,
})
export class ApplicationsAdminComponent {
  private admin = inject(AdminService);
  /** ?id=12 : ouvre une candidature ; ?offre=3 : filtre sur une offre */
  readonly id = input<string>();
  readonly offre = input<string>();

  readonly labels = APPLICATION_STATUS;
  readonly statusList = Object.keys(APPLICATION_STATUS) as ApplicationStatus[];
  readonly spaces = /\s/g;
  readonly items = signal<Application[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly selected = signal<Application | null>(null);
  readonly q = signal('');
  readonly status = signal<'' | ApplicationStatus>('');
  readonly offerFilter = signal('');
  notes = '';

  readonly offerTitles = computed(() => [...new Set(this.items().map((a) => a.offer_title))].sort());
  readonly filtered = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.items().filter((a) =>
      (!this.status() || a.status === this.status()) &&
      (!this.offerFilter() || a.offer_title === this.offerFilter()) &&
      (!q || [a.name, a.email, a.phone, a.education, a.offer_title].some((v) => v.toLowerCase().includes(q))));
  });

  constructor() {
    this.load();
    // Liens venant du tableau de bord ou de la page Offres
    effect(() => {
      const list = this.items();
      const id = Number(this.id());
      const found = id ? list.find((a) => a.id === id) : undefined;
      if (found && this.selected()?.id !== found.id) this.select(found);
      const offerId = Number(this.offre());
      const byOffer = offerId ? list.find((a) => a.offer_id === offerId) : undefined;
      if (byOffer) this.offerFilter.set(byOffer.offer_title);
    });
  }

  async load() {
    try {
      this.items.set(await this.admin.applications());
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  count(s: ApplicationStatus) { return this.items().filter((a) => a.status === s).length; }

  select(a: Application) {
    revealPanel();
    this.selected.set(a);
    this.notes = a.notes;
    this.saved.set(false);
  }

  private replace(a: Application) {
    this.items.update((list) => list.map((x) => (x.id === a.id ? a : x)));
    this.selected.set(a);
  }

  async setStatus(a: Application, status: ApplicationStatus) {
    await this.patch(a, { status });
  }

  async saveNotes(a: Application) {
    await this.patch(a, { notes: this.notes });
  }

  private async patch(a: Application, p: Partial<Pick<Application, 'status' | 'notes'>>) {
    this.busy.set(true);
    this.error.set('');
    try {
      this.replace(await this.admin.updateApplication(a.id, p));
      this.saved.set(true);
      setTimeout(() => this.saved.set(false), 2500);
    } catch (e) {
      this.error.set(errorMessage(e, 'Enregistrement impossible.'));
    } finally {
      this.busy.set(false);
    }
  }

  async openCv(a: Application) {
    // Ouvre la fenêtre tout de suite (sinon le navigateur la bloque), puis y charge le fichier
    const win = window.open('', '_blank');
    try {
      const blob = await this.admin.cv(a.id);
      const url = URL.createObjectURL(blob);
      if (win) win.location.href = url;
      else {
        const link = Object.assign(document.createElement('a'), { href: url, download: a.cv_name || 'cv' });
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      win?.close();
      this.error.set(errorMessage(e, 'CV introuvable.'));
    }
  }

  async remove(a: Application) {
    if (!confirm(`Supprimer définitivement la candidature de ${a.name} (et son CV) ?`)) return;
    this.busy.set(true);
    try {
      await this.admin.deleteApplication(a.id);
      this.items.update((list) => list.filter((x) => x.id !== a.id));
      this.selected.set(null);
    } catch (e) {
      this.error.set(errorMessage(e, 'Suppression impossible.'));
    } finally {
      this.busy.set(false);
    }
  }

  replyLink(a: Application) {
    const subject = encodeURIComponent(`Votre candidature chez EMIS – ${a.offer_title}`);
    return `mailto:${a.email}?subject=${subject}&body=${encodeURIComponent(`Bonjour ${a.name},\n\n`)}`;
  }

  exportCsv() {
    downloadCsv('candidatures-emis.csv',
      ['Date', 'Nom', 'Email', 'Téléphone', 'Poste', 'Type', 'Formation', 'Période', 'LinkedIn', 'Statut', 'Notes'],
      this.filtered().map((a) => [this.dateTime(a.created_at), a.name, a.email, a.phone, a.offer_title, a.type, a.education, a.period, a.cv_link, this.labels[a.status], a.notes]));
  }

  date(d: string) { return toDate(d).toLocaleDateString('fr-FR'); }
  dateTime(d: string) { return toDate(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }); }
}
