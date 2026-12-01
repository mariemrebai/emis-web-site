import { revealPanel } from './reveal';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/api.service';
import { ClientRef, Sector, SiteService } from '../core/site.service';

const LOGO_EXT = /\.(png|jpe?g|webp)$/i;

@Component({
  selector: 'app-references-admin',
  imports: [FormsModule, ReactiveFormsModule],
  template: `
    <div class="page-head">
      <div>
        <h1>Références clients</h1>
        <p class="sub">Section « Nos références » de l’accueil. Utilisez ↑ ↓ pour changer l’ordre d’affichage.</p>
      </div>
      <button type="button" class="b b-primary" (click)="startNew()">+ Nouvelle référence</button>
    </div>

    @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }

    <div class="toolbar">
      <input class="search" type="search" placeholder="Rechercher un client, un projet…" [ngModel]="q()" (ngModelChange)="q.set($event)" aria-label="Rechercher" />
    </div>
    <div class="toolbar chips" role="group" aria-label="Filtrer par secteur">
      <button type="button" [class.on]="sector() === ''" (click)="sector.set('')">Tous <span>{{ items().length }}</span></button>
      @for (s of sectors(); track s.id) {
        <button type="button" [class.on]="sector() === s.title" (click)="sector.set(s.title)">{{ s.title }} <span>{{ count(s.title) }}</span></button>
      }
    </div>

    <div class="split">
      <section class="box">
        <ul class="list">
          @for (r of filtered(); track r.id) {
            <li class="row">
              <button type="button" class="item" [class.sel]="editing()?.id === r.id" (click)="edit(r)">
                @if (r.logo) { <img [src]="'/' + r.logo" alt="" class="logo" /> } @else { <span class="logo ph">{{ initials(r.client) }}</span> }
                <span class="txt">
                  <span class="item-top"><strong>{{ r.client }}</strong><span class="badge">{{ r.sector }}</span></span>
                  <p>{{ r.project }}</p>
                </span>
              </button>
              @if (canMove()) {
                <span class="move">
                  <button type="button" (click)="move(r, -1)" [disabled]="isFirst(r) || busy()" aria-label="Monter">↑</button>
                  <button type="button" (click)="move(r, 1)" [disabled]="isLast(r) || busy()" aria-label="Descendre">↓</button>
                </span>
              }
            </li>
          } @empty {
            <li><p class="empty">{{ loading() ? 'Chargement…' : 'Aucune référence ne correspond.' }}</p></li>
          }
        </ul>
        @if (!canMove() && filtered().length) { <p class="hint muted">Retirez la recherche pour changer l’ordre.</p> }
      </section>

      @if (open()) {
        <form class="box panel" [formGroup]="form" (ngSubmit)="save()">
          <div class="panel-head">
            <h2>{{ editing() ? 'Modifier la référence' : 'Nouvelle référence' }}</h2>
            <button type="button" class="b b-line b-sm" (click)="close()">Fermer</button>
          </div>

          <label for="r-client">Client *</label>
          <input id="r-client" formControlName="client" placeholder="Ex. : STE Twins" />
          @if (form.controls.client.touched && form.controls.client.invalid) { <p class="err">Le nom du client est obligatoire.</p> }

          <label for="r-sector">Secteur *</label>
          <select id="r-sector" formControlName="sector">
            @for (s of sectors(); track s.id) { <option [value]="s.title">{{ s.title }}</option> }
          </select>

          <label for="r-project">Projet réalisé</label>
          <input id="r-project" formControlName="project" placeholder="Ex. : Usine et bureaux" />

          <label for="r-logo">Logo (PNG, JPG ou WebP, 1 Mo max.)</label>
          @if (preview()) {
            <div class="logo-row">
              <img [src]="preview()" alt="Aperçu du logo" class="logo big" />
              <button type="button" class="b b-line b-sm" (click)="clearLogo()">Retirer le logo</button>
            </div>
          }
          <input id="r-logo" #logoInput type="file" accept=".png,.jpg,.jpeg,.webp" (change)="onFile($event)" />

          <div class="actions-row">
            <button type="submit" class="b b-primary" [disabled]="busy()">{{ busy() ? 'Enregistrement…' : 'Enregistrer' }}</button>
            @if (editing(); as r) {
              <button type="button" class="b b-danger" (click)="remove(r)" [disabled]="busy()">Supprimer</button>
            }
            @if (saved()) { <span class="saved">Enregistré ✓</span> }
          </div>
        </form>
      }
    </div>
  `,
  styles: `
    .row { display: flex; align-items: center; }
    .row .item { display: flex; gap: .85rem; align-items: center; flex: 1; min-width: 0; }
    .txt { flex: 1; min-width: 0; }
    .logo { width: 40px; height: 40px; object-fit: contain; border-radius: 10px; flex-shrink: 0; background: #fff; }
    .logo.ph { display: grid; place-items: center; background: var(--mist); color: var(--blue); font: 800 .85rem var(--font-display); }
    .logo.big { width: 72px; height: 72px; border: 1px solid var(--line); }
    .logo-row { display: flex; align-items: center; gap: 1rem; margin-bottom: .6rem; }
    .move { display: flex; flex-direction: column; padding-right: .6rem; gap: .2rem; }
    .move button { border: 1px solid var(--line); background: #fff; border-radius: 6px; width: 30px; height: 26px; cursor: pointer; color: var(--ink); }
    .move button:disabled { opacity: .3; cursor: default; }
    .hint { padding: .75rem 1.1rem; border-top: 1px solid var(--line); }
    .err { color: #b3121d; font-size: .9rem; margin-top: .3rem; }
    input[type=file] { background: var(--mist); }
  `,
})
export class ReferencesAdminComponent {
  private admin = inject(AdminService);
  private site = inject(SiteService);
  private fb = inject(FormBuilder);
  private readonly logoInput = viewChild<ElementRef<HTMLInputElement>>('logoInput');

