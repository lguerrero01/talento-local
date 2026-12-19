import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CANDIDATE_PLANS, COMPANY_PLANS, PAY_METHOD_NAMES, PlanKey, quoteUsd } from '../core/config';
import { PayMethod } from '../core/models';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { EmptyState, bsFmt, waLink } from '../shared/ui';

/** Textos de cada medio de pago. Zinli y Binance cobran en dólares (USDT en Binance). */
const META: Record<PayMethod, { sub: string; ref: string; pattern: string; refPh: string; from: string; fromType: string; fromPh: string }> = {
  pagomovil: {
    sub: 'Bolívares a tasa BCV', ref: 'Últimos 6 dígitos de la referencia', pattern: '[0-9]{4,6}', refPh: '458812',
    from: 'Teléfono emisor', fromType: 'tel', fromPh: '0412-123-4567',
  },
  zinli: {
    sub: 'Dólares', ref: 'Número de la operación', pattern: '[A-Za-z0-9-]{4,40}', refPh: '8F3K2Q9A',
    from: 'Correo de tu Zinli', fromType: 'email', fromPh: 'tu@correo.com',
  },
  binance: {
    sub: 'USDT', ref: 'ID de la orden', pattern: '[A-Za-z0-9-]{4,40}', refPh: '284716593021847',
    from: 'Tu usuario o Pay ID de Binance', fromType: 'text', fromPh: 'Usuario o Pay ID',
  },
  paypal: {
    sub: 'Dólares', ref: 'ID de la transacción', pattern: '[A-Za-z0-9-]{4,40}', refPh: '7XK12345AB678901C',
    from: 'Correo de tu PayPal', fromType: 'email', fromPh: 'tu@correo.com',
  },
};

