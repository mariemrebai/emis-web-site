import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';

const KEY = 'emis-admin-token';

function read(): string | null {
  try { return sessionStorage.getItem(KEY); } catch { return null; }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  readonly token = signal<string | null>(read());
  readonly user = signal('');

  async login(username: string, password: string) {
    const r = await firstValueFrom(this.http.post<{ token: string; user: string }>('/api/admin/login', { username, password }));
    try { sessionStorage.setItem(KEY, r.token); } catch { /* navigation privée */ }
    this.token.set(r.token);
    this.user.set(r.user);
  }

  logout(expired = false) {
    try { sessionStorage.removeItem(KEY); } catch { /* rien */ }
    this.token.set(null);
    this.router.navigate(['/admin/connexion'], expired ? { queryParams: { expire: 1 } } : {});
  }
}

/** Ajoute le jeton aux appels admin et déconnecte si la session a expiré. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/admin') || req.url.endsWith('/login')) return next(req);
  const auth = inject(AuthService);
  const token = auth.token();
  const authed = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(authed).pipe(
    catchError((e) => {
      if (e.status === 401) auth.logout(true);
      return throwError(() => e);
    }),
  );
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.token() ? true : inject(Router).createUrlTree(['/admin/connexion']);
};
