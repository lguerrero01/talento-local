import { Component, computed, inject } from '@angular/core';
import { planInfo } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { bsFmt, dateTime } from '../shared/ui';

@Component({
  selector: 'app-admin',
  imports: [Icon],
  template: `
    <div class="container">
      <div class="page-head">
        <h1>Administración</h1>
        <p>Aprueba los Pagos Móviles en un clic tras verificar la referencia en el banco.</p>
      </div>

      <div class="kpis">
        @for (k of kpis(); track k.label) {
          <div class="card kpi"><span class="small muted">{{ k.label }}</span><b>{{ k.value }}</b></div>
        }
      </div>

      <h2>Pagos por verificar</h2>
      <div class="list">
        @for (p of pending(); track p.id) {
          <div class="card pay">
            <div>
              <b>{{ p.user }}</b>
              <p class="small muted mb-0">{{ p.planName }} · {{ p.months }} mes{{ p.months > 1 ? 'es' : '' }} · {{ dateTime(p.createdAt) }}</p>
            </div>
            <div class="data">
              <span><span class="xs muted block">Monto</span><b>{{ bsFmt(p.amountBs) }}</b></span>
              <span><span class="xs muted block">Referencia</span><b>{{ p.reference }}</b></span>
              <span><span class="xs muted block">Teléfono</span><b>{{ p.phone }}</b></span>
            </div>
            <div class="row">
              <button class="btn btn-cta btn-sm" (click)="resolve(p.id, true)"><app-icon name="check" [size]="16" /> Aprobar</button>
              <button class="btn btn-danger btn-sm" (click)="resolve(p.id, false)">Rechazar</button>
            </div>
          </div>
        } @empty {
          <div class="card empty"><app-icon name="checkCircle" [size]="40" /><p>No hay pagos pendientes.</p></div>
        }
      </div>

      <h2 class="h">Historial</h2>
      <div class="card table-wrap">
        <table>
          <thead><tr><th>Usuario</th><th>Plan</th><th>Monto</th><th>Ref.</th><th>Estado</th></tr></thead>
          <tbody>
            @for (p of done(); track p.id) {
              <tr><td>{{ p.user }}</td><td>{{ p.planName }}</td><td>{{ bsFmt(p.amountBs) }}</td><td>{{ p.reference }}</td>
                <td><span class="chip" [class.chip-green]="p.status === 'aprobado'" [class.chip-danger]="p.status === 'rechazado'">{{ p.status }}</span></td></tr>
            } @empty {
              <tr><td colspan="5" class="muted center">Sin movimientos.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: `
    .kpis { grid-template-columns: repeat(2, 1fr); margin-bottom: 32px; }
    @media (min-width: 768px) { .kpis { grid-template-columns: repeat(4, 1fr); } }
    .list { display: flex; flex-direction: column; gap: 10px; }
    .pay { display: grid; gap: 14px; align-items: center; }
    @media (min-width: 900px) { .pay { grid-template-columns: 1fr auto auto; } }
    .data { display: flex; gap: 24px; flex-wrap: wrap; }
    .h { margin-top: 32px; }
    .table-wrap { padding: 0; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: .9375rem; }
    th, td { text-align: left; padding: 12px 16px; border-bottom: 1px solid var(--border); white-space: nowrap; }
    th { font-size: .8125rem; color: var(--muted); font-weight: 600; background: var(--bg); }
  `,
})
export class Admin {
  private store = inject(Store);
  dateTime = dateTime;
  bsFmt = bsFmt;

  private payments = computed(() => {
    const db = this.store.db();
    return db.payments
      .map((p) => ({ ...p, user: this.store.userById(p.userId)?.name ?? '—', planName: planInfo(p.plan)?.name ?? p.plan }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
  pending = computed(() => this.payments().filter((p) => p.status === 'pendiente'));
  done = computed(() => this.payments().filter((p) => p.status !== 'pendiente'));

  kpis = computed(() => {
    const db = this.store.db();
    const income = db.payments.filter((p) => p.status === 'aprobado').reduce((s, p) => s + p.amountUsd, 0);
    return [
      { label: 'Candidatos', value: db.users.filter((u) => u.role === 'candidato').length },
      { label: 'Empresas', value: db.users.filter((u) => u.role === 'empresa').length },
      { label: 'Vacantes activas', value: this.store.activeVacancies().length },
      { label: 'Ingresos aprobados', value: `$${income.toFixed(2)}` },
    ];
  });

  resolve(id: string, ok: boolean) {
    this.store.resolvePayment(id, ok);
    this.store.notify(ok ? 'Pago aprobado: plan activado.' : 'Pago rechazado.');
  }
}
