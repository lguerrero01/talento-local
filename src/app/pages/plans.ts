import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PAY_METHOD_NAMES, PlanKey } from '../core/config';
import { PlanTable, Store } from '../core/store';
import { Icon } from '../shared/icon';
import { bsFmt } from '../shared/ui';

interface PlanCard {
  id: PlanKey;
  name: string;
  price: number;
  tagline: string;
  features: string[];
  highlight?: boolean;
}

const candidateCards = ({ candidate: { free, pro } }: PlanTable): PlanCard[] => [
  { id: 'free', ...free, tagline: 'Para probar la plataforma', features: [`Hasta ${free.applications} postulaciones al mes`, `${free.scans} escaneo ATS (puntaje y desglose básico)`, 'Alertas de tu ciudad con 24 h de retraso', 'Seguimiento de estado de postulaciones'] },
  { id: 'pro', ...pro, tagline: 'Menos que un pasaje semanal', highlight: true, features: ['Postulaciones ilimitadas en cualquier ciudad', 'Escaneos ATS ilimitados con reporte completo', 'Insignia "Destacado": apareces primero ante la empresa', 'Alertas instantáneas al publicarse la vacante', 'Confirmación de lectura: día y hora en que vieron tu CV', 'Feedback del reclutador'] },
];

const companyCards = ({ company: { emprendedor: emp, pyme, corporativo: corp } }: PlanTable): PlanCard[] => [
  { id: 'emprendedor', ...emp, tagline: 'Comercios pequeños', features: [`${emp.vacancies} vacante activa (${emp.days} días)`, `Hasta ${emp.visible} postulantes por vacante`, 'Puntaje ATS de cada candidato', 'Chat con candidatos'] },
  { id: 'pyme', ...pyme, tagline: 'Rotación frecuente de personal', highlight: true, features: [`Hasta ${pyme.vacancies} vacantes activas (${pyme.days} días)`, 'Postulantes ilimitados', 'Chat directo ilimitado', 'Orden por ATS, experiencia o fecha'] },
  { id: 'corporativo', ...corp, tagline: 'Cadenas y consultoras de RR. HH.', features: ['Vacantes ilimitadas y destacadas', 'Búsqueda activa de candidatos e invitaciones', 'Hasta 3 reclutadores por cuenta', 'Sello de Empresa Verificada'] },
];

