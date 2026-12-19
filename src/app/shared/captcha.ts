import { Component, ElementRef, OnDestroy, afterNextRender, output, viewChild } from '@angular/core';
import { CONFIG } from '../core/config';

declare global {
  interface Window {
    turnstile?: {
      render(el: HTMLElement, opts: Record<string, unknown>): string;
      reset(id: string): void;
      remove(id: string): void;
    };
  }
}

let script: Promise<void> | undefined;
/** Carga el script de Turnstile una sola vez por página. */
function loadTurnstile(): Promise<void> {
  return (script ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      script = undefined;
      reject();
    };
    document.head.append(s);
  }));
}

/** Verificación de humano (Cloudflare Turnstile). Sin site key configurada no muestra nada. */
@Component({
  selector: 'app-captcha',
  template: `<div #box class="captcha"></div>`,
  styles: `.captcha:empty { display: none; } .captcha { min-height: 65px; }`,
})
export class Captcha implements OnDestroy {
  static readonly enabled = !!CONFIG.turnstileSiteKey;
  readonly token = output<string>();
  private box = viewChild.required<ElementRef<HTMLElement>>('box');
  private id?: string;

  constructor() {
    if (!Captcha.enabled) return;
    afterNextRender(async () => {
      try {
        await loadTurnstile();
      } catch {
        return;
      }
      this.id = window.turnstile?.render(this.box().nativeElement, {
        sitekey: CONFIG.turnstileSiteKey,
        language: 'es',
        theme: 'auto',
        callback: (t: string) => this.token.emit(t),
        'expired-callback': () => this.token.emit(''),
        'error-callback': () => this.token.emit(''),
      });
    });
  }

  /** Cada token sirve una vez: después de un intento hay que pedir otro. */
  reset() {
    this.token.emit('');
    if (this.id) window.turnstile?.reset(this.id);
  }

  ngOnDestroy() {
    if (this.id) window.turnstile?.remove(this.id);
  }
}
