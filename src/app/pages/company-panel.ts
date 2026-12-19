import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AREA_NAMES, MODALITIES, sortEs } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { AvatarUpload } from '../shared/avatar-upload';
import { PushToggle } from '../shared/push-toggle';
import { PlaceFields } from '../shared/place-fields';
import { Avatar, EmptyState, scoreTone, timeAgo, timeLeft } from '../shared/ui';

type Tab = 'vacantes' | 'publicar' | 'talento';

@Component({
  selector: 'app-company-panel',
  imports: [FormsModule, RouterLink, Icon, Avatar, AvatarUpload, EmptyState, PlaceFields, PushToggle],
  template: `
    @let u = store.user()!;
    <div class="container">
      <div class="page-head hello">
        <div class="who">
          <app-avatar-upload [name]="u.company?.name || u.name" label="Cambiar logo de la empresa" />
          <div class="grow">
            <h1>{{ u.company?.name }}
              @if (u.company?.verified) { <span class="chip chip-green"><app-icon name="shield" [size]="14" /> Verificada</span> }
            </h1>
            <p class="mb-0"><span class="chip">Plan {{ plan().name }}</span></p>
          </div>
        </div>
        <div class="row acts-top">
          @if (!plan().talentSearch) { <a routerLink="/planes" [queryParams]="{ para: 'empresas' }" class="btn btn-outline btn-sm"><app-icon name="zap" [size]="16" /> Mejorar plan</a> }
          <button class="btn btn-primary btn-sm" (click)="tab.set('publicar')"><app-icon name="plus" [size]="16" /> Publicar vacante</button>
        </div>
      </div>

      @if (store.myPendingPayment()) {
        <div class="alert alert-info small rise"><app-icon name="clock" [size]="18" /> Tu Pago Móvil está en verificación.</div>
      }

      <app-push-toggle text="Te avisamos al instante cuando un candidato te escriba por el chat." />

      <div class="kpis">
        <div class="card kpi rise">
          <span class="k-ic"><app-icon name="briefcase" [size]="18" /></span>
          <span class="muted small">Vacantes activas</span>
          <b>{{ mine().length }}<small> / {{ quota()?.max ?? '∞' }}</small></b>
          @if (quota(); as q) { <div class="bar"><span [style.width.%]="q.pct"></span></div> }
        </div>
        <div class="card kpi rise" style="--i:1">
          <span class="k-ic green"><app-icon name="users" [size]="18" /></span>
          <span class="muted small">Postulantes</span>
          <b>{{ totals().total }}</b>
          <span class="xs muted">en todas tus vacantes</span>
        </div>
        <div class="card kpi rise" style="--i:2">
          <span class="k-ic warn"><app-icon name="eye" [size]="18" /></span>
          <span class="muted small">Sin revisar</span>
          <b>{{ totals().fresh }}</b>
          <span class="xs muted">{{ totals().fresh ? 'CV esperando tu revisión' : 'Todo al día' }}</span>
        </div>
      </div>

      <div class="tabs" role="tablist">
        @for (t of tabs; track t.id) {
          <button class="tab" role="tab" [class.active]="tab() === t.id" [attr.aria-selected]="tab() === t.id" (click)="tab.set(t.id)"><app-icon [name]="t.icon" [size]="18" /> {{ t.label }}</button>
        }
      </div>

      <div class="panel" role="tabpanel">
        @if (store.loading()) {
          @for (s of [0, 1]; track s) {
            <div class="card vac" aria-hidden="true"><div class="info"><span class="sk sk-title" style="width:50%"></span><span class="sk sk-line" style="width:70%;margin-top:10px"></span></div><span class="sk" style="height:40px;width:160px;border-radius:10px"></span></div>
          }
        } @else {
          @switch (tab()) {
            @case ('vacantes') {
              @for (v of mine(); track v.id; let i = $index) {
                @let n = counts().get(v.id);
                <div class="card vac rise" [style.--i]="i">
                  <div class="info">
                    <div class="row title-row">
                      <h3 class="mb-0">{{ v.title }}</h3>
                      @if (v.featured) { <span class="chip chip-warn"><app-icon name="star" [size]="14" /> Destacada</span> }
                    </div>
                    <p class="small muted mb-0 meta">
                      <span><app-icon name="pin" [size]="14" /> {{ v.city }}</span>
                      <span><app-icon name="briefcase" [size]="14" /> {{ v.modality }}</span>
                      <span><app-icon name="clock" [size]="14" /> publicada {{ timeAgo(v.createdAt) }} · vence {{ timeLeft(v.expiresAt) }}</span>
                    </p>
                  </div>
                  <div class="stats">
                    <div><b>{{ n?.total ?? 0 }}</b><span class="xs muted">postulantes</span></div>
                    <div [class.fresh]="n?.fresh"><b>{{ n?.fresh ?? 0 }}</b><span class="xs muted">sin ver</span></div>
                  </div>
                  <div class="row acts">
                    <a [routerLink]="['/empresa/vacante', v.id]" class="btn btn-primary btn-sm">Ver postulantes <app-icon name="chevronRight" [size]="16" /></a>
                    <button class="btn btn-danger btn-sm" (click)="store.closeVacancy(v.id)">Cerrar</button>
                  </div>
                </div>
              } @empty {
                <app-empty icon="briefcase" title="No tienes vacantes activas" text="Publica la primera gratis: tarda menos de 2 minutos.">
                  <button class="btn btn-primary" (click)="tab.set('publicar')"><app-icon name="plus" [size]="18" /> Publicar vacante</button>
                </app-empty>
              }
            }
            @case ('publicar') {
              <form class="card form fade" #f="ngForm" (ngSubmit)="publish(f)">
                <div>
                  <h2 class="mb-0">Nueva vacante</h2>
                  <p class="muted small mb-0">Se mostrará a candidatos de la ciudad elegida y les llegará una alerta si su perfil encaja.</p>
                </div>
                <section class="sec">
                  <h3 class="sec-t"><span class="n">1</span> Lo básico</h3>
                  <div class="field">
                    <label for="title">Cargo</label>
                    <input id="title" class="input" name="title" ngModel required placeholder="Ej. Cajero(a) turno mañana" />
                  </div>
                  <app-place-fields [value]="u.company" />
                  <div class="grid-2">
                    <div class="field">
                      <label for="area">Área</label>
                      <select id="area" class="select" name="area" ngModel required>
                        @for (a of areas; track a) { <option [value]="a">{{ a }}</option> }
                      </select>
                    </div>
                    <div class="field">
                      <label for="mod">Modalidad</label>
                      <select id="mod" class="select" name="modality" ngModel="Presencial">
                        @for (m of modalities; track m) { <option [value]="m">{{ m }}</option> }
                      </select>
                    </div>
                  </div>
                  <div class="grid-2">
                    <div class="field">
                      <label for="smin">Salario desde (USD, opcional)</label>
                      <input id="smin" class="input" type="number" inputmode="numeric" min="0" name="salaryMin" ngModel />
                    </div>
                    <div class="field">
                      <label for="smax">Salario hasta (USD, opcional)</label>
                      <input id="smax" class="input" type="number" inputmode="numeric" min="0" name="salaryMax" ngModel />
                    </div>
                  </div>
                </section>
                <section class="sec">
                  <h3 class="sec-t"><span class="n">2</span> Detalle</h3>
                  <div class="field">
                    <label for="desc">Descripción</label>
                    <textarea id="desc" class="textarea" name="description" ngModel required placeholder="Funciones, horario, beneficios…"></textarea>
                  </div>
                  <div class="field">
                    <label for="req">Requisitos clave (uno por línea)</label>
                    <textarea id="req" class="textarea" name="requirements" ngModel required placeholder="Bachiller&#10;1 año de experiencia en caja"></textarea>
                  </div>
                </section>
                <section class="sec">
                  <h3 class="sec-t"><span class="n">3</span> Filtro rápido</h3>
                  <div class="field">
                    <label for="q">Preguntas de Sí/No (una por línea, opcional)</label>
                    <textarea id="q" class="textarea" name="questions" [ngModel]="'¿Tienes disponibilidad inmediata?'"></textarea>
                    <span class="hint">Las respuestas aparecen junto a cada postulante.</span>
                  </div>
                </section>
                @if (error()) { <div class="alert alert-warn small" role="alert"><app-icon name="alert" [size]="18" /><span>{{ error() }} <a routerLink="/planes" [queryParams]="{ para: 'empresas' }">Ver planes</a></span></div> }
                <div class="row form-acts">
                  <button class="btn btn-cta btn-lg" type="submit" [class.loading]="busy()" [disabled]="busy()"><app-icon name="send" [size]="18" /> Publicar vacante</button>
                  <button class="btn btn-ghost" type="button" (click)="tab.set('vacantes')">Cancelar</button>
                </div>
              </form>
            }
            @case ('talento') {
              @if (plan().talentSearch) {
                <div class="card filters">
                  <select class="select" [ngModel]="tCity()" (ngModelChange)="tCity.set($event)" aria-label="Ciudad">
                    <option value="">Todas las ciudades</option>
                    @for (c of talentCities(); track c) { <option [value]="c">{{ c }}</option> }
                  </select>
                  <select class="select" [ngModel]="tArea()" (ngModelChange)="tArea.set($event)" aria-label="Área">
                    <option value="">Todas las áreas</option>
                    @for (a of areas; track a) { <option [value]="a">{{ a }}</option> }
                  </select>
                </div>
                @for (c of talent(); track c.id; let i = $index) {
                  <div class="card person rise" [style.--i]="i">
                    <div class="p-who">
                      <app-avatar class="round" [name]="c.name" [src]="c.avatarUrl" />
                      <div class="grow">
                        <b>{{ c.name }}</b> @if (c.plan === 'pro') { <span class="chip chip-pro"><app-icon name="star" [size]="12" /> Destacado</span> }
                        <p class="small muted mb-0">{{ c.profile?.city }} · {{ c.profile?.area }} · {{ c.profile?.years }} {{ c.profile?.years === 1 ? 'año' : 'años' }}</p>
                      </div>
                      <span [class]="'score-pill ' + tone(c.ats?.total)"><b>{{ c.ats?.total ?? '—' }}</b><span class="xs">ATS</span></span>
                    </div>
                    @if (mine().length) {
                      <div class="invite">
                        <select class="select sm" #sel aria-label="Vacante a la que invitar">
                          @for (v of mine(); track v.id) { <option [value]="v.id">{{ v.title }}</option> }
                        </select>
                        <button class="btn btn-outline btn-sm" (click)="store.invite(c.id, sel.value)"><app-icon name="send" [size]="16" /> Invitar</button>
                      </div>
                    }
                  </div>
                } @empty {
                  <app-empty icon="users" title="Sin candidatos con esos filtros" text="Prueba con otra ciudad o área." />
                }
              } @else {
                <app-empty icon="lock" title="Búsqueda activa de talento" text="Encuentra candidatos e invítalos a postularse sin esperar. Disponible en el Plan Corporativo.">
                  <a routerLink="/planes" [queryParams]="{ para: 'empresas' }" class="btn btn-primary">Ver Plan Corporativo</a>
                </app-empty>
              }
            }
          }
        }
      </div>
    </div>
  `,
  styles: `
    .hello { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between; }
    .who { display: flex; gap: 16px; align-items: center; min-width: 0; flex: 1 1 320px; }
    .hello h1 { font-size: clamp(1.5rem, 4vw, 2.25rem); margin: 0 0 6px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; overflow-wrap: anywhere; }
    .acts-top { gap: 8px; }
    .alert { margin-bottom: 16px; }
    .kpis { margin: 12px 0 28px; }
    .panel { display: flex; flex-direction: column; gap: 12px; padding-top: 20px; min-height: 240px; }
    .vac { display: grid; gap: 16px; align-items: center; }
    @media (min-width: 900px) { .vac { grid-template-columns: 1fr auto auto; gap: 24px; } }
    .title-row { gap: 8px; }
    .meta { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 6px; }
    .meta span { display: inline-flex; align-items: center; gap: 4px; }
    .stats { display: flex; gap: 8px; }
    .stats div { display: flex; flex-direction: column; align-items: center; min-width: 88px; padding: 8px 12px; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); }
    .stats div.fresh { background: var(--warn-tint); border-color: var(--warn-border); }
    .stats b { font-size: 1.375rem; color: var(--heading); line-height: 1.2; font-variant-numeric: tabular-nums; }
    .acts { gap: 8px; }
    .form { padding: 24px; max-width: 860px; display: flex; flex-direction: column; gap: 20px; box-shadow: var(--shadow-md); }
    @media (min-width: 768px) { .form { padding: 32px; } }
    .sec { display: flex; flex-direction: column; gap: 14px; padding-top: 18px; border-top: 1px solid var(--border); }
    .sec-t { display: flex; align-items: center; gap: 10px; margin: 0; font-size: 1rem; }
    .n { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-size: .8125rem; background: var(--tint); color: var(--tint-ink); }
    .form-acts { gap: 8px; }
    .filters { display: grid; gap: 12px; grid-template-columns: 1fr; padding: 14px; }
    @media (min-width: 560px) { .filters { grid-template-columns: 1fr 1fr; } }
    .person { display: flex; flex-direction: column; gap: 12px; }
    @media (min-width: 768px) { .person { flex-direction: row; align-items: center; justify-content: space-between; } }
    .p-who { display: flex; gap: 12px; align-items: center; flex: 1; min-width: 0; }
    .p-who b { margin-right: 4px; }
    .invite { display: flex; gap: 8px; align-items: center; }
    .select.sm { min-height: 40px; width: auto; max-width: 220px; padding-block: 4px; font-size: .9375rem; }
    @media (max-width: 767px) { .invite .select.sm { flex: 1; max-width: none; } }
    @media (pointer: coarse) { .select.sm { min-height: 44px; } }
  `,
})
export class CompanyPanel {
  store = inject(Store);
  areas = AREA_NAMES;
  modalities = MODALITIES;
  timeAgo = timeAgo;
  timeLeft = timeLeft;
  tone = scoreTone;
  tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'vacantes', label: 'Mis vacantes', icon: 'briefcase' },
    { id: 'publicar', label: 'Publicar', icon: 'plus' },
    { id: 'talento', label: 'Buscar talento', icon: 'search' },
  ];
  tab = signal<Tab>('vacantes');
  error = signal('');
  busy = signal(false);
  tCity = signal('');
  tArea = signal('');

  plan = this.store.companyPlan;
  mine = this.store.myVacancies;
  counts = this.store.applicationCounts;
  /** Cupo de vacantes del plan; null si es ilimitado. */
  quota = computed(() => {
    const max = this.plan().vacancies;
    return Number.isFinite(max) ? { max, pct: Math.min(100, (this.mine().length / max) * 100) } : null;
  });
  /** Postulantes y sin ver sumando todas las vacantes activas. */
  totals = computed(() => {
    const t = { total: 0, fresh: 0 };
    for (const v of this.mine()) {
      const n = this.counts().get(v.id);
      t.total += n?.total ?? 0;
      t.fresh += n?.fresh ?? 0;
    }
    return t;
  });
  talent = computed(() => this.store.searchCandidates(this.tCity(), this.tArea()));
  /** Ciudades donde hay candidatos, de cualquier país. */
  talentCities = computed(() =>
    sortEs(new Set(this.store.db().users.flatMap((u) => (u.role === 'candidato' && u.profile?.city ? [u.profile.city] : [])))),
  );

  lines(s: string) {
    return (s ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
  }

  async publish(f: NgForm) {
    if (f.invalid) {
      f.control.markAllAsTouched();
      this.error.set('Completa cargo, ciudad, área, descripción y requisitos.');
      return;
    }
    const v = f.value;
    this.busy.set(true);
    const err = await this.store.publishVacancy({
      title: v.title, country: v.country, region: v.region, city: v.city.trim(), area: v.area, modality: v.modality, description: v.description,
      salaryMin: v.salaryMin || undefined, salaryMax: v.salaryMax || undefined,
      requirements: this.lines(v.requirements), questions: this.lines(v.questions),
    });
    this.busy.set(false);
    if (err) return this.error.set(err);
    this.error.set('');
    this.store.notify('Vacante publicada. Avisamos a los candidatos de la zona.');
    this.tab.set('vacantes');
  }
}
