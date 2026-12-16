import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CITIES } from '../core/config';
import { Role } from '../core/models';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-auth',
  imports: [FormsModule, RouterLink, Icon],
  template: `
    <div class="container wrap">
      <div class="card box">
        @if (mode() === 'login') {
          <h1>Entrar</h1>
          <p class="muted">Accede a tu panel para seguir tus postulaciones.</p>
          <form class="stack" #f="ngForm" (ngSubmit)="login(f)">
            <div class="field">
              <label for="email">Correo</label>
              <input id="email" class="input" type="email" name="email" ngModel required autocomplete="email" />
            </div>
            <div class="field">
              <label for="pass">Contraseña</label>
              <input id="pass" class="input" type="password" name="password" ngModel required autocomplete="current-password" />
            </div>
            @if (error()) { <p class="error mb-0" role="alert">{{ error() }}</p> }
            <button class="btn btn-primary btn-block" type="submit">Entrar</button>
          </form>
          <p class="small center">¿No tienes cuenta? <a routerLink="/registro">Créala gratis</a></p>

          <hr class="divider" />
          <p class="label">Cuentas de demostración</p>
          <div class="demo">
            @for (d of demos; track d.email) {
              <button class="btn btn-outline btn-sm" (click)="demo(d.email, d.pass)"><app-icon [name]="d.icon" [size]="16" /> {{ d.label }}</button>
            }
          </div>
        } @else {
          <span class="chip">Paso 1 de 2 · Registro rápido</span>
          <h1>Crea tu cuenta gratis</h1>
          <div class="seg" role="tablist" aria-label="Tipo de cuenta">
            <button role="tab" [attr.aria-selected]="role() === 'candidato'" [class.on]="role() === 'candidato'" (click)="role.set('candidato')"><app-icon name="user" [size]="18" /> Busco empleo</button>
            <button role="tab" [attr.aria-selected]="role() === 'empresa'" [class.on]="role() === 'empresa'" (click)="role.set('empresa')"><app-icon name="building" [size]="18" /> Soy empresa</button>
          </div>
          <form class="stack" #f="ngForm" (ngSubmit)="register(f)">
            @if (role() === 'empresa') {
              <div class="field">
                <label for="cname">Nombre de la empresa</label>
                <input id="cname" class="input" name="companyName" ngModel required />
              </div>
              <div class="grid-2">
                <div class="field">
                  <label for="rif">RIF</label>
                  <input id="rif" class="input" name="rif" ngModel required placeholder="J-12345678-9" />
                </div>
                <div class="field">
                  <label for="ccity">Ciudad</label>
                  <select id="ccity" class="select" name="city" ngModel required>
                    @for (c of cities; track c) { <option [value]="c">{{ c }}</option> }
                  </select>
                </div>
              </div>
            }
            <div class="field">
              <label for="name">{{ role() === 'empresa' ? 'Nombre del reclutador' : 'Nombre y apellido' }}</label>
              <input id="name" class="input" name="name" ngModel required minlength="3" autocomplete="name" />
            </div>
            <div class="field">
              <label for="remail">Correo</label>
              <input id="remail" class="input" type="email" name="email" ngModel required email autocomplete="email" />
            </div>
            <div class="field">
              <label for="phone">Teléfono</label>
              <input id="phone" class="input" type="tel" name="phone" ngModel required pattern="[0-9+\\-\\s]{10,15}" placeholder="0412-123-4567" autocomplete="tel" />
            </div>
            <div class="field">
              <label for="rpass">Contraseña</label>
              <input id="rpass" class="input" type="password" name="password" ngModel required minlength="6" autocomplete="new-password" />
              <span class="hint">Mínimo 6 caracteres.</span>
            </div>
            @if (error()) { <p class="error mb-0" role="alert">{{ error() }}</p> }
            <button class="btn btn-cta btn-block" type="submit">Crear cuenta</button>
          </form>
          <p class="small center">¿Ya tienes cuenta? <a routerLink="/entrar">Entrar</a></p>
        }
      </div>
    </div>
  `,
  styles: `
    .wrap { display: grid; place-items: center; padding-block: 40px; }
    .box { width: 100%; max-width: 460px; padding: 28px; display: flex; flex-direction: column; gap: 12px; }
    h1 { font-size: 1.75rem; margin: 4px 0 0; }
    .demo { display: grid; gap: 8px; }
    .demo .btn { justify-content: flex-start; }
    .seg { margin-bottom: 4px; }
    .seg button { padding: 0 8px; }
  `,
})
export class Auth {
  private store = inject(Store);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  cities = CITIES;
  mode = computed(() => this.route.snapshot.data['mode'] as 'login' | 'register');
  role = signal<Role>(this.route.snapshot.queryParamMap.get('rol') === 'empresa' ? 'empresa' : 'candidato');
  error = signal('');
  demos = [
    { label: 'Candidata (María, plan gratis)', email: 'demo@talento.local', pass: 'demo123', icon: 'user' },
    { label: 'Empresa (Grupo Ávila, Corporativo)', email: 'empresa@talento.local', pass: 'demo123', icon: 'building' },
    { label: 'Administrador (aprobar pagos)', email: 'admin@talento.local', pass: 'admin123', icon: 'shield' },
  ];

  private go() {
    this.router.navigateByUrl(this.store.homeUrl());
  }

  login(f: NgForm) {
    if (f.invalid) return this.error.set('Completa correo y contraseña.');
    if (!this.store.login(f.value.email, f.value.password)) return this.error.set('Correo o contraseña incorrectos.');
    this.go();
  }

  demo(email: string, pass: string) {
    this.store.login(email, pass);
    this.go();
  }

  register(f: NgForm) {
    if (f.invalid) {
      f.control.markAllAsTouched();
      return this.error.set('Revisa los campos: todos son obligatorios y el teléfono debe tener 10 dígitos o más.');
    }
    const v = f.value;
    const err = this.store.register({
      name: v.name, email: v.email, phone: v.phone, password: v.password, role: this.role(),
      company: this.role() === 'empresa' ? { name: v.companyName, rif: v.rif, city: v.city } : undefined,
    });
    if (err) return this.error.set(err);
    this.store.notify('¡Cuenta creada!');
    this.go();
  }
}
