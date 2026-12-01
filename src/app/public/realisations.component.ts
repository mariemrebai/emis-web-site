import { Component, ElementRef, computed, signal, viewChild } from '@angular/core';
import { IconComponent } from './icon.component';
import { PROJECTS, Project } from '../company';

@Component({
  selector: 'app-realisations',
  imports: [IconComponent],
  template: `
    <section id="prestations" class="section section-mist">
      <div class="wrap">
        <header class="sec-head">
          <p class="kicker">En images</p>
          <h2>Nos prestations</h2>
        </header>

        <ul class="grid">
          @for (p of projects; track p.id) {
            <li>
              @if (!missing().has(p.id)) {
                <button type="button" class="tile" (click)="open(p)" [attr.aria-label]="'Agrandir la photo : ' + p.title">
                  <span class="media">
                    <img [src]="p.src" [alt]="p.alt" width="1672" height="941" loading="lazy" (error)="markMissing(p)" />
                  </span>
                  <span class="cap"><app-icon [name]="p.icon" [size]="20" /><strong>{{ p.title }}</strong></span>
                </button>
              } @else {
                <!-- Photo pas encore fournie : carte avec icône -->
                <div class="tile no-photo">
                  <span class="media"><span class="ph"><app-icon [name]="p.icon" [size]="44" /></span></span>
                  <span class="cap"><app-icon [name]="p.icon" [size]="20" /><strong>{{ p.title }}</strong></span>
                </div>
              }
            </li>
          }
        </ul>
      </div>

      <dialog #dlg class="lightbox" aria-label="Photo agrandie" (click)="onBackdrop($event)" (keydown)="onKey($event)" (close)="current.set(null)">
        @if (current(); as p) {
          <figure>
            <img [src]="p.src" [alt]="p.alt" />
            <figcaption>{{ p.title }}</figcaption>
          </figure>
          <div class="bar">
            <button type="button" (click)="step(-1)">Précédente</button>
            <button type="button" (click)="step(1)">Suivante</button>
            <button type="button" class="close" (click)="close()">Fermer</button>
          </div>
        }
      </dialog>
    </section>
  `,
  styles: `
    .grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; }
    @media (max-width: 900px) { .grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 560px) { .grid { grid-template-columns: 1fr; } }

    .tile { display: block; width: 100%; padding: 0; text-align: left; font: inherit; background: #fff; border: 1px solid var(--line); border-radius: var(--radius); overflow: hidden; cursor: zoom-in; box-shadow: var(--shadow); transition: transform .2s, box-shadow .2s; }
    .tile:hover { transform: translateY(-4px); box-shadow: var(--shadow-lg); }
    .media { position: relative; display: block; overflow: hidden; aspect-ratio: 16 / 10; background: var(--ink-2); }
    .tile img { display: block; width: 100%; height: 100%; object-fit: cover; color: transparent; transition: transform .4s; }
    .tile:hover img { transform: scale(1.05); }
    .no-photo { cursor: default; }
    .no-photo:hover { transform: none; box-shadow: var(--shadow); }
    .ph { display: grid; place-items: center; width: 100%; height: 100%; color: #fff;
      background: radial-gradient(circle at 75% 25%, #2350d8 0%, transparent 60%), linear-gradient(135deg, var(--ink) 0%, var(--ink-2) 100%); }
    .cap { display: flex; align-items: center; gap: .6rem; padding: 1rem 1.15rem; background: #fff; color: var(--red); }
    .cap strong { color: var(--ink); font: 700 1.1rem var(--font-display); }

    .lightbox { border: 0; padding: 0; background: transparent; width: min(1000px, 94vw); max-width: none; color: #fff; }
    .lightbox::backdrop { background: rgba(10, 30, 79, .88); }
    .lightbox :focus-visible { outline-color: #fff; }
    figure { margin: 0; }
    figure img { display: block; width: 100%; max-height: 74vh; object-fit: contain; background: #fff; border-radius: var(--radius); }
    figcaption { padding: .75rem 0; }
    .bar { display: flex; gap: .5rem; }
    .bar button { font: 600 1rem var(--font-body); padding: .6rem 1.1rem; border: 0; border-radius: 10px; background: #fff; color: var(--ink); cursor: pointer; }
    .bar .close { margin-left: auto; background: var(--red); color: #fff; }
  `,
})
export class RealisationsComponent {
  readonly projects = PROJECTS;
  readonly current = signal<Project | null>(null);
  readonly missing = signal(new Set<string>());
  /* Navigation de la visionneuse : uniquement les cartes qui ont une photo */
  private readonly withPhoto = computed(() => PROJECTS.filter((p) => !this.missing().has(p.id)));
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  markMissing(p: Project) {
    this.missing.update((set) => new Set(set).add(p.id));
  }

  open(p: Project) {
    this.current.set(p);
    this.dlg().nativeElement.showModal();
  }

  close() { this.dlg().nativeElement.close(); }

  step(d: number) {
    const list = this.withPhoto();
    const i = list.findIndex((x) => x.id === this.current()?.id);
    if (i < 0 || !list.length) return;
    this.current.set(list[(i + d + list.length) % list.length]);
  }

  onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') this.step(1);
    else if (e.key === 'ArrowLeft') this.step(-1);
  }

  onBackdrop(e: MouseEvent) {
    if (e.target === this.dlg().nativeElement) this.close();
  }
}