@Component({
  selector: 'app-payment',
  imports: [FormsModule, RouterLink, Icon, EmptyState],
  template: `
    <div class="container wrap">
      @let st = store.settings();
      @if (info(); as p) {
        <a routerLink="/planes" class="back"><app-icon name="chevronLeft" [size]="18" /> Planes</a>
        <div class="layout">
          <div class="card main rise">
            <div>
              <p class="eyebrow mb-0">Pago seguro</p>
              <h1>Paga con {{ names[method()] }}</h1>
            </div>
            @if (store.payMethods().length > 1) {
              <fieldset>
                <legend class="label">Medio de pago</legend>
                <div class="periods methods">
                  @for (k of store.payMethods(); track k) {
                    <label class="opt"><input type="radio" name="method" [value]="k" [ngModel]="method()" (ngModelChange)="method.set($event)" />
                      <span><b>{{ names[k] }}</b><span class="xs muted block">{{ META[k].sub }}</span></span></label>
                  }
                </div>
              </fieldset>
            }
            <fieldset>
              <legend class="label">Periodo</legend>
              <div class="periods">
                <label class="opt"><input type="radio" name="period" [value]="1" [ngModel]="months()" (ngModelChange)="months.set($event)" />
                  <span><b>Mensual</b><span class="xs muted block">\${{ p.price }} / mes</span></span></label>
                <label class="opt"><input type="radio" name="period" [value]="3" [ngModel]="months()" (ngModelChange)="months.set($event)" />
                  <span><b>Trimestral</b> <span class="chip chip-green save">-33%</span><span class="xs muted block">3 meses por \${{ quote(p.price, 3) }}</span></span></label>
              </div>
            </fieldset>

            <section class="step">
              <h2 class="step-t"><span class="n">1</span> Transfiere a estos datos</h2>
              <div class="bank">
                <dl class="data">
                  @switch (method()) {
                    @case ('zinli') {
                      <dt>Correo Zinli</dt><dd class="cp">{{ st.zinli.correo }} <button type="button" class="copy" (click)="copy(st.zinli.correo, 'Correo')" aria-label="Copiar correo"><app-icon name="copy" [size]="16" /></button></dd>
                      <dt>Titular</dt><dd>{{ st.zinli.titular }}</dd>
                    }
                    @case ('paypal') {
                      @if (st.paypal.correo) {
                        <dt>Correo PayPal</dt><dd class="cp">{{ st.paypal.correo }} <button type="button" class="copy" (click)="copy(st.paypal.correo, 'Correo')" aria-label="Copiar correo"><app-icon name="copy" [size]="16" /></button></dd>
                      }
                      @if (st.paypal.usuario) {
                        <dt>Enlace</dt><dd><a [href]="paypalLink()" target="_blank" rel="noopener">paypal.me/{{ st.paypal.usuario }}</a></dd>
                      }
                    }
                    @case ('binance') {
                      <dt>Pay ID</dt><dd class="cp">{{ st.binance.payId }} <button type="button" class="copy" (click)="copy(st.binance.payId, 'Pay ID')" aria-label="Copiar Pay ID"><app-icon name="copy" [size]="16" /></button></dd>
                      <dt>Usuario</dt><dd>{{ st.binance.usuario }}</dd>
                    }
                    @default {
                      <dt>Banco</dt><dd>{{ st.pagoMovil.banco }}</dd>
                      <dt>RIF</dt><dd class="cp">{{ st.pagoMovil.rif }} <button type="button" class="copy" (click)="copy(st.pagoMovil.rif, 'RIF')" aria-label="Copiar RIF"><app-icon name="copy" [size]="16" /></button></dd>
                      <dt>Teléfono</dt><dd class="cp">{{ st.pagoMovil.telefono }} <button type="button" class="copy" (click)="copy(digits(st.pagoMovil.telefono), 'Teléfono')" aria-label="Copiar teléfono"><app-icon name="copy" [size]="16" /></button></dd>
                      <dt>Titular</dt><dd>{{ st.pagoMovil.titular }}</dd>
                    }
                  }
                </dl>
                <div class="amount-box">
                  <span class="xs">Monto exacto{{ inBs() ? '' : ' en ' + (method() === 'binance' ? 'USDT' : 'dólares') }}</span>
                  <b class="amount">{{ total() }}</b>
                  <button type="button" class="btn btn-outline btn-sm" (click)="copy(plainAmount(), 'Monto')"><app-icon name="copy" [size]="16" /> Copiar monto</button>
                </div>
                @if (method() === 'paypal' && st.paypal.usuario) {
                  <a class="btn btn-primary btn-block" [href]="paypalLink()" target="_blank" rel="noopener"><app-icon name="card" [size]="18" /> Pagar \${{ usd().toFixed(2) }} en PayPal</a>
                  <p class="xs muted mb-0">Abre PayPal con el monto listo. Al terminar, copia el ID de la transacción.</p>
                }
                @if (inBs()) { <p class="xs muted mb-0">Tasa BCV del día: {{ st.tasaBcv }} Bs/USD · equivale a \${{ usd().toFixed(2) }}</p> }
              </div>
            </section>

            <form class="step" #f="ngForm" (ngSubmit)="submit(f)">
              <h2 class="step-t"><span class="n">2</span> Reporta tu pago</h2>
              <div class="grid-2">
                @let mm = m();
                <div class="field">
                  <label for="ref">{{ mm.ref }}</label>
                  <input id="ref" class="input" [class.ref]="inBs()" name="reference" ngModel required [pattern]="mm.pattern" [attr.inputmode]="inBs() ? 'numeric' : 'text'" [maxlength]="inBs() ? 6 : 40" [placeholder]="mm.refPh" autocomplete="off" />
                </div>
                <div class="field">
                  <label for="tel">{{ mm.from }}</label>
                  <input id="tel" class="input" [type]="mm.fromType" name="phone" [ngModel]="inBs() ? store.user()?.phone : ''" required [placeholder]="mm.fromPh" [attr.autocomplete]="mm.fromType" />
                </div>
              </div>
              @if (error()) { <p class="error mb-0" role="alert">{{ error() }}</p> }
              <button class="btn btn-cta btn-block btn-lg" type="submit" [class.loading]="busy()" [disabled]="busy()"><app-icon name="checkCircle" [size]="18" /> Ya pagué, activar mi plan</button>
              <p class="xs muted center mb-0">Verificamos la referencia y activamos tu plan, normalmente en minutos.</p>
            </form>

            <div class="wa-alt">
              <span class="or">o</span>
              <a class="btn btn-outline btn-block btn-lg wa" [href]="waPay()" target="_blank" rel="noopener"><app-icon name="send" [size]="18" /> Reportar el pago por WhatsApp</a>
              <p class="xs muted center mb-0">Abre un chat con el pedido listo: solo adjunta la captura del pago.</p>
            </div>
          </div>

          <aside class="card summary rise" style="--i:1">
            <p class="eyebrow mb-0">Resumen</p>
            <h3>{{ p.name }}</h3>
            <div class="line"><span class="muted">Periodo</span><b>{{ period() }}</b></div>
            @if (inBs()) { <div class="line"><span class="muted">Total USD</span><b>\${{ usd().toFixed(2) }}</b></div> }
            <hr class="divider" />
            <div class="line total"><span>Total {{ inBs() ? 'Bs.' : method() === 'binance' ? 'USDT' : 'USD' }}</span><b>{{ total() }}</b></div>
            <p class="xs muted mb-0 note"><app-icon name="shield" [size]="14" /> Tu plan se activa en la web y en la app con el mismo usuario.</p>
          </aside>
        </div>
      } @else {
        <app-empty icon="card" title="Plan no válido" text="Elige un plan de pago de tu tipo de cuenta.">
          <a routerLink="/planes" class="btn btn-primary">Ver planes</a>
        </app-empty>
      }
    </div>
  `,
  styles: `
    .wrap { padding-block: 8px 0; }
    .layout { display: grid; gap: 20px; align-items: start; max-width: 980px; margin-inline: auto; }
    .back { margin-left: max(0px, calc((100% - 980px) / 2)); }
    @media (min-width: 900px) { .layout { grid-template-columns: 1fr 320px; } .summary { position: sticky; top: 88px; } }
    .main { display: flex; flex-direction: column; gap: 24px; padding: 24px; box-shadow: var(--shadow-md); }
    @media (min-width: 768px) { .main { padding: 32px; } }
    h1 { font-size: clamp(1.625rem, 4vw, 2rem); margin: 4px 0 0; }
    .periods { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .methods { grid-template-columns: 1fr 1fr; }
    .opt { align-items: flex-start; padding: 14px; min-height: 0; line-height: 1.35; }
    .opt input { margin-top: 2px; }
    .save { padding: 1px 8px; margin-left: 2px; }
    .step { display: flex; flex-direction: column; gap: 14px; }
    .step-t { display: flex; align-items: center; gap: 10px; font-size: 1.0625rem; margin: 0; }
    .n { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-size: .875rem; background: var(--primary); color: #fff; flex-shrink: 0; }
    .bank { display: flex; flex-direction: column; gap: 14px; background: var(--surface-2); border: 1px dashed var(--border-strong); border-radius: 16px; padding: 18px; }
    .cp { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
    .copy { width: 36px; height: 36px; display: inline-grid; place-items: center; border: 0; border-radius: 10px; background: none; color: var(--link); cursor: pointer; transition: background-color .2s, transform .15s; margin: -8px 0; }
    .copy:hover { background: var(--tint); }
    .copy:active { transform: scale(.9); }
    @media (pointer: coarse) { .copy { width: 44px; height: 44px; } }
    .amount-box { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; padding: 14px 16px; border-radius: 14px; background: var(--cta-tint); border: 1px solid var(--cta-border); color: var(--cta-tint-ink); }
    .amount-box .xs { width: 100%; font-weight: 700; }
    .amount { font-size: 1.5rem; letter-spacing: -0.02em; flex: 1; font-variant-numeric: tabular-nums; }
    .ref { letter-spacing: .2em; font-weight: 700; font-variant-numeric: tabular-nums; }
    .summary { display: flex; flex-direction: column; gap: 10px; padding: 24px; }
    .summary h3 { margin: 0 0 6px; font-size: 1.25rem; }
    .line { display: flex; justify-content: space-between; gap: 12px; }
    .total { font-size: 1.125rem; color: var(--heading); font-weight: 700; }
    .total b { font-size: 1.25rem; }
    .note { display: flex; gap: 6px; align-items: flex-start; margin-top: 4px; }
    .note app-icon { margin-top: 2px; color: var(--cta-ink); }
    .wa-alt { display: flex; flex-direction: column; gap: 10px; }
    .or { display: flex; align-items: center; gap: 12px; color: var(--subtle); font-size: .875rem; font-weight: 700; text-transform: uppercase; }
    .or::before, .or::after { content: ''; flex: 1; height: 1px; background: var(--border); }
    .wa { border-color: #25d366; color: #128c7e; }
    .wa:hover { background: rgb(37 211 102 / .1); }
    @media (prefers-color-scheme: dark) { .wa { color: #4ade80; } }
  `,
})
export class Payment {
  store = inject(Store);
  private router = inject(Router);
  plan = input.required<string>();
  months = signal(1);
  readonly META = META;
  readonly names = PAY_METHOD_NAMES;
  method = signal<PayMethod>('pagomovil');
  m = computed(() => META[this.method()]);
  inBs = computed(() => this.method() === 'pagomovil');
  error = signal('');
  busy = signal(false);