@Component({
  selector: 'app-plans',
  imports: [RouterLink, Icon],
  template: `
    <div class="container">
      <div class="page-head center">
        <p class="eyebrow">Precios</p>
        <h1>Planes simples, en dólares o bolívares</h1>
        <p class="mx">Paga con Pago Móvil a tasa BCV del día{{ usdMethods() ? ', ' + usdMethods() : '' }}. Trimestral: 3 meses por el precio de 2.</p>
        <div class="seg" role="tablist" aria-label="Planes para">
          <button role="tab" [class.on]="audience() === 'candidatos'" [attr.aria-selected]="audience() === 'candidatos'" (click)="audience.set('candidatos')"><app-icon name="user" [size]="18" /> Candidatos</button>
          <button role="tab" [class.on]="audience() === 'empresas'" [attr.aria-selected]="audience() === 'empresas'" (click)="audience.set('empresas')"><app-icon name="building" [size]="18" /> Empresas</button>
        </div>
      </div>

      <div class="plans" [class.three]="audience() === 'empresas'">
        @for (p of cards(); track p.id; let i = $index) {
          <div class="plan rise" [class.hl]="p.highlight" [class.current]="current() === p.id" [style.--i]="i">
            @if (p.highlight) { <span class="tag"><app-icon name="sparkles" [size]="13" /> Más elegido</span> }
            <div class="plan-head">
              <h3>{{ p.name }}</h3>
              <p class="small muted mb-0">{{ p.tagline }}</p>
            </div>
            <div class="price">
              @if (p.price) { <b>\${{ p.price }}</b><span class="muted">/mes</span> } @else { <b>Gratis</b> }
            </div>
            <p class="xs muted bs">@if (p.price) { ≈ {{ bsFmt(store.bs(p.price)) }} a tasa BCV } @else { Sin tarjeta, para siempre }</p>
            <ul>
              @for (f of p.features; track f) { <li><span class="tick"><app-icon name="check" [size]="13" /></span> {{ f }}</li> }
            </ul>
            @if (current() === p.id) {
              <span class="btn btn-outline btn-block" aria-disabled="true"><app-icon name="checkCircle" [size]="18" /> Tu plan actual</span>
            } @else if (p.price && canBuy()) {
              <a [routerLink]="store.user() ? ['/pago', p.id] : ['/registro']" class="btn btn-block btn-lg" [class.btn-pro]="p.highlight" [class.btn-primary]="!p.highlight">Elegir {{ p.name }} <app-icon name="arrowRight" [size]="18" /></a>
            } @else if (!store.user()) {
              <a routerLink="/registro" [queryParams]="audience() === 'empresas' ? { rol: 'empresa' } : {}" class="btn btn-outline btn-block btn-lg">Empezar gratis</a>
            }
          </div>
        }
      </div>

      @if (audience() === 'empresas') {
        <div class="card extra reveal">
          <span class="x-ic warn"><app-icon name="star" /></span>
          <div><b>Pago por uso · Vacante Única Destacada — $6.99</b><p class="small muted mb-0">30 días fijada arriba en las búsquedas de tu ciudad, sin suscripción.</p></div>
        </div>
      } @else {
        <div class="card extra reveal">
          <span class="x-ic"><app-icon name="file" /></span>
          <div><b>Optimización de CV con Curriculum Digitales Ve — $8 a $15 (pago único)</b><p class="small muted mb-0">Redacción profesional y diseño para superar 80/90 en el escáner ATS. Entrega en PDF.</p></div>
        </div>
      }

      <h2 class="pay-t">Formas de pago</h2>
      <div class="pay grid-2">
        <div class="card row-start reveal">
          <span class="x-ic green"><app-icon name="phone" /></span>
          <div><b>Pago Móvil (web)</b><p class="small muted mb-0">Transfiere en bolívares, ingresa la referencia y activamos tu plan. Sin tarjeta internacional.</p></div>
        </div>
        @if (usdMethods(); as names) {
          <div class="card row-start reveal">
            <span class="x-ic green"><app-icon name="card" /></span>
            <div><b>{{ names }}</b><p class="small muted mb-0">Paga en dólares, ingresa el número de la operación y activamos tu plan.</p></div>
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    .mx { margin-inline: auto; }
    .seg { display: inline-grid; margin-top: 12px; min-width: min(100%, 340px); }
    .plans { display: grid; gap: 20px; margin-top: 28px; max-width: 840px; margin-inline: auto; align-items: stretch; }
    @media (min-width: 768px) { .plans { grid-template-columns: repeat(2, 1fr); } }
    .plans.three { max-width: none; }
    @media (min-width: 1024px) { .plans.three { grid-template-columns: repeat(3, 1fr); } }
    .plan { position: relative; display: flex; flex-direction: column; padding: 28px 24px 24px; border-radius: var(--radius-lg);
      background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-sm); transition: transform .35s var(--ease-out), box-shadow .35s var(--ease-out); }
    @media (hover: hover) { .plan:hover { transform: translateY(-4px); box-shadow: var(--shadow-lg); } }
    .plan.hl { border: 2px solid transparent;
      background: linear-gradient(var(--surface), var(--surface)) padding-box, linear-gradient(135deg, #a78bfa, #7c3aed 40%, #0ea5e9) border-box;
      box-shadow: 0 24px 48px -20px rgb(124 58 237 / .45); }
    .plan.current { outline: 2px solid var(--cta-border); outline-offset: 3px; }
    .tag { position: absolute; top: -14px; left: 24px; display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 999px;
      font-size: .8125rem; font-weight: 800; color: #fff; background: linear-gradient(135deg, #8b5cf6, #6d28d9); box-shadow: 0 6px 16px -6px rgb(124 58 237 / .7); }
    .plan-head h3 { font-size: 1.25rem; margin-bottom: 2px; }
    .price { display: flex; align-items: baseline; gap: 4px; margin-top: 18px; }
    .price b { font-size: clamp(2.5rem, 6vw, 3rem); color: var(--heading); letter-spacing: -0.04em; line-height: 1; }
    .bs { margin: 6px 0 0; min-height: 1.4em; }
    ul { list-style: none; padding: 18px 0 0; margin: 18px 0 24px; display: grid; gap: 12px; flex: 1; align-content: start; border-top: 1px dashed var(--border); }
    li { display: flex; gap: 10px; font-size: .9375rem; align-items: flex-start; }
    .hl .tick { background: var(--pro-tint); color: var(--pro-ink); }
    .extra, .row-start { display: flex; gap: 14px; align-items: flex-start; }
    .extra { margin-top: 24px; background: var(--tint); border-color: var(--tint-border); }
    .x-ic { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; flex-shrink: 0; background: var(--surface); color: var(--link); box-shadow: var(--shadow-xs); border: 1px solid var(--border); }
    .x-ic.warn { color: var(--warn-ink); } .x-ic.green { background: var(--cta-tint); color: var(--cta-ink); border-color: var(--cta-border); } .x-ic.gray { color: var(--muted); }
    .pay-t { font-size: 1.25rem; margin: 40px 0 14px; }
    .row-start b .chip { margin-left: 6px; vertical-align: 1px; }
  `,
})
export class Plans {
  store = inject(Store);
  /** Medios en dólares que el admin dejó configurados ("Zinli, Binance Pay o PayPal"). */
  usdMethods = computed(() => {
    const names = this.store.payMethods().filter((k) => k !== 'pagomovil').map((k) => PAY_METHOD_NAMES[k]);
    return new Intl.ListFormat('es', { type: 'disjunction' }).format(names);
  });
  audience = signal<'candidatos' | 'empresas'>(
    inject(ActivatedRoute).snapshot.queryParamMap.get('para') === 'empresas' || this.store.user()?.role === 'empresa' ? 'empresas' : 'candidatos',
  );
  cards = computed(() => (this.audience() === 'empresas' ? companyCards : candidateCards)(this.store.plans()));
  current = computed(() => this.store.user()?.plan);
  bsFmt = bsFmt;
  /** Solo se compran planes del propio rol (o cualquiera si aún no hay cuenta). */
  canBuy = computed(() => {
    const role = this.store.user()?.role;
    return !role || role === (this.audience() === 'empresas' ? 'empresa' : 'candidato');
  });
}
