import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { CITY_REGION, DEFAULT_COUNTRY, PAY_METHOD_NAMES } from '../core/config';
import { Place } from '../core/models';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { Avatar, EmptyState, bsFmt, dateTime } from '../shared/ui';

/** País y estado para mostrar. Los registros viejos solo tienen ciudad: eran de Venezuela y el estado sale de la lista. */
const placeOf = (p?: Place) => ({
  country: p ? p.country || DEFAULT_COUNTRY : '—',
  region: p?.region || CITY_REGION[p?.city ?? ''] || '—',
  city: p?.city || '—',
});

@Component({
  selector: 'app-admin',
  imports: [FormsModule, Icon, Avatar, EmptyState],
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
                <span><span class="xs muted block">Medio</span><b>{{ p.methodName }}</b></span>
                <span><span class="xs muted block">Monto</span><b>{{ p.amount }}</b></span>
                <span><span class="xs muted block">Referencia</span><b class="mono">{{ p.reference }}</b></span>
                <span><span class="xs muted block">{{ p.method === 'pagomovil' ? 'Teléfono' : 'Emisor' }}</span><b>{{ p.phone }}</b></span>
              </div>
              <div class="row acts">
                <button class="btn btn-cta btn-sm" (click)="store.resolvePayment(p.id, true)"><app-icon name="check" [size]="16" /> Aprobar</button>
                <button class="btn btn-danger btn-sm" (click)="store.resolvePayment(p.id, false)"><app-icon name="x" [size]="16" /> Rechazar</button>
              </div>
            </div>
          } @empty {
            <app-empty icon="checkCircle" title="No hay pagos pendientes" text="Todo al día. Los nuevos pagos reportados aparecerán aquí." />
          }
        }
      </div>

      <h2 class="h">Datos de cobro</h2>
      <form class="card grid-3 settings" #sf="ngForm" (ngSubmit)="saveSettings(sf)">
        @let st = store.settings();
        <p class="small muted mb-0 full">Se muestran en la pantalla de pago. El WhatsApp recibe los pagos reportados por chat y las consultas del auditor ATS.</p>
        <ng-container ngModelGroup="pagoMovil">
          <h3 class="full sub">Pago Móvil</h3>
          <div class="field"><label for="s-banco">Banco</label><input id="s-banco" class="input" name="banco" [ngModel]="st.pagoMovil.banco" required placeholder="Banco de Venezuela (0102)" /></div>
          <div class="field"><label for="s-rif">RIF / Cédula</label><input id="s-rif" class="input" name="rif" [ngModel]="st.pagoMovil.rif" required /></div>
          <div class="field"><label for="s-tel">Teléfono Pago Móvil</label><input id="s-tel" class="input" type="tel" name="telefono" [ngModel]="st.pagoMovil.telefono" required /></div>
          <div class="field"><label for="s-tit">Titular</label><input id="s-tit" class="input" name="titular" [ngModel]="st.pagoMovil.titular" required /></div>
        </ng-container>
        <ng-container ngModelGroup="zinli">
          <h3 class="full sub">Zinli <span class="xs muted">(vacío = no se ofrece)</span></h3>
          <div class="field"><label for="s-zc">Correo Zinli</label><input id="s-zc" class="input" type="email" name="correo" [ngModel]="st.zinli.correo" email /></div>
          <div class="field"><label for="s-zt">Titular</label><input id="s-zt" class="input" name="titular" [ngModel]="st.zinli.titular" /></div>
        </ng-container>
        <ng-container ngModelGroup="binance">
          <h3 class="full sub">Binance Pay <span class="xs muted">(vacío = no se ofrece)</span></h3>
          <div class="field"><label for="s-bid">Pay ID</label><input id="s-bid" class="input" name="payId" [ngModel]="st.binance.payId" inputmode="numeric" /></div>
          <div class="field"><label for="s-bu">Usuario</label><input id="s-bu" class="input" name="usuario" [ngModel]="st.binance.usuario" /></div>
        </ng-container>
        <ng-container ngModelGroup="paypal">
          <h3 class="full sub">PayPal <span class="xs muted">(vacío = no se ofrece)</span></h3>
          <div class="field"><label for="s-pc">Correo PayPal</label><input id="s-pc" class="input" type="email" name="correo" [ngModel]="st.paypal.correo" email /></div>
          <div class="field">
            <label for="s-pu">Usuario paypal.me</label>
            <input id="s-pu" class="input" name="usuario" [ngModel]="st.paypal.usuario" pattern="[A-Za-z0-9]{1,20}" placeholder="empleatedigital" />
            <span class="hint">Solo el usuario: paypal.me/<b>usuario</b>. Abre PayPal con el monto listo.</span>
          </div>
        </ng-container>
        <h3 class="full sub">General</h3>
        <div class="field">
          <label for="s-wa">WhatsApp</label>
          <input id="s-wa" class="input" type="tel" name="whatsapp" [ngModel]="st.whatsapp" required pattern="[0-9]{10,15}" inputmode="numeric" placeholder="584121234567" />
          <span class="hint">Formato internacional, solo números, sin +.</span>
        </div>
        <div class="field">
          <label for="s-bcv">Tasa BCV (Bs por USD)</label>
          <input id="s-bcv" class="input" type="number" step="any" min="0.01" name="tasaBcv" [ngModel]="st.tasaBcv" required />
          <span class="hint">Se actualiza sola cada hora con la tasa oficial. Si la cambias a mano, dura hasta la próxima actualización.</span>
        </div>
        <div class="full row"><button class="btn btn-primary" type="submit" [class.loading]="savingSettings()" [disabled]="savingSettings()"><app-icon name="check" [size]="16" /> Guardar datos</button></div>
      </form>

      <h2 class="h">Historial</h2>
      <div class="card table-wrap">
        <table>
          <thead><tr><th scope="col">Usuario</th><th scope="col">Plan</th><th scope="col">Medio</th><th scope="col" class="num">Monto</th><th scope="col">Ref.</th><th scope="col">Estado</th></tr></thead>
          <tbody>
            @if (store.loading()) {
              @for (s of [0, 1, 2]; track s) {
                <tr aria-hidden="true">@for (c of [0, 1, 2, 3, 4, 5]; track c) { <td><span class="sk sk-line"></span></td> }</tr>
              }
            } @else {
              @for (p of done(); track p.id) {
                <tr><td>{{ p.user }}</td><td>{{ p.planName }}</td><td>{{ p.methodName }}</td><td class="num">{{ p.amount }}</td><td class="mono">{{ p.reference }}</td>
                  <td><span class="chip" [class.chip-green]="p.status === 'aprobado'" [class.chip-danger]="p.status === 'rechazado'">{{ p.status }}</span></td></tr>
              } @empty {
                <tr><td colspan="6" class="muted center empty-row">Sin movimientos.</td></tr>
              }
            }
          </tbody>
        </table>
      </div>

      <h2 class="h">Candidatos</h2>
      <div class="card table-wrap">
        <table>
          <thead><tr><th scope="col">Candidato</th><th scope="col">País</th><th scope="col">Estado</th><th scope="col">Ciudad</th><th scope="col">Área</th><th scope="col">Registro</th></tr></thead>
          <tbody>
            @for (c of candidates(); track c.id) {
              <tr>
                <td><b>{{ c.name }}</b><span class="xs muted block">{{ c.email }}</span></td>
                @if (c.profile) {
                  <td>{{ c.place.country }}</td><td>{{ c.place.region }}</td><td>{{ c.place.city }}</td><td>{{ c.profile.area }}</td>
                } @else {
                  <td colspan="4" class="muted">No completó su perfil</td>
                }
                <td>{{ dateTime(c.createdAt) }}</td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="muted center empty-row">Aún no hay candidatos registrados.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <h2 class="h">Empresas</h2>
      <div class="card table-wrap">
        <table>
          <thead><tr><th scope="col">Empresa</th><th scope="col">RIF</th><th scope="col">País</th><th scope="col">Estado</th><th scope="col">Ciudad</th><th scope="col">Plan</th><th scope="col">Sello</th></tr></thead>
          <tbody>
            @for (c of companies(); track c.id) {
              <tr>
                <td><b>{{ c.company?.name || c.name }}</b><span class="xs muted block">{{ c.email }}</span></td>
                <td class="mono">{{ c.company?.rif || '—' }}</td>
                <td>{{ c.place.country }}</td><td>{{ c.place.region }}</td><td>{{ c.place.city }}</td>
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
              <tr><td colspan="7" class="muted center empty-row">Aún no hay empresas registradas.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <div class="sec-head h">
        <h2 class="mb-0">Vacantes</h2>
        @if (selected().size; as n) {
          <span class="chip">{{ n }} seleccionada{{ n > 1 ? 's' : '' }}</span>
          @if (confirming()) {
            <button class="btn btn-danger btn-sm" (click)="deleteSelected()" [class.loading]="deleting()" [disabled]="deleting()"><app-icon name="alert" [size]="16" /> Sí, borrar {{ n }} para siempre</button>
            <button class="btn btn-ghost btn-sm" (click)="confirming.set(false)">Cancelar</button>
          } @else {
            <button class="btn btn-danger btn-sm" (click)="confirming.set(true)"><app-icon name="x" [size]="16" /> Borrar seleccionadas</button>
          }
        }
      </div>
      <div class="card table-wrap">
        <table>
          <thead><tr>
            <th scope="col" class="ck"><input type="checkbox" aria-label="Seleccionar todas" [checked]="allSelected()" [indeterminate]="selected().size > 0 && !allSelected()" (change)="toggleAll()" /></th>
            <th scope="col">Vacante</th><th scope="col">Ciudad</th><th scope="col">Publicada</th><th scope="col">Estado</th><th scope="col">Moderar</th></tr></thead>
          <tbody>
            @for (v of vacancies(); track v.id) {
              <tr [class.sel]="selected().has(v.id)">
                <td class="ck"><input type="checkbox" [attr.aria-label]="'Seleccionar ' + v.title" [checked]="selected().has(v.id)" (change)="toggle(v.id)" /></td>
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
              <tr><td colspan="6" class="muted center empty-row">Sin vacantes.</td></tr>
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
    .settings { padding: 20px; }
    .settings .full { grid-column: 1 / -1; }
    .settings .sub { margin: 8px 0 -4px; font-size: 1rem; }
    .sec-head.h { flex-wrap: wrap; }
    .ck { width: 44px; padding-right: 0; }
    .ck input { width: 20px; height: 20px; cursor: pointer; accent-color: var(--primary); }
    tr.sel { background: var(--tint); }
  `,
})
export class Admin {
  store = inject(Store);
  dateTime = dateTime;
  bsFmt = bsFmt;

  private payments = computed(() => {
    const db = this.store.db();
    return db.payments
      .map((p) => ({
        ...p, user: this.store.userById(p.userId)?.name ?? '—', planName: this.store.planInfo(p.plan)?.name ?? p.plan,
        methodName: PAY_METHOD_NAMES[p.method], amount: p.method === 'pagomovil' ? bsFmt(p.amountBs) : `$${p.amountUsd.toFixed(2)}`,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
  pending = computed(() => this.payments().filter((p) => p.status === 'pendiente'));
  done = computed(() => this.payments().filter((p) => p.status !== 'pendiente'));

  /** Los más nuevos primero. */
  candidates = computed(() =>
    this.store.db().users.filter((u) => u.role === 'candidato').sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => ({ ...u, place: placeOf(u.profile) })),
  );
  companies = computed(() =>
    this.store.db().users.filter((u) => u.role === 'empresa').sort((a, b) => (a.company?.name ?? a.name).localeCompare(b.company?.name ?? b.name))
      .map((u) => ({ ...u, place: placeOf(u.company) })),
  );
  vacancies = computed(() => {
    const now = Date.now();
    return [...this.store.db().vacancies]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((v) => ({ ...v, state: !v.active ? 'Cerrada' : Date.parse(v.expiresAt) <= now ? 'Vencida' : 'Activa' }));
  });

  savingSettings = signal(false);

  async saveSettings(f: NgForm) {
    if (f.invalid) return this.store.notify('Revisa los datos: los de Pago Móvil son obligatorios, los correos deben ser válidos, el usuario paypal.me va sin enlace y el WhatsApp va solo con números.', 'error');
    const { pagoMovil, zinli, binance, paypal, whatsapp, tasaBcv } = f.value;
    this.savingSettings.set(true);
    // La tasa solo se guarda si el admin la tocó: un formulario abierto hace rato no debe pisar la automática.
    const tasa = f.controls['tasaBcv'].dirty ? { tasaBcv: Number(tasaBcv) } : {};
    const err = await this.store.saveSettings({ pagoMovil, zinli, binance, paypal, whatsapp, ...tasa });
    if (!err) f.form.markAsPristine();
    this.savingSettings.set(false);
  }

  selected = signal(new Set<string>());
  /** Se apaga solo al cambiar la selección. */
  confirming = linkedSignal({ source: this.selected, computation: () => false });
  deleting = signal(false);
  allSelected = computed(() => this.vacancies().length > 0 && this.selected().size === this.vacancies().length);

  toggle(id: string) {
    const s = new Set(this.selected());
    s.has(id) ? s.delete(id) : s.add(id);
    this.selected.set(s);
  }

  toggleAll() {
    this.selected.set(new Set(this.allSelected() ? [] : this.vacancies().map((v) => v.id)));
  }

  async deleteSelected() {
    this.deleting.set(true);
    const err = await this.store.deleteVacancies([...this.selected()]);
    this.deleting.set(false);
    this.confirming.set(false);
    if (!err) this.selected.set(new Set());
  }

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