  bsFmt = bsFmt;
  quote = (price: number, months: number) => quoteUsd(price, months).toFixed(2);

  /** Solo planes pagos del rol del usuario. */
  info = computed(() => {
    const p = this.store.planInfo(this.plan());
    const ofRole = this.store.user()?.role === 'empresa' ? this.plan() in COMPANY_PLANS : this.plan() in CANDIDATE_PLANS;
    return p?.price && ofRole ? p : null;
  });
  usd = computed(() => quoteUsd(this.info()?.price ?? 0, Number(this.months())));
  bs = computed(() => this.store.bs(this.usd()));
  /** paypal.me acepta el monto al final: paypal.me/usuario/2.99USD */
  paypalLink = computed(() => `https://paypal.me/${encodeURIComponent(this.store.settings().paypal.usuario)}/${this.usd().toFixed(2)}USD`);
  total = computed(() => (this.inBs() ? bsFmt(this.bs()) : `$${this.usd().toFixed(2)}`));
  /** Monto para pegar en la app: Bs con coma decimal, dólares con punto; sin separador de miles. */
  plainAmount = computed(() => (this.inBs() ? this.bs().toFixed(2).replace('.', ',') : this.usd().toFixed(2)));
  digits = (s: string) => s.replace(/\D/g, '');

