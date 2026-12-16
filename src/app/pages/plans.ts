import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CANDIDATE_PLANS, COMPANY_PLANS, PlanKey } from '../core/config';
import { Store } from '../core/store';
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

const { free, pro } = CANDIDATE_PLANS;
const { emprendedor: emp, pyme, corporativo: corp } = COMPANY_PLANS;

const CANDIDATE: PlanCard[] = [
  { id: 'free', ...free, tagline: 'Para probar la plataforma', features: [`Hasta ${free.applications} postulaciones al mes`, `${free.scans} escaneo ATS (puntaje y desglose básico)`, 'Alertas de tu ciudad con 24 h de retraso', 'Seguimiento de estado de postulaciones'] },
  { id: 'pro', ...pro, tagline: 'Menos que un pasaje semanal', highlight: true, features: ['Postulaciones ilimitadas en cualquier ciudad', 'Escaneos ATS ilimitados con reporte completo', 'Insignia "Destacado": apareces primero ante la empresa', 'Alertas instantáneas al publicarse la vacante', 'Confirmación de lectura: día y hora en que vieron tu CV', 'Feedback del reclutador'] },
];

const COMPANY: PlanCard[] = [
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
        <h1>Planes simples, en dólares o bolívares</h1>
        <p class="mx">Paga con Pago Móvil a tasa BCV del día. Trimestral: 3 meses por el precio de 2.</p>
        <div class="seg" role="tablist">
          <button role="tab" [class.on]="audience() === 'candidatos'" [attr.aria-selected]="audience() === 'candidatos'" (click)="audience.set('candidatos')">Candidatos</button>
          <button role="tab" [class.on]="audience() === 'empresas'" [attr.aria-selected]="audience() === 'empresas'" (click)="audience.set('empresas')">Empresas</button>
        </div>
      </div>

      <div class="plans" [class.three]="audience() === 'empresas'">
        @for (p of cards(); track p.id) {
          <div class="card plan" [class.hl]="p.highlight">
            @if (p.highlight) { <span class="chip chip-pro tag">Más elegido</span> }
            <h3>{{ p.name }}</h3>
            <p class="small muted">{{ p.tagline }}</p>
            <p class="price">
              @if (p.price) { <b>\${{ p.price }}</b><span class="muted">/mes</span> } @else { <b>Gratis</b> }
            </p>
            @if (p.price) { <p class="xs muted">≈ {{ bsFmt(store.bs(p.price)) }} a tasa BCV</p> }
            <ul>
              @for (f of p.features; track f) { <li><app-icon name="check" [size]="18" /> {{ f }}</li> }
            </ul>
            @if (current() === p.id) {
              <span class="btn btn-outline btn-block" aria-disabled="true">Tu plan actual</span>
            } @else if (p.price && canBuy()) {
              <a [routerLink]="store.user() ? ['/pago', p.id] : ['/registro']" class="btn btn-block" [class.btn-pro]="p.highlight" [class.btn-primary]="!p.highlight">Elegir {{ p.name }}</a>
            } @else if (!store.user()) {
              <a routerLink="/registro" [queryParams]="audience() === 'empresas' ? { rol: 'empresa' } : {}" class="btn btn-outline btn-block">Empezar gratis</a>
            }
          </div>
        }
      </div>

      @if (audience() === 'empresas') {
        <div class="card extra">
          <app-icon name="star" />
          <div><b>Pago por uso · Vacante Única Destacada — $6.99</b><p class="small muted mb-0">30 días fijada arriba en las búsquedas de tu ciudad, sin suscripción.</p></div>
        </div>
      } @else {
        <div class="card extra">
          <app-icon name="file" />
          <div><b>Optimización de CV con Curriculum Digitales Ve — $8 a $15 (pago único)</b><p class="small muted mb-0">Redacción profesional y diseño para superar 80/90 en el escáner ATS. Entrega en PDF.</p></div>
        </div>
      }

      <div class="pay grid-2">
        <div class="card row-start">
          <app-icon name="phone" />
          <div><b>Pago Móvil (web)</b><p class="small muted mb-0">Transfiere en bolívares, ingresa la referencia y activamos tu plan. Sin tarjeta internacional.</p></div>
        </div>
        <div class="card row-start">
          <app-icon name="card" />
          <div><b>Google Play (app Android, próximamente)</b><p class="small muted mb-0">Suscripción automática en dólares. Tu plan es el mismo en la web y en la app.</p></div>
        </div>
      </div>
    </div>
  `,
  styles: `
    .mx { margin-inline: auto; }
    .seg { display: inline-grid; margin-top: 8px; background: #fff; }
    .plans { display: grid; gap: 16px; margin-top: 24px; max-width: 820px; margin-inline: auto; }
    @media (min-width: 768px) { .plans { grid-template-columns: repeat(2, 1fr); } }
    .plans.three { max-width: none; }
    @media (min-width: 1024px) { .plans.three { grid-template-columns: repeat(3, 1fr); } }
    .plan { position: relative; display: flex; flex-direction: column; padding: 28px 24px; }
    .plan.hl { border: 2px solid var(--pro); }
    .tag { position: absolute; top: -13px; left: 24px; background: var(--pro); color: #fff; }
    .price { margin: 8px 0 0; }
    .price b { font-size: 2.5rem; color: var(--heading); }
    ul { list-style: none; padding: 0; margin: 16px 0 24px; display: grid; gap: 10px; flex: 1; align-content: start; }
    li { display: flex; gap: 8px; font-size: .9375rem; align-items: flex-start; }
    li app-icon { color: var(--cta); margin-top: 3px; }
    .extra, .row-start { display: flex; gap: 14px; align-items: flex-start; }
    .extra { margin-top: 16px; background: var(--primary-50); border-color: var(--border-strong); }
    .extra app-icon, .row-start app-icon { color: var(--primary); margin-top: 2px; }
    .pay { margin-top: 16px; }
  `,
})
export class Plans {
  store = inject(Store);
  audience = signal<'candidatos' | 'empresas'>(
    inject(ActivatedRoute).snapshot.queryParamMap.get('para') === 'empresas' || this.store.user()?.role === 'empresa' ? 'empresas' : 'candidatos',
  );
  cards = computed(() => (this.audience() === 'empresas' ? COMPANY : CANDIDATE));
  current = computed(() => this.store.user()?.plan);
  bsFmt = bsFmt;
  /** Solo se compran planes del propio rol (o cualquiera si aún no hay cuenta). */
  canBuy = computed(() => {
    const role = this.store.user()?.role;
    return !role || role === (this.audience() === 'empresas' ? 'empresa' : 'candidato');
  });
}
