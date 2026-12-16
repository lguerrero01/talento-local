import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CANDIDATE_PLANS, COMPANY_PLANS, CONFIG, PlanKey, planInfo, quoteUsd } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { bsFmt } from '../shared/ui';

@Component({
  selector: 'app-payment',
  imports: [FormsModule, RouterLink, Icon],
  template: `
    <div class="container wrap">
      @if (info(); as p) {
        <div class="layout">
          <div class="card stack">
            <a routerLink="/planes" class="row back"><app-icon name="chevronLeft" [size]="18" /> Planes</a>
            <h1>Paga con Pago Móvil</h1>
            <fieldset>
              <legend class="label">Periodo</legend>
              <div class="periods">
                <label class="opt"><input type="radio" name="period" [value]="1" [ngModel]="months()" (ngModelChange)="months.set($event)" />
                  <span><b>Mensual</b><span class="xs muted block">\${{ p.price }}</span></span></label>
                <label class="opt"><input type="radio" name="period" [value]="3" [ngModel]="months()" (ngModelChange)="months.set($event)" />
                  <span><b>Trimestral</b> <span class="chip chip-green">-33%</span><span class="xs muted block">3 meses por \${{ quote(p.price, 3) }}</span></span></label>
              </div>
            </fieldset>

            <div class="bank">
              <p class="label">1. Transfiere a estos datos</p>
              <dl class="data">
                <dt>Banco</dt><dd>{{ cfg.banco }}</dd>
                <dt>RIF</dt><dd>{{ cfg.rif }}</dd>
                <dt>Teléfono</dt><dd>{{ cfg.telefono }}</dd>
                <dt>Titular</dt><dd>{{ cfg.titular }}</dd>
                <dt>Monto exacto</dt><dd class="amount">{{ bsFmt(bs()) }}</dd>
              </dl>
              <p class="xs muted mb-0">Tasa BCV del día: {{ tasa }} Bs/USD · equivale a \${{ usd().toFixed(2) }}</p>
            </div>

            <form class="stack" #f="ngForm" (ngSubmit)="submit(f)">
              <p class="label mb-0">2. Reporta tu pago</p>
              <div class="grid-2">
                <div class="field">
                  <label for="ref">Últimos 6 dígitos de la referencia</label>
                  <input id="ref" class="input" name="reference" ngModel required pattern="[0-9]{4,6}" inputmode="numeric" maxlength="6" placeholder="458812" />
                </div>
                <div class="field">
                  <label for="tel">Teléfono emisor</label>
                  <input id="tel" class="input" type="tel" name="phone" [ngModel]="store.user()?.phone" required placeholder="0412-123-4567" />
                </div>
              </div>
              @if (error()) { <p class="error mb-0">{{ error() }}</p> }
              <button class="btn btn-cta btn-block" type="submit">Ya pagué, activar mi plan</button>
              <p class="xs muted center mb-0">Verificamos la referencia y activamos tu plan, normalmente en minutos.</p>
            </form>
          </div>

          <aside class="card summary">
            <p class="label">Resumen</p>
            <h3>{{ p.name }}</h3>
            <div class="row between"><span class="muted">Periodo</span><b>{{ months() === 3 ? '3 meses' : '1 mes' }}</b></div>
            <div class="row between"><span class="muted">Total USD</span><b>\${{ usd().toFixed(2) }}</b></div>
            <div class="row between total"><span>Total Bs.</span><b>{{ bsFmt(bs()) }}</b></div>
            <hr class="divider" />
            <p class="xs muted mb-0"><app-icon name="shield" [size]="14" /> Tu plan se activa en la web y en la app con el mismo usuario.</p>
          </aside>
        </div>
      } @else {
        <div class="card empty"><p>Plan no válido.</p><a routerLink="/planes" class="btn btn-primary">Ver planes</a></div>
      }
    </div>
  `,
  styles: `
    .wrap { padding-block: 32px; }
    .layout { display: grid; gap: 16px; align-items: start; max-width: 960px; margin-inline: auto; }
    @media (min-width: 900px) { .layout { grid-template-columns: 1fr 300px; } .summary { position: sticky; top: 84px; } }
    .back { gap: 4px; font-weight: 600; }
    h1 { font-size: 1.75rem; margin: 0; }
    .periods { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .opt { align-items: flex-start; padding: 12px; min-height: 0; }
    .bank { background: var(--bg); border: 1px dashed var(--border-strong); border-radius: var(--radius); padding: 16px; }
    dl.data { margin-bottom: 8px; }
    .amount { color: var(--cta-700); font-size: 1.25rem; }
    .summary { display: flex; flex-direction: column; gap: 8px; }
    .summary h3 { margin: 0 0 8px; }
    .total { font-size: 1.125rem; color: var(--heading); }
  `,
})
export class Payment {
  store = inject(Store);
  private router = inject(Router);
  plan = input.required<string>();
  cfg = CONFIG.pagoMovil;
  tasa = CONFIG.tasaBcv;
  months = signal(1);
  error = signal('');

  bsFmt = bsFmt;
  quote = (price: number, months: number) => quoteUsd(price, months).toFixed(2);

  /** Solo planes pagos del rol del usuario. */
  info = computed(() => {
    const p = planInfo(this.plan());
    const ofRole = this.store.user()?.role === 'empresa' ? this.plan() in COMPANY_PLANS : this.plan() in CANDIDATE_PLANS;
    return p?.price && ofRole ? p : null;
  });
  usd = computed(() => quoteUsd(this.info()?.price ?? 0, Number(this.months())));
  bs = computed(() => this.store.bs(this.usd()));

  async submit(f: NgForm) {
    if (f.invalid) return this.error.set('Ingresa entre 4 y 6 dígitos de la referencia y el teléfono emisor.');
    const err = await this.store.requestPayment({
      plan: this.plan() as PlanKey, months: Number(this.months()), amountUsd: this.usd(), reference: f.value.reference, phone: f.value.phone,
    });
    if (err) return this.error.set(err);
    this.store.notify('Pago reportado. Te avisaremos al activarlo.');
    this.router.navigateByUrl(this.store.homeUrl());
  }
}
