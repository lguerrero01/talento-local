import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Role } from '../core/models';
import { Store } from '../core/store';
import { Captcha } from '../shared/captcha';
import { invalidFields } from '../shared/form';
import { Icon } from '../shared/icon';
import { PlaceFields } from '../shared/place-fields';

@Component({
  selector: 'app-auth',
  imports: [FormsModule, RouterLink, Icon, Captcha, PlaceFields],
  template: `
    <div class="container form-wrap">
      <div class="shell rise">
        <aside class="brand-panel">
          <img class="logo" src="logo-white.png" alt="Empleate Digital" width="656" height="116" />
          @if (mode() === 'register' && role() === 'empresa') {
            <h2>Contrata talento de tu zona</h2>
            <ul>
              <li><app-icon name="checkCircle" [size]="18" /> Primera vacante gratis</li>
              <li><app-icon name="checkCircle" [size]="18" /> Postulantes ordenados por puntaje ATS</li>
              <li><app-icon name="checkCircle" [size]="18" /> Chat sin exponer tu número</li>
            </ul>
          } @else {
            <h2>Tu próximo empleo está cerca</h2>
            <ul>
              <li><app-icon name="checkCircle" [size]="18" /> Vacantes reales de tu ciudad</li>
              <li><app-icon name="checkCircle" [size]="18" /> Auditor ATS para tu CV</li>
              <li><app-icon name="checkCircle" [size]="18" /> Sigue cada postulación en tiempo real</li>
            </ul>
          }
          <div class="mock" aria-hidden="true">
            <div class="mock-row"><span class="m-av"></span><span class="m-l"></span></div>
            <div class="mock-st"><span class="on"></span><span class="on"></span><span class="on"></span><span></span><span></span></div>
            <p>Tu CV fue visto · En revisión</p>
          </div>
        </aside>

        <div class="box">
          @if (mode() === 'login') {
            <h1>Bienvenido de vuelta</h1>
            <p class="muted mb-0">Entra para seguir tus postulaciones.</p>
            <form class="stack" #f="ngForm" (ngSubmit)="login(f)">
              <div class="field">
                <label for="email">Correo</label>
                <input id="email" class="input" type="email" name="email" ngModel required autocomplete="email" inputmode="email" placeholder="tu@correo.com" />
              </div>
              <div class="field">
                <label for="pass">Contraseña</label>
                <div class="pw">
                  <input id="pass" class="input" [type]="showPass() ? 'text' : 'password'" name="password" ngModel required autocomplete="current-password" />
                  <button type="button" class="eye" (click)="showPass.set(!showPass())" [attr.aria-label]="showPass() ? 'Ocultar contraseña' : 'Mostrar contraseña'" [attr.aria-pressed]="showPass()">
                    <app-icon [name]="showPass() ? 'eyeOff' : 'eye'" [size]="18" />
                  </button>
                </div>
              </div>
              <a routerLink="/recuperar" class="small forgot">¿Olvidaste tu contraseña?</a>
              <app-captcha (token)="captcha.set($event)" />
              @if (error()) { <p class="err-box" role="alert"><app-icon name="alert" [size]="16" /> {{ error() }}</p> }
              <button class="btn btn-primary btn-block btn-lg" type="submit" [class.loading]="busy()" [disabled]="busy()">Entrar</button>
            </form>
            <p class="small center mb-0 alt">¿No tienes cuenta? <a routerLink="/registro">Créala gratis</a></p>
          } @else if (mode() === 'forgot') {
            <h1>Recupera tu contraseña</h1>
            @if (sent()) {
              <p class="alert alert-ok mb-0" role="status"><app-icon name="checkCircle" [size]="18" /> Si el correo tiene una cuenta, te llegará un enlace para elegir una contraseña nueva. Revisa también la carpeta de spam.</p>
            } @else {
              <p class="muted mb-0">Escribe el correo de tu cuenta y te enviamos un enlace para elegir una contraseña nueva.</p>
              <form class="stack" #f="ngForm" (ngSubmit)="forgot(f)">
                <div class="field">
                  <label for="femail">Correo</label>
                  <input id="femail" class="input" type="email" name="email" ngModel required email autocomplete="email" inputmode="email" placeholder="tu@correo.com" />
                </div>
                <app-captcha (token)="captcha.set($event)" />
                @if (error()) { <p class="err-box" role="alert"><app-icon name="alert" [size]="16" /> {{ error() }}</p> }
                <button class="btn btn-primary btn-block btn-lg" type="submit" [class.loading]="busy()" [disabled]="busy()">Enviar enlace</button>
              </form>
            }
            <p class="small center mb-0 alt"><a routerLink="/entrar">Volver a entrar</a></p>
          } @else if (mode() === 'reset') {
            <h1>Elige una contraseña nueva</h1>
            @if (store.loading()) {
              <span class="sk sk-line"></span>
            } @else if (store.user()) {
              <form class="stack" #f="ngForm" (ngSubmit)="reset(f)">
                <div class="field">
                  <label for="npass">Contraseña nueva</label>
                  <div class="pw">
                    <input id="npass" class="input" [type]="showPass() ? 'text' : 'password'" name="password" ngModel required minlength="6" autocomplete="new-password" />
                    <button type="button" class="eye" (click)="showPass.set(!showPass())" [attr.aria-label]="showPass() ? 'Ocultar contraseña' : 'Mostrar contraseña'" [attr.aria-pressed]="showPass()">
                      <app-icon [name]="showPass() ? 'eyeOff' : 'eye'" [size]="18" />
                    </button>
                  </div>
                  <span class="hint">Mínimo 6 caracteres.</span>
                </div>
                <div class="field">
                  <label for="npass2">Repite la contraseña</label>
                  <input id="npass2" class="input" [type]="showPass() ? 'text' : 'password'" name="confirm" ngModel required autocomplete="new-password" />
                </div>
                @if (error()) { <p class="err-box" role="alert"><app-icon name="alert" [size]="16" /> {{ error() }}</p> }
                <button class="btn btn-cta btn-block btn-lg" type="submit" [class.loading]="busy()" [disabled]="busy()">Guardar contraseña</button>
              </form>
            } @else {
              <p class="err-box" role="alert"><app-icon name="alert" [size]="16" /> El enlace venció o ya se usó. Pide uno nuevo.</p>
              <a routerLink="/recuperar" class="btn btn-primary btn-block btn-lg">Pedir otro enlace</a>
            }
          } @else {
            <div class="progress-steps" aria-hidden="true"><span class="on"></span><span></span></div>
            <p class="eyebrow mb-0">Paso 1 de 2 · Registro rápido</p>
            <h1>Crea tu cuenta gratis</h1>
            <div class="seg" role="tablist" aria-label="Tipo de cuenta">
              <button type="button" role="tab" [attr.aria-selected]="role() === 'candidato'" [class.on]="role() === 'candidato'" (click)="role.set('candidato')"><app-icon name="user" [size]="18" /> Busco empleo</button>
              <button type="button" role="tab" [attr.aria-selected]="role() === 'empresa'" [class.on]="role() === 'empresa'" (click)="role.set('empresa')"><app-icon name="building" [size]="18" /> Soy empresa</button>
            </div>
            <form class="stack" #f="ngForm" (ngSubmit)="register(f, $event)">
              @if (role() === 'empresa') {
                <div class="field rise">
                  <label for="cname">Nombre de la empresa</label>
                  <input id="cname" class="input" name="companyName" ngModel required autocomplete="organization" />
                </div>
                <div class="field rise" style="--i:1">
                  <label for="rif">RIF / identificación fiscal</label>
                  <input id="rif" class="input" name="rif" ngModel required placeholder="J-12345678-9" />
                </div>
                <app-place-fields class="rise" style="--i:2" />
              }
              <div class="field">
                <label for="name">{{ role() === 'empresa' ? 'Nombre del reclutador' : 'Nombre y apellido' }}</label>
                <input id="name" class="input" name="name" ngModel required minlength="3" autocomplete="name" />
              </div>
              <div class="field">
                <label for="remail">Correo</label>
                <input id="remail" class="input" type="email" name="email" ngModel required email autocomplete="email" inputmode="email" placeholder="tu@correo.com" />
              </div>
              <div class="field">
                <label for="phone">Teléfono</label>
                <input id="phone" class="input" type="tel" name="phone" ngModel required pattern="([+\\(\\)\\.\\s\\-]*[0-9]){10,15}[\\(\\)\\.\\s\\-]*" placeholder="0412-123-4567" autocomplete="tel" />
                <span class="hint">Con código de área: 0412-123-4567 o +58 412 123 4567.</span>
              </div>
              <div class="field">
                <label for="rpass">Contraseña</label>
                <div class="pw">
                  <input id="rpass" class="input" [type]="showPass() ? 'text' : 'password'" name="password" ngModel required minlength="6" autocomplete="new-password" />
                  <button type="button" class="eye" (click)="showPass.set(!showPass())" [attr.aria-label]="showPass() ? 'Ocultar contraseña' : 'Mostrar contraseña'" [attr.aria-pressed]="showPass()">
                    <app-icon [name]="showPass() ? 'eyeOff' : 'eye'" [size]="18" />
                  </button>
                </div>
                <span class="hint">Mínimo 6 caracteres.</span>
              </div>
              <app-captcha (token)="captcha.set($event)" />
              @if (error()) { <p class="err-box" role="alert"><app-icon name="alert" [size]="16" /> {{ error() }}</p> }
              <button class="btn btn-cta btn-block btn-lg" type="submit" [class.loading]="busy()" [disabled]="busy()">Crear cuenta</button>
            </form>
            <p class="small center mb-0 alt">¿Ya tienes cuenta? <a routerLink="/entrar">Entrar</a></p>
          }
        </div>
      </div>
    </div>
  `,
  styles: `
    .shell { width: 100%; max-width: 480px; display: grid; border-radius: var(--radius-lg); overflow: hidden;
      background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-lg); }
    @media (min-width: 900px) { .shell { max-width: 960px; grid-template-columns: 1fr 1.1fr; } }
    .brand-panel { display: none; position: relative; overflow: hidden; padding: 40px; color: #e0f2fe;
      background: radial-gradient(90% 70% at 100% 100%, rgb(34 197 94 / .35), transparent 60%), radial-gradient(70% 60% at 0% 0%, rgb(14 165 233 / .45), transparent 60%), #0b2e4a; }
    @media (min-width: 900px) { .brand-panel { display: flex; flex-direction: column; gap: 20px; } }
    .logo { height: 40px; width: auto; align-self: flex-start; }
    .brand-panel h2 { color: #fff; font-size: 2rem; margin: 12px 0 0; }
    .brand-panel ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
    .brand-panel li { display: flex; gap: 10px; align-items: center; font-weight: 600; }
    .brand-panel li app-icon { color: #4ade80; }
    .mock { margin-top: auto; padding: 16px; border-radius: 18px; background: rgb(255 255 255 / .08); border: 1px solid rgb(255 255 255 / .14); animation: bob 6s ease-in-out infinite; }
    .mock p { margin: 10px 0 0; font-size: .8125rem; font-weight: 700; color: #bbf7d0; }
    .mock-row { display: flex; gap: 10px; align-items: center; }
    .m-av { width: 32px; height: 32px; border-radius: 10px; background: linear-gradient(135deg, #0ea5e9, #15803d); }
    .m-l { flex: 1; height: 10px; border-radius: 6px; background: rgb(255 255 255 / .2); }
    .mock-st { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin-top: 14px; }
    .mock-st span { height: 6px; border-radius: 6px; background: rgb(255 255 255 / .18); }
    .mock-st .on { background: #4ade80; }
    .box { padding: 28px 22px; display: flex; flex-direction: column; gap: 14px; }
    @media (min-width: 768px) { .box { padding: 40px; } }
    h1 { font-size: clamp(1.625rem, 4vw, 2rem); margin: 0; }
    .seg { margin-bottom: 4px; }
    .seg button { padding: 0 8px; }
    .pw { position: relative; }
    .pw .input { padding-right: 52px; }
    .eye { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); width: 44px; height: 40px; display: grid; place-items: center;
      border: 0; border-radius: 10px; background: none; color: var(--subtle); cursor: pointer; transition: color .2s, background-color .2s; }
    .eye:hover { color: var(--link); background: var(--tint); }
    .err-box { display: flex; gap: 8px; align-items: flex-start; margin: 0; padding: 10px 12px; border-radius: 12px; font-size: .875rem; font-weight: 600;
      background: var(--danger-tint); color: var(--danger-ink); border: 1px solid var(--danger-border); animation: shake .4s ease both; }
    .err-box app-icon { margin-top: 2px; }
    @keyframes shake { 20%, 60% { translate: -4px 0; } 40%, 80% { translate: 4px 0; } }
    .alt { padding-top: 14px; border-top: 1px solid var(--border); }
    .forgot { align-self: flex-end; margin-top: -4px; }

  `,
})
export class Auth {
  store = inject(Store);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  mode = computed(() => this.route.snapshot.data['mode'] as 'login' | 'register' | 'forgot' | 'reset');
  role = signal<Role>(this.route.snapshot.queryParamMap.get('rol') === 'empresa' ? 'empresa' : 'candidato');
  error = signal('');
  busy = signal(false);
  showPass = signal(false);
  sent = signal(false);
  captcha = signal('');
  private captchaBox = viewChild(Captcha);

