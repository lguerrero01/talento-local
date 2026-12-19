import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Store } from '../core/store';
import { Icon } from './icon';

/** Tarjeta para activar los avisos push en este navegador o celular. */
@Component({
  selector: 'app-push-toggle',
  imports: [Icon],
  template: `
    @let st = store.pushState();
    @if (st !== 'on') {
      <div class="card cta-card rise">
        <span class="cta-ic"><app-icon name="bell" [size]="20" /></span>
        <div>
          <b>Avisos en tu celular</b>
          <p class="small muted mb-0">
            @if (st === 'unsupported') { En iPhone: toca Compartir → "Agregar a inicio" y abre la app desde ahí para activar los avisos. }
            @else if (st === 'denied') { Bloqueaste los avisos. Actívalos en los permisos del sitio de tu navegador. }
            @else { {{ text() }} }
          </p>
        </div>
        @if (st === 'off') {
          <button class="btn btn-primary btn-sm" (click)="enable()" [class.loading]="busy()" [disabled]="busy()"><app-icon name="bell" [size]="16" /> Activar avisos</button>
        }
      </div>
    } @else {
      <p class="small muted on"><app-icon name="checkCircle" [size]="16" /> Avisos activos en este dispositivo · <button class="linkish" (click)="store.disablePush()">Desactivar</button></p>
    }
  `,
  styles: `
    .on { display: flex; align-items: center; gap: 6px; margin: 12px 0 0; }
    .on app-icon { color: var(--cta-ink); }
    .linkish { border: 0; background: none; padding: 0; color: var(--link); font: inherit; cursor: pointer; text-decoration: underline; }
  `,
})
export class PushToggle implements OnInit {
  store = inject(Store);
  text = input('Te avisamos al instante cuando publiquen un empleo para tu zona y tu perfil.');
  busy = signal(false);

  ngOnInit() {
    void this.store.checkPush();
  }

  async enable() {
    this.busy.set(true);
    const err = await this.store.enablePush();
    this.busy.set(false);
    this.store.notify(err ?? 'Avisos activados.', err ? 'error' : 'ok');
  }
}
