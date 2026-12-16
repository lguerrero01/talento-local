import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Store } from './core/store';
import { Icon } from './shared/icon';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  store = inject(Store);
  private router = inject(Router);
  menuOpen = signal(false);

  logout() {
    this.store.logout();
    this.menuOpen.set(false);
    this.router.navigateByUrl('/');
  }

  reset() {
    this.store.resetDemo();
    this.router.navigateByUrl('/');
    this.store.notify('Datos de demo restaurados.');
  }
}
