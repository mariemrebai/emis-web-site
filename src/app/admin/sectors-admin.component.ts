import { revealPanel } from './reveal';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/api.service';
import { Sector, SiteService } from '../core/site.service';
import { IconComponent } from '../public/icon.component';

export const SECTOR_ICONS = ['egg', 'factory', 'office', 'health', 'drop', 'bolt', 'wrench', 'building', 'chip', 'sun', 'board', 'shield', 'user', 'clock', 'pin'];

@Component({
  selector: 'app-sectors-admin',
  imports: [IconComponent, ReactiveFormsModule],
  template: `
    <div class="page-head">
      <div>
        <h1>Secteurs</h1>
        <p class="sub">Section « Nos secteurs » de l’accueil et filtres des références. Utilisez ↑ ↓ pour changer l’ordre.</p>
      </div>
      <button type="button" class="b b-primary" (click)="startNew()">+ Nouveau secteur</button>
    </div>

    @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }

    <div class="split">
      <section class="box">
        <ul class="list">
          @for (s of items(); track s.id; let i = $index, last = $last) {
            <li class="row">
              <button type="button" class="item" [class.sel]="editing()?.id === s.id" (click)="edit(s)">
                <span class="ic"><app-icon [name]="s.icon" [size]="22" /></span>
                <span class="txt"><strong>{{ s.title }}</strong><p>{{ s.text }} · {{ s.refs }} référence(s)</p></span>
              </button>
              <span class="move">
                <button type="button" (click)="move(i, -1)" [disabled]="i === 0 || busy()" aria-label="Monter">↑</button>
                <button type="button" (click)="move(i, 1)" [disabled]="last || busy()" aria-label="Descendre">↓</button>
              </span>
            </li>
          } @empty {
            <li><p class="empty">{{ loading() ? 'Chargement…' : 'Aucun secteur.' }}</p></li>
          }
        </ul>
      </section>

      @if (open()) {
        <form class="box panel" [formGroup]="form" (ngSubmit)="save()">
          <div class="panel-head">
            <h2>{{ editing() ? 'Modifier le secteur' : 'Nouveau secteur' }}</h2>
            <button type="button" class="b b-line b-sm" (click)="close()">Fermer</button>
          </div>

          <label for="s-title">Nom *</label>
          <input id="s-title" formControlName="title" placeholder="Ex. : Agroalimentaire" />
          @if (editing() && form.controls.title.value !== editing()!.title && editing()!.refs) {
            <p class="muted">Les {{ editing()!.refs }} référence(s) de ce secteur seront renommées automatiquement.</p>
          }

          <label for="s-text">Description courte</label>
          <input id="s-text" formControlName="text" placeholder="Ex. : Usines, ateliers" />

          <label>Icône</label>
          <div class="icons" role="radiogroup" aria-label="Icône">
            @for (ic of icons; track ic) {
              <button type="button" role="radio" [attr.aria-checked]="form.controls.icon.value === ic" [attr.aria-label]="ic"
                      [class.on]="form.controls.icon.value === ic" (click)="form.controls.icon.setValue(ic)">
                <app-icon [name]="ic" [size]="22" />
              </button>
            }
          </div>

          <div class="actions-row">
            <button type="submit" class="b b-primary" [disabled]="busy()">Enregistrer</button>
            @if (editing(); as s) {
              <button type="button" class="b b-danger" (click)="remove(s)" [disabled]="busy()">Supprimer</button>
            }
            @if (saved()) { <span class="saved">Enregistré ✓</span> }
          </div>
        </form>
      }
    </div>
  `,
  styles: `
    .row { display: flex; align-items: center; }
    .row .item { display: flex; gap: .9rem; align-items: center; flex: 1; min-width: 0; }
    .txt { flex: 1; min-width: 0; }
    .ic { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 10px; background: var(--mist); color: var(--blue); flex-shrink: 0; }
    .move { display: flex; flex-direction: column; padding-right: .6rem; gap: .2rem; }
    .move button { border: 1px solid var(--line); background: #fff; border-radius: 6px; width: 30px; height: 26px; cursor: pointer; color: var(--ink); }
    .move button:disabled { opacity: .3; cursor: default; }
    .icons { display: flex; flex-wrap: wrap; gap: .4rem; }
    .icons button { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 10px; border: 1px solid var(--line); background: #fff; color: var(--ink); cursor: pointer; }
    .icons button.on { border-color: var(--blue); background: #e8eefc; color: var(--blue); box-shadow: 0 0 0 2px var(--blue); }
    .muted { margin-top: .3rem; }
  `,
})
export class SectorsAdminComponent {
  private admin = inject(AdminService);
  private site = inject(SiteService);
  private fb = inject(FormBuilder);
  readonly icons = SECTOR_ICONS;
  readonly items = signal<Sector[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly error = signal('');
  readonly editing = signal<Sector | null>(null);
  readonly open = signal(false);

  readonly form = this.fb.nonNullable.group({
    title: ['', Validators.required],
    text: [''],
    icon: ['bolt'],
  });

  constructor() { this.load(); }

  async load() {
    try {
      this.items.set(await this.admin.sectors());
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  startNew() {
    revealPanel();
    this.editing.set(null);
    this.open.set(true);
    this.saved.set(false);
    this.form.reset({ title: '', text: '', icon: 'bolt' });
  }

  edit(s: Sector) {
    revealPanel();
    this.editing.set(s);
    this.open.set(true);
    this.saved.set(false);
    this.form.reset({ title: s.title, text: s.text, icon: s.icon });
  }

  close() { this.open.set(false); this.editing.set(null); }

  private async run(fn: () => Promise<unknown>, fallback: string) {
    this.busy.set(true);
    this.error.set('');
    try {
      await fn();
      await this.load();
      this.site.reload();
      return true;
    } catch (e) {
      this.error.set(errorMessage(e, fallback));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  async save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const cur = this.editing();
    let id = cur?.id;
    const ok = await this.run(async () => {
      const s = cur ? await this.admin.updateSector(cur.id!, v) : await this.admin.createSector(v);
      id = s.id;
    }, 'Enregistrement impossible.');
    if (ok) {
      const s = this.items().find((x) => x.id === id);
      if (s) this.edit(s);
      this.saved.set(true);
    }
  }

  async remove(s: Sector) {
    if (s.refs) {
      this.error.set(`${s.refs} référence(s) utilisent « ${s.title} » : changez-les de secteur avant de le supprimer.`);
      return;
    }
    if (!confirm(`Supprimer le secteur « ${s.title} » ?`)) return;
    if (await this.run(() => this.admin.deleteSector(s.id!), 'Suppression impossible.')) this.close();
  }

  async move(i: number, d: number) {
    const list = [...this.items()];
    [list[i], list[i + d]] = [list[i + d], list[i]];
    this.items.set(list);
    await this.run(() => this.admin.orderSectors(list.map((s) => s.id!)), 'Ordre non enregistré.');
  }
}
