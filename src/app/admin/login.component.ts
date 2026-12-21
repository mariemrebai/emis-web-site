import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { SiteService } from '../core/site.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="adm wrap-login">
      <form class="card-login" (ngSubmit)="submit()">
        @if (logo()) { <img [src]="logo()" alt="EMIS" class="logo" /> }
        <h1>Espace administration</h1>
        <p class="sub">Gestion des offres, candidatures et devis.</p>

        @if (expire() && !error()) { <p class="alert">Votre session a expiré, reconnectez-vous.</p> }
        @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }

        <label for="u">Identifiant</label>
        <input id="u" name="u" [(ngModel)]="username" autocomplete="username" required />
        <label for="p">Mot de passe</label>
        <input id="p" name="p" type="password" [(ngModel)]="password" autocomplete="current-password" required />

        <button class="b b-primary full" type="submit" [disabled]="busy()">{{ busy() ? 'Connexion…' : 'Se connecter' }}</button>
        <a routerLink="/" class="back">← Retour au site</a>
      </form>
    </div>
  `,
  styles: `
    .wrap-login { min-height: 100vh; display: grid; place-items: center; padding: 1rem; background: radial-gradient(circle at 85% 20%, #1d3f99 0%, transparent 55%), var(--ink); }
    .card-login { width: min(400px, 100%); background: #fff; border-radius: var(--radius-lg); padding: 2rem; box-shadow: 0 24px 60px rgba(0, 0, 0, .3); }
    .logo { height: 60px; display: block; margin-bottom: 1rem; }
    .sub { margin-bottom: 1rem; }
    .alert { margin: .5rem 0 0; }
    .full { width: 100%; margin-top: 1.4rem; padding: .85rem; }
    .back { display: block; text-align: center; margin-top: 1rem; color: var(--muted); font-size: .9rem; }
  `,
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  readonly expire = input<string>();
  readonly logo = inject(SiteService).logo;
  readonly busy = signal(false);
  readonly error = signal('');
  username = '';
  password = '';

  constructor() {
    if (this.auth.token()) this.router.navigate(['/admin']);
  }

  async submit() {
    if (!this.username || !this.password) {
      this.error.set('Indiquez votre identifiant et votre mot de passe.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.username, this.password);
      this.router.navigate(['/admin']);
    } catch (e) {
      this.error.set(errorMessage(e, 'Connexion impossible.'));
    } finally {
      this.busy.set(false);
      this.password = '';
    }
  }
}
