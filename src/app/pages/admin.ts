import { Component, computed, inject } from '@angular/core';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { Avatar, EmptyState, bsFmt, dateTime } from '../shared/ui';

@Component({
  selector: 'app-admin',
  imports: [Icon, Avatar, EmptyState],
  template: `
    <div class="container">
      <div class="page-head">
        <p class="eyebrow">Panel interno</p>
        <h1>Administración</h1>
        <p>Aprueba Pagos Móviles, verifica empresas y modera vacantes.</p>
      </div>

      <div class="kpis">
        @for (k of kpis(); track k.label; let i = $index) {
          <div class="card kpi rise" [style.--i]="i">
            <span class="k-ic" [class]="k.tone"><app-icon [name]="k.icon" [size]="18" /></span>
            <span class="small muted">{{ k.label }}</span>
            @if (store.loading()) { <span class="sk num-sk"></span> } @else { <b>{{ k.value }}</b> }
          </div>
        }
      </div>

      <div class="sec-head">
        <h2 class="mb-0">Pagos por verificar</h2>
        @if (pending().length) { <span class="chip chip-warn">{{ pending().length }} pendiente{{ pending().length > 1 ? 's' : '' }}</span> }
      </div>
      <div class="list">
        @if (store.loading()) {
          @for (s of [0, 1]; track s) {
            <div class="card pay" aria-hidden="true"><div><span class="sk sk-title" style="width:40%"></span><span class="sk sk-line" style="width:60%;margin-top:10px"></span></div><span class="sk" style="height:40px;width:220px;border-radius:10px"></span></div>
          }
        } @else {
          @for (p of pending(); track p.id; let i = $index) {
            <div class="card pay rise" [style.--i]="i">
              <div class="p-who">
                <app-avatar class="round" [name]="p.user" />
                <div>
                  <b>{{ p.user }}</b>
                  <p class="small muted mb-0">{{ p.planName }} · {{ p.months }} mes{{ p.months > 1 ? 'es' : '' }} · {{ dateTime(p.createdAt) }}</p>
                </div>
              </div>
              <div class="data">
                <span><span class="xs muted block">Monto</span><b>{{ bsFmt(p.amountBs) }}</b></span>
                <span><span class="xs muted block">Referencia</span><b class="mono">{{ p.reference }}</b></span>
                <span><span class="xs muted block">Teléfono</span><b>{{ p.phone }}</b></span>
              </div>
              <div class="row acts">
                <button class="btn btn-cta btn-sm" (click)="store.resolvePayment(p.id, true)"><app-icon name="check" [size]="16" /> Aprobar</button>
                <button class="btn btn-danger btn-sm" (click)="store.resolvePayment(p.id, false)"><app-icon name="x" [size]="16" /> Rechazar</button>
              </div>
            </div>
          } @empty {
            <app-empty icon="checkCircle" title="No hay pagos pendientes" text="Todo al día. Los nuevos reportes de Pago Móvil aparecerán aquí." />
          }
        }
      </div>

      <h2 class="h">Historial</h2>
      <div class="card table-wrap">
        <table>
          <thead><tr><th scope="col">Usuario</th><th scope="col">Plan</th><th scope="col" class="num">Monto</th><th scope="col">Ref.</th><th scope="col">Estado</th></tr></thead>
          <tbody>
            @if (store.loading()) {
              @for (s of [0, 1, 2]; track s) {
                <tr aria-hidden="true">@for (c of [0, 1, 2, 3, 4]; track c) { <td><span class="sk sk-line"></span></td> }</tr>
              }
            } @else {
              @for (p of done(); track p.id) {
                <tr><td>{{ p.user }}</td><td>{{ p.planName }}</td><td class="num">{{ bsFmt(p.amountBs) }}</td><td class="mono">{{ p.reference }}</td>
                  <td><span class="chip" [class.chip-green]="p.status === 'aprobado'" [class.chip-danger]="p.status === 'rechazado'">{{ p.status }}</span></td></tr>
              } @empty {
                <tr><td colspan="5" class="muted center empty-row">Sin movimientos.</td></tr>
              }
            }
          </tbody>
        </table>
      </div>

      <h2 class="h">Empresas</h2>
      <div class="card table-wrap">
        <table>
          <thead><tr><th scope="col">Empresa</th><th scope="col">RIF</th><th scope="col">Ciudad</th><th scope="col">Plan</th><th scope="col">Sello</th></tr></thead>
          <tbody>
            @for (c of companies(); track c.id) {
              <tr>
                <td><b>{{ c.company?.name || c.name }}</b><span class="xs muted block">{{ c.email }}</span></td>
                <td class="mono">{{ c.company?.rif || '—' }}</td>
                <td>{{ c.company?.city || '—' }}</td>
                <td>{{ store.planInfo(c.plan)?.name ?? c.plan }}</td>
                <td>
                  @if (c.company?.verified) {
                    <button class="btn btn-outline btn-sm" (click)="store.setCompanyVerified(c.id, false)"><app-icon name="checkCircle" [size]="16" /> Verificada · quitar</button>
                  } @else {
                    <button class="btn btn-primary btn-sm" (click)="store.setCompanyVerified(c.id, true)"><app-icon name="shield" [size]="16" /> Verificar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted center empty-row">Aún no hay empresas registradas.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <h2 class="h">Vacantes</h2>
      <div class="card table-wrap">
        <table>
          <thead><tr><th scope="col">Vacante</th><th scope="col">Ciudad</th><th scope="col">Publicada</th><th scope="col">Estado</th><th scope="col">Moderar</th></tr></thead>
          <tbody>
            @for (v of vacancies(); track v.id) {
              <tr>
                <td><b>{{ v.title }}</b><span class="xs muted block">{{ v.companyName }}</span></td>
                <td>{{ v.city }}</td>
                <td>{{ dateTime(v.createdAt) }}</td>
                <td><span class="chip" [class.chip-green]="v.state === 'Activa'" [class.chip-danger]="v.state === 'Cerrada'">{{ v.state }}</span></td>
                <td>
                  @if (v.active) {
                    <button class="btn btn-danger btn-sm" (click)="store.setVacancyActive(v.id, false)"><app-icon name="x" [size]="16" /> Desactivar</button>
                  } @else {
                    <button class="btn btn-outline btn-sm" (click)="store.setVacancyActive(v.id, true)">Reactivar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted center empty-row">Sin vacantes.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: `
    .kpis { grid-template-columns: repeat(2, 1fr); margin: 12px 0 36px; }
    @media (min-width: 900px) { .kpis { grid-template-columns: repeat(4, 1fr); } }
    .num-sk { width: 64px; height: 30px; margin-top: 4px; }
    .sec-head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
    .sec-head h2, .h { font-size: 1.375rem; }
    .list { display: flex; flex-direction: column; gap: 10px; }
    .pay { display: grid; gap: 16px; align-items: center; border-left: 3px solid var(--warn-border); }
    @media (min-width: 1000px) { .pay { grid-template-columns: 1.2fr auto auto; gap: 24px; } }
    .p-who { display: flex; gap: 12px; align-items: center; min-width: 0; }
    .data { display: flex; gap: 12px 24px; flex-wrap: wrap; }
    .mono { font-variant-numeric: tabular-nums; letter-spacing: .04em; }
    .acts { gap: 8px; }
    .h { margin: 40px 0 14px; }
    .table-wrap { padding: 0; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: .9375rem; }
    th, td { text-align: left; padding: 14px 16px; border-bottom: 1px solid var(--border); white-space: nowrap; }
    th { font-size: .75rem; letter-spacing: .06em; text-transform: uppercase; color: var(--subtle); font-weight: 700; background: var(--surface-2); }
    tbody tr { transition: background-color .15s; }
    tbody tr:hover { background: var(--surface-2); }
    tbody tr:last-child td { border-bottom: 0; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    td .sk-line { width: 80%; }
    .empty-row { padding: 32px 16px; }
  `,
})
export class Admin {
  store = inject(Store);
  dateTime = dateTime;
  bsFmt = bsFmt;

  private payments = computed(() => {
    const db = this.store.db();
    return db.payments
      .map((p) => ({ ...p, user: this.store.userById(p.userId)?.name ?? '—', planName: this.store.planInfo(p.plan)?.name ?? p.plan }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
  pending = computed(() => this.payments().filter((p) => p.status === 'pendiente'));
  done = computed(() => this.payments().filter((p) => p.status !== 'pendiente'));

  companies = computed(() =>
    this.store.db().users.filter((u) => u.role === 'empresa').sort((a, b) => (a.company?.name ?? a.name).localeCompare(b.company?.name ?? b.name)),
  );
  vacancies = computed(() => {
    const now = Date.now();
    return [...this.store.db().vacancies]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((v) => ({ ...v, state: !v.active ? 'Cerrada' : Date.parse(v.expiresAt) <= now ? 'Vencida' : 'Activa' }));
  });

  kpis = computed(() => {
    const db = this.store.db();
    const income = db.payments.filter((p) => p.status === 'aprobado').reduce((s, p) => s + p.amountUsd, 0);
    return [
      { label: 'Candidatos', icon: 'user', tone: '', value: db.users.filter((u) => u.role === 'candidato').length },
      { label: 'Empresas', icon: 'building', tone: 'pro', value: db.users.filter((u) => u.role === 'empresa').length },
      { label: 'Vacantes activas', icon: 'briefcase', tone: 'warn', value: this.store.activeVacancies().length },
      { label: 'Ingresos aprobados', icon: 'dollar', tone: 'green', value: `$${income.toFixed(2)}` },
    ];
  });
}
