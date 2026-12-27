import { Component, inject, input, signal } from '@angular/core';
import { Store } from '../core/store';
import { Icon } from './icon';

/** Evento de Chrome / Edge / Android para instalar la app (no está en los tipos del DOM). */
type InstallEvent = Event & { prompt(): Promise<unknown> };

const standalone = matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone;
const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
const event = signal<InstallEvent | null>(null);
/** Se ofrece instalar: el navegador lo permite, o es un iPhone (ahí se hace a mano desde Compartir). */
const canInstall = signal(isIos && !standalone);

// A nivel de módulo: el evento puede llegar antes de que Angular arranque.
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  event.set(e as InstallEvent);
  canInstall.set(true);
});
addEventListener('appinstalled', () => canInstall.set(false));

/** Botón "Descargar app": instala la PWA; en iPhone muestra los pasos. No aparece si ya está instalada o el navegador no puede. */
@Component({
  selector: 'app-install-button',
  imports: [Icon],
  template: `
    @if (canInstall()) {
      <button type="button" class="btn btn-ghost" [class.btn-block]="block()" (click)="install()"><app-icon name="download" [size]="18" /> Descargar app</button>
    }
  `,
})
export class InstallButton {
  private store = inject(Store);
  block = input(false);
  canInstall = canInstall;

  async install() {
    const e = event();
    if (!e) return this.store.notify('En iPhone: toca Compartir y luego "Agregar a inicio".');
    // El evento sirve una sola vez; si la persona cancela, el navegador manda otro más adelante.
    event.set(null);
    canInstall.set(false);
    await e.prompt();
  }
}
