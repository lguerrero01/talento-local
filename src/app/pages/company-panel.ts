import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AREA_NAMES, CITIES, MODALITIES } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { timeAgo, timeLeft } from '../shared/ui';

type Tab = 'vacantes' | 'publicar' | 'talento';

@Component({
  selector: 'app-company-panel',
  imports: [FormsModule, RouterLink, Icon],
  template: `
    @let u = store.user()!;
    <div class="container">
      <div class="page-head row between">
        <div>
          <h1 class="row">{{ u.company?.name }}
            @if (u.company?.verified) { <span class="chip chip-green"><app-icon name="shield" [size]="14" /> Verificada</span> }
          </h1>
          <p class="mb-0">Plan <b>{{ plan().name }}</b> · {{ mine().length }} de {{ vacLimit() }} vacantes activas</p>
        </div>
        <div class="row">
          @if (!plan().talentSearch) { <a routerLink="/planes" [queryParams]="{ para: 'empresas' }" class="btn btn-outline btn-sm"><app-icon name="zap" [size]="16" /> Mejorar plan</a> }
          <button class="btn btn-primary btn-sm" (click)="tab.set('publicar')"><app-icon name="plus" [size]="16" /> Publicar vacante</button>
        </div>
      </div>

      @if (store.myPendingPayment()) {
        <div class="alert alert-info small"><app-icon name="clock" [size]="18" /> Tu Pago Móvil está en verificación.</div>
      }

      <div class="tabs" role="tablist">
        @for (t of tabs; track t.id) {
          <button class="tab" role="tab" [class.active]="tab() === t.id" [attr.aria-selected]="tab() === t.id" (click)="tab.set(t.id)"><app-icon [name]="t.icon" [size]="18" /> {{ t.label }}</button>
        }
      </div>

      <div class="panel">
        @switch (tab()) {
          @case ('vacantes') {
            @for (v of mine(); track v.id) {
              @let n = counts().get(v.id);
              <div class="card vac">
                <div class="info">
                  <div class="row">
                    <h3 class="mb-0">{{ v.title }}</h3>
                    @if (v.featured) { <span class="chip chip-warn"><app-icon name="star" [size]="14" /> Destacada</span> }
                  </div>
                  <p class="small muted mb-0">{{ v.city }} · {{ v.modality }} · publicada {{ timeAgo(v.createdAt) }} · vence {{ timeLeft(v.expiresAt) }}</p>
                </div>
                <div class="stats">
                  <div><b>{{ n?.total ?? 0 }}</b><span class="xs muted">postulantes</span></div>
                  <div><b>{{ n?.fresh ?? 0 }}</b><span class="xs muted">sin ver</span></div>
                </div>
                <div class="row acts">
                  <a [routerLink]="['/empresa/vacante', v.id]" class="btn btn-primary btn-sm">Ver postulantes <app-icon name="chevronRight" [size]="16" /></a>
                  <button class="btn btn-danger btn-sm" (click)="close(v.id)">Cerrar</button>
                </div>
              </div>
            } @empty {
              <div class="card empty">
                <app-icon name="briefcase" [size]="40" />
                <p><b>No tienes vacantes activas.</b><br />Publica la primera gratis: tarda menos de 2 minutos.</p>
                <button class="btn btn-primary" (click)="tab.set('publicar')">Publicar vacante</button>
              </div>
            }
          }
          @case ('publicar') {
            <form class="card stack form" #f="ngForm" (ngSubmit)="publish(f)">
              <h2 class="mb-0">Nueva vacante</h2>
              <p class="muted small mb-0">Se mostrará a candidatos de la ciudad elegida y les llegará una alerta si su perfil encaja.</p>
              <div class="field">
                <label for="title">Cargo</label>
                <input id="title" class="input" name="title" ngModel required placeholder="Ej. Cajero(a) turno mañana" />
              </div>
              <div class="grid-3">
                <div class="field">
                  <label for="city">Ciudad</label>
                  <select id="city" class="select" name="city" [ngModel]="u.company?.city" required>
                    @for (c of cities; track c) { <option [value]="c">{{ c }}</option> }
                  </select>
                </div>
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
                  <input id="smin" class="input" type="number" min="0" name="salaryMin" ngModel />
                </div>
                <div class="field">
                  <label for="smax">Salario hasta (USD, opcional)</label>
                  <input id="smax" class="input" type="number" min="0" name="salaryMax" ngModel />
                </div>
              </div>
              <div class="field">
                <label for="desc">Descripción</label>
                <textarea id="desc" class="textarea" name="description" ngModel required placeholder="Funciones, horario, beneficios…"></textarea>
              </div>
              <div class="field">
                <label for="req">Requisitos clave (uno por línea)</label>
                <textarea id="req" class="textarea" name="requirements" ngModel required placeholder="Bachiller&#10;1 año de experiencia en caja"></textarea>
              </div>
              <div class="field">
                <label for="q">Preguntas filtro de Sí/No (una por línea, opcional)</label>
                <textarea id="q" class="textarea" name="questions" [ngModel]="'¿Tienes disponibilidad inmediata?'"></textarea>
              </div>
              @if (error()) { <div class="alert alert-warn small"><app-icon name="alert" [size]="18" /><span>{{ error() }} <a routerLink="/planes" [queryParams]="{ para: 'empresas' }">Ver planes</a></span></div> }
              <button class="btn btn-cta" type="submit">Publicar vacante</button>
            </form>
          }
          @case ('talento') {
            @if (plan().talentSearch) {
              <div class="card filters">
                <select class="select" [ngModel]="tCity()" (ngModelChange)="tCity.set($event)" aria-label="Ciudad">
                  <option value="">Todas las ciudades</option>
                  @for (c of cities; track c) { <option [value]="c">{{ c }}</option> }
                </select>
                <select class="select" [ngModel]="tArea()" (ngModelChange)="tArea.set($event)" aria-label="Área">
                  <option value="">Todas las áreas</option>
                  @for (a of areas; track a) { <option [value]="a">{{ a }}</option> }
                </select>
              </div>
              @for (c of talent(); track c.id) {
                <div class="card person">
                  <div>
                    <b>{{ c.name }}</b> @if (c.plan === 'pro') { <span class="chip chip-pro">Destacado</span> }
                    <p class="small muted mb-0">{{ c.profile?.city }} · {{ c.profile?.area }} · {{ c.profile?.years }} {{ c.profile?.years === 1 ? 'año' : 'años' }} · ATS {{ c.ats?.total ?? '—' }}/90</p>
                  </div>
                  @if (mine().length) {
                    <div class="row">
                      <select class="select sm" #sel aria-label="Vacante">
                        @for (v of mine(); track v.id) { <option [value]="v.id">{{ v.title }}</option> }
                      </select>
                      <button class="btn btn-outline btn-sm" (click)="invite(c.id, sel.value)">Invitar</button>
                    </div>
                  }
                </div>
              } @empty {
                <div class="card empty"><p>Sin candidatos con esos filtros.</p></div>
              }
            } @else {
              <div class="card empty">
                <app-icon name="lock" [size]="40" />
                <p><b>Búsqueda activa de talento</b><br />Encuentra candidatos e invítalos a postularse sin esperar. Disponible en el Plan Corporativo.</p>
                <a routerLink="/planes" [queryParams]="{ para: 'empresas' }" class="btn btn-primary">Ver Plan Corporativo</a>
              </div>
            }
          }
        }
      </div>
    </div>
  `,
  styles: `
    .page-head { align-items: flex-end; margin-bottom: 16px; }
    .page-head h1 { font-size: clamp(1.5rem, 4vw, 2.125rem); gap: 10px; }
    .alert { margin-bottom: 16px; }
    .panel { display: flex; flex-direction: column; gap: 12px; padding-top: 20px; }
    .vac { display: grid; gap: 16px; align-items: center; }
    @media (min-width: 900px) { .vac { grid-template-columns: 1fr auto auto; } }
    .stats { display: flex; gap: 24px; }
    .stats div { display: flex; flex-direction: column; align-items: center; }
    .stats b { font-size: 1.5rem; color: var(--heading); line-height: 1.2; }
    .form { padding: 24px; max-width: 820px; }
    .form .btn { align-self: flex-start; }
    .filters { display: grid; gap: 12px; grid-template-columns: 1fr 1fr; padding: 14px; }
    .person { display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; align-items: center; }
    .select.sm { min-height: 36px; width: auto; max-width: 220px; padding-block: 4px; }
  `,
})
export class CompanyPanel {
  store = inject(Store);
  cities = CITIES;
  areas = AREA_NAMES;
  modalities = MODALITIES;
  timeAgo = timeAgo;
  timeLeft = timeLeft;
  tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'vacantes', label: 'Mis vacantes', icon: 'briefcase' },
    { id: 'publicar', label: 'Publicar', icon: 'plus' },
    { id: 'talento', label: 'Buscar talento', icon: 'search' },
  ];
  tab = signal<Tab>('vacantes');
  error = signal('');
  tCity = signal('');
  tArea = signal('');

  plan = this.store.companyPlan;
  mine = this.store.myVacancies;
  counts = this.store.applicationCounts;
  vacLimit = computed(() => (Number.isFinite(this.plan().vacancies) ? this.plan().vacancies : '∞'));
  talent = computed(() => this.store.searchCandidates(this.tCity(), this.tArea()));

  lines(s: string) {
    return (s ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
  }

  publish(f: NgForm) {
    if (f.invalid) {
      f.control.markAllAsTouched();
      this.error.set('Completa cargo, ciudad, área, descripción y requisitos.');
      return;
    }
    const v = f.value;
    const err = this.store.publishVacancy({
      title: v.title, city: v.city, area: v.area, modality: v.modality, description: v.description,
      salaryMin: v.salaryMin || undefined, salaryMax: v.salaryMax || undefined,
      requirements: this.lines(v.requirements), questions: this.lines(v.questions),
    });
    if (err) return this.error.set(err);
    this.error.set('');
    this.store.notify('Vacante publicada. Avisamos a los candidatos de la zona.');
    this.tab.set('vacantes');
  }

  close(id: string) {
    this.store.closeVacancy(id);
    this.store.notify('Vacante cerrada.');
  }

  invite(candidateId: string, vacancyId: string) {
    this.store.invite(candidateId, vacancyId);
    this.store.notify('Invitación enviada.');
  }
}
