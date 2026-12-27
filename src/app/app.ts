import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Store } from './core/store';
import { Icon } from './shared/icon';
import { InstallButton } from './shared/install';
import { CV_LINK } from './shared/ui';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet, Icon, InstallButton],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: {
    '(document:keydown.escape)': 'menuOpen.set(false)',
    '(window:online)': 'offline.set(false); store.refresh()',
    '(window:offline)': 'offline.set(true)',
  },
})
export class App {
  store = inject(Store);
  private router = inject(Router);
  menuOpen = signal(false);
  offline = signal(!navigator.onLine);
  year = new Date().getFullYear();
  cvUrl = CV_LINK;

  /** Barra de progreso superior: navegación en curso (carga de la página, guards) o datos de sesión cargando. */
  busy = computed(() => !!this.router.currentNavigation() || this.store.loading());

  async logout() {
    this.menuOpen.set(false);
    await this.store.logout();
    this.router.navigateByUrl('/');
  }
}
