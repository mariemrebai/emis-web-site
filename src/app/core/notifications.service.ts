import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/**
 * - unsupported : navigateur sans notifications push
 * - ios-install : iPhone/iPad, il faut d'abord ajouter l'espace admin à l'écran d'accueil
 * - denied      : notifications bloquées dans les réglages du navigateur
 * - off / on    : cet appareil n'est pas / est inscrit
 */
export type PushState = 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on';

/** Notifications push de l'espace admin (inscription de l'appareil, essai, désinscription). */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private http = inject(HttpClient);
  private base = '/api/admin/push';
  private reg: ServiceWorkerRegistration | null = null;

  readonly state = signal<PushState>('off');
  readonly busy = signal(false);
  readonly message = signal('');
  private msgTimer?: ReturnType<typeof setTimeout>;

  async init() {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      this.state.set(ios && !standalone ? 'ios-install' : 'unsupported');
      return;
    }
    try {
      this.reg = await navigator.serviceWorker.register('/push-sw.js');
      const sub = await this.reg.pushManager.getSubscription();
      if (Notification.permission === 'denied') this.state.set('denied');
      else if (sub) {
        this.state.set('on');
        this.save(sub).catch(() => {}); // garde le serveur à jour (abonnement renouvelé par le navigateur)
      } else this.state.set('off');
    } catch {
      this.state.set('unsupported');
    }
  }

  async enable() {
    if (!this.reg) return;
    this.busy.set(true);
    this.message.set('');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        this.state.set(perm === 'denied' ? 'denied' : 'off');
        return;
      }
      const { publicKey } = await firstValueFrom(this.http.get<{ publicKey: string }>(`${this.base}/key`));
      const sub = await this.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) });
      await this.save(sub);
      this.state.set('on');
      this.flash('Notifications activées sur cet appareil.');
    } catch {
      this.flash('Activation impossible. Réessayez.');
    } finally {
      this.busy.set(false);
    }
  }

  async disable() {
    const sub = await this.reg?.pushManager.getSubscription();
    this.busy.set(true);
    try {
      if (sub) {
        await firstValueFrom(this.http.post(`${this.base}/unsubscribe`, { endpoint: sub.endpoint })).catch(() => {});
        await sub.unsubscribe();
      }
      this.state.set('off');
      this.flash('Notifications désactivées sur cet appareil.');
    } finally {
      this.busy.set(false);
    }
  }

  async test() {
    const sub = await this.reg?.pushManager.getSubscription();
    if (!sub) return;
    this.message.set('');
    try {
      await firstValueFrom(this.http.post(`${this.base}/test`, { endpoint: sub.endpoint }));
      this.flash('Notification d’essai envoyée.');
    } catch {
      this.flash('Envoi de l’essai impossible.');
    }
  }

  /**
   * Notification système quand l'espace admin est ouvert et que cet appareil n'est PAS inscrit au push
   * (s'il l'est, le serveur envoie déjà la notification : on évite le doublon).
   */
  showLocal(title: string, body: string, url: string, tag: string) {
    if (this.state() === 'on' || !('Notification' in window) || Notification.permission !== 'granted') return;
    if (this.reg) this.reg.showNotification(title, { body, tag, icon: '/favicon-192.png', data: { url } }).catch(() => {});
  }

  private flash(text: string) {
    this.message.set(text);
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => this.message.set(''), 4000);
  }

  private save(sub: PushSubscription) {
    return firstValueFrom(this.http.post(`${this.base}/subscribe`, { subscription: sub.toJSON(), device: navigator.userAgent.slice(0, 200) }));
  }
}

function base64ToBytes(b64: string): Uint8Array {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
