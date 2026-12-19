import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { CONFIG } from './core/config';
import { Store } from './core/store';
import { Icon } from './shared/icon';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet, Icon],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: { '(document:keydown.escape)': 'menuOpen.set(false)' },
})
export class App {
  store = inject(Store);
  private router = inject(Router);
  menuOpen = signal(false);
  year = new Date().getFullYear();
  cvUrl = CONFIG.cvBuilderUrl;

  /** Barra de progreso superior: navegación en curso (carga de la página, guards) o datos de sesión cargando. */
  busy = computed(() => !!this.router.currentNavigation() || this.store.loading());

  async logout() {
    this.menuOpen.set(false);
    await this.store.logout();
    this.router.navigateByUrl('/');
  }
}
