import { Component, inject, input, signal } from '@angular/core';
import { Store } from '../core/store';
import { Icon } from './icon';
import { Avatar } from './ui';

/** Avatar grande del usuario con un botón para subir su logo (empresa) o foto (candidato). */
@Component({
  selector: 'app-avatar-upload',
  imports: [Avatar, Icon],
  template: `
    <label class="wrap" [class.busy]="busy()" [attr.title]="label()">
      <app-avatar class="lg" [class.round]="round()" [name]="name()" [src]="store.user()?.avatarUrl" />
      <span class="cam" aria-hidden="true"><app-icon [name]="busy() ? 'refresh' : 'image'" [size]="14" /></span>
      <input type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" [attr.aria-label]="label()" (change)="pick($event)" [disabled]="busy()" />
    </label>
  `,
  styles: `
    .wrap { position: relative; display: inline-block; cursor: pointer; border-radius: 18px; }
    .wrap:focus-within { outline: 2px solid var(--link); outline-offset: 3px; }
    .cam { position: absolute; right: -4px; bottom: -4px; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
      background: var(--primary); color: #fff; border: 2px solid var(--surface); transition: transform .15s; }
    .wrap:hover .cam { transform: scale(1.1); }
    .busy { opacity: .6; cursor: progress; }
    .busy .cam app-icon { animation: spin 1s linear infinite; }
  `,
})
export class AvatarUpload {
  store = inject(Store);
  name = input.required<string>();
  label = input('Cambiar foto');
  round = input(false);
  busy = signal(false);

  async pick(e: Event) {
    const el = e.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    this.busy.set(true);
    const err = await this.store.uploadAvatar(file);
    this.busy.set(false);
    this.store.notify(err ?? 'Imagen actualizada.', err ? 'error' : 'ok');
  }
}