  /** Con verificación activa, no se manda nada hasta que el visitante la pase. */
  private needsCaptcha() {
    if (!Captcha.enabled || this.captcha()) return false;
    this.error.set('Marca la casilla de verificación.');
    return true;
  }

  /** Token de la verificación de humano, o nada si está apagada. */
  private get token() {
    return this.captcha() || undefined;
  }

  private goHome(ok?: string) {
    if (ok) this.store.notify(ok);
    this.router.navigateByUrl(this.store.homeUrl());
  }

  /** Corre la acción con el botón bloqueado; si no hay error, sigue con done (por defecto, ir al panel). */
  private async submit(action: () => Promise<string | null>, done = () => this.goHome()) {
    this.busy.set(true);
    this.error.set('');
    // Pase lo que pase, el botón se libera: si no, el formulario queda pegado.
    const err = await action().catch(() => 'Algo salió mal. Intenta de nuevo.');
    this.busy.set(false);
    this.captchaBox()?.reset();
    if (err) return this.error.set(err);
    done();
  }

  login(f: NgForm) {
    if (f.invalid) return this.error.set('Completa correo y contraseña.');
    if (this.needsCaptcha()) return;
    this.submit(() => this.store.login(f.value.email, f.value.password, this.token));
  }

  register(f: NgForm, e: Event) {
    if (f.invalid) {
      f.control.markAllAsTouched();
      return this.error.set(invalidFields(e));
    }
    if (this.needsCaptcha()) return;
    const v = f.value;
    this.submit(
      () =>
        this.store.register({
          name: v.name, email: v.email, phone: v.phone.trim(), password: v.password, role: this.role(),
          company: this.role() === 'empresa' ? { name: v.companyName, rif: v.rif, country: v.country, region: v.region, city: v.city.trim() } : undefined,
        }, this.token),
      () => this.goHome('¡Cuenta creada!'),
    );
  }

  forgot(f: NgForm) {
    if (f.invalid) return this.error.set('Escribe un correo válido.');
    if (this.needsCaptcha()) return;
    this.submit(() => this.store.sendPasswordReset(f.value.email, this.token), () => this.sent.set(true));
  }

  reset(f: NgForm) {
    if (f.invalid) return this.error.set('La contraseña debe tener al menos 6 caracteres.');
    if (f.value.password !== f.value.confirm) return this.error.set('Las contraseñas no coinciden.');
    this.submit(() => this.store.updatePassword(f.value.password), () => this.goHome('Contraseña actualizada.'));
  }
}