  readonly items = signal<ClientRef[]>([]);
  readonly sectors = signal<Sector[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly error = signal('');
  readonly editing = signal<ClientRef | null>(null);
  readonly open = signal(false);
  readonly q = signal('');
  readonly sector = signal('');
  readonly preview = signal('');
  private file: File | null = null;
  private removeLogo = false;

  readonly filtered = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.items().filter((r) =>
      (!this.sector() || r.sector === this.sector()) &&
      (!q || r.client.toLowerCase().includes(q) || r.project.toLowerCase().includes(q)));
  });
  /** L'ordre se change sur la liste complète ou filtrée par secteur, pas pendant une recherche */
  readonly canMove = computed(() => !this.q().trim());

  readonly form = this.fb.nonNullable.group({
    client: ['', Validators.required],
    sector: [''],
    project: [''],
  });

  constructor() { this.load(); }

  async load() {
    try {
      const [refs, sectors] = await Promise.all([this.admin.references(), this.admin.sectors()]);
      this.items.set(refs);
      this.sectors.set(sectors);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  count(s: string) { return this.items().filter((r) => r.sector === s).length; }
  initials(name: string) {
    return name.replace(/^STE\s+/i, '').split(/[\s–-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  }

  private resetFile() {
    this.file = null;
    this.removeLogo = false;
    const input = this.logoInput()?.nativeElement;
    if (input) input.value = '';
  }

  startNew() {
    revealPanel();
    this.editing.set(null);
    this.open.set(true);
    this.saved.set(false);
    this.preview.set('');
    this.resetFile();
    this.form.reset({ client: '', sector: this.sector() || this.sectors()[0]?.title || '', project: '' });
  }

  edit(r: ClientRef) {
    revealPanel();
    this.editing.set(r);
    this.open.set(true);
    this.saved.set(false);
    this.preview.set(r.logo ? '/' + r.logo : '');
    this.resetFile();
    this.form.reset({ client: r.client, sector: r.sector, project: r.project });
  }

  close() { this.open.set(false); this.editing.set(null); }

  onFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (!f) return;
    if (!LOGO_EXT.test(f.name) || f.size > 1024 * 1024) {
      this.error.set('Logo accepté : PNG, JPG ou WebP, 1 Mo maximum.');
      input.value = '';
      return;
    }
    this.error.set('');
    this.file = f;
    this.removeLogo = false;
    const reader = new FileReader();
    reader.onload = () => this.preview.set(String(reader.result));
    reader.readAsDataURL(f);
  }

  clearLogo() {
    this.resetFile();
    this.removeLogo = true;
    this.preview.set('');
  }

  async save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const data = new FormData();
    data.append('client', v.client);
    data.append('sector', v.sector);
    data.append('project', v.project);
    if (this.file) data.append('logo', this.file);
    if (this.removeLogo) data.append('removeLogo', '1');

    const cur = this.editing();
    this.busy.set(true);
    this.error.set('');
    try {
      const r = cur ? await this.admin.updateReference(cur.id!, data) : await this.admin.createReference(data);
      await this.load();
      this.site.reload();
      this.edit(this.items().find((x) => x.id === r.id) ?? r);
      this.saved.set(true);
    } catch (e) {
      this.error.set(errorMessage(e, 'Enregistrement impossible.'));
    } finally {
      this.busy.set(false);
    }
  }

  async remove(r: ClientRef) {
    if (!confirm(`Supprimer la référence « ${r.client} » ?`)) return;
    this.busy.set(true);
    try {
      await this.admin.deleteReference(r.id!);
      this.close();
      await this.load();
      this.site.reload();
    } catch (e) {
      this.error.set(errorMessage(e, 'Suppression impossible.'));
    } finally {
      this.busy.set(false);
    }
  }

  isFirst(r: ClientRef) { return this.filtered()[0]?.id === r.id; }
  isLast(r: ClientRef) { const f = this.filtered(); return f[f.length - 1]?.id === r.id; }

  /** Échange la référence avec sa voisine visible (dans la liste filtrée par secteur) */
  async move(r: ClientRef, d: number) {
    const visible = this.filtered();
    const other = visible[visible.findIndex((x) => x.id === r.id) + d];
    if (!other) return;
    const list = [...this.items()];
    const a = list.findIndex((x) => x.id === r.id);
    const b = list.findIndex((x) => x.id === other.id);
    [list[a], list[b]] = [list[b], list[a]];
    this.items.set(list);
    this.busy.set(true);
    try {
      await this.admin.orderReferences(list.map((x) => x.id!));
      this.site.reload();
    } catch (e) {
      this.error.set(errorMessage(e, 'Ordre non enregistré.'));
      await this.load();
    } finally {
      this.busy.set(false);
    }
  }
}