  period = computed(() => (this.months() === 3 ? '3 meses' : '1 mes'));

  /** Pedido armado para el WhatsApp del admin: plan, periodo, monto y cuenta. */
  waPay = computed(() => {
    const lines = [
      `Hola, quiero activar el plan ${this.info()?.name} (${this.period()}) en Talento Local.`,
      this.inBs() ? `Pagué ${bsFmt(this.bs())} por Pago Móvil ($${this.usd().toFixed(2)}).` : `Pagué ${this.total()} por ${PAY_METHOD_NAMES[this.method()]}.`,
      `Mi cuenta: ${this.store.user()?.email ?? ''}`,
      'Te envío la captura del pago.',
    ];
    return waLink(lines.join('\n'), this.store.settings().whatsapp);
  });

  async copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.store.notify(`${what} copiado.`);
    } catch {
      this.store.notify('No se pudo copiar. Cópialo a mano.', 'error');
    }
  }

  async submit(f: NgForm) {
    if (f.invalid) {
      const m = this.m();
      return this.error.set(this.inBs() ? 'Ingresa entre 4 y 6 dígitos de la referencia y el teléfono emisor.' : `Revisa el ${m.ref.toLowerCase()} y el campo "${m.from}".`);
    }
    this.busy.set(true);
    const err = await this.store.requestPayment({
      method: this.method(), plan: this.plan() as PlanKey, months: Number(this.months()), amountUsd: this.usd(), reference: f.value.reference, phone: f.value.phone,
    });
    this.busy.set(false);
    if (err) return this.error.set(err);
    this.store.notify('Pago reportado. Te avisaremos al activarlo.');
    this.router.navigateByUrl(this.store.homeUrl());
  }
}
