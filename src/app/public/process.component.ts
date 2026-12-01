import { Component } from '@angular/core';
import { STEPS } from '../company';

@Component({
  selector: 'app-process',
  template: `
    <section id="methode" class="section">
      <div class="wrap">
        <header class="sec-head">
          <p class="kicker">Notre méthode</p>
          <h2>Comment nous travaillons</h2>
        </header>
        <ol class="steps">
          @for (s of steps; track s.title; let i = $index) {
            <li>
              <span class="node" aria-hidden="true">{{ i + 1 }}</span>
              <h3>{{ s.title }}</h3>
              <p>{{ s.text }}</p>
            </li>
          }
        </ol>
      </div>
    </section>
  `,
  styles: `
    .steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 2rem; }
    .steps li { position: relative; }
    .node { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--red); box-shadow: 0 0 0 6px #fde8ea; color: #fff; font: 700 1.1rem var(--font-display); position: relative; z-index: 1; }
    .steps li:not(:last-child)::after { content: ''; position: absolute; top: 19px; left: 52px; right: -1rem; height: 2px; background: repeating-linear-gradient(90deg, var(--red) 0 6px, transparent 6px 12px); }
    h3 { font-size: 1.25rem; font-weight: 700; margin: 1rem 0 .4rem; }
    p { color: var(--muted); max-width: 30ch; }

    @media (max-width: 760px) {
      .steps { grid-template-columns: 1fr; gap: 1.75rem; }
      .steps li { padding-left: 60px; }
      .node { position: absolute; left: 0; top: 0; }
      h3 { margin-top: 0; }
      .steps li:not(:last-child)::after { top: 44px; bottom: -1.75rem; left: 19px; right: auto; width: 2px; height: auto; background: repeating-linear-gradient(180deg, var(--red) 0 6px, transparent 6px 12px); }
    }
  `,
})
export class ProcessComponent {
  readonly steps = STEPS;
}
