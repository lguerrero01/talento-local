import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AREA_NAMES, CITIES, MODALITIES } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { JobCard } from '../shared/ui';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

@Component({
  selector: 'app-jobs',
  imports: [FormsModule, Icon, JobCard],
  template: `
    <div class="container">
      <div class="page-head">
        <h1>Empleos{{ city() ? ' en ' + city() : '' }}</h1>
        <p>{{ results().length }} vacante{{ results().length === 1 ? '' : 's' }} activa{{ results().length === 1 ? '' : 's' }}{{ city() ? '' : ' en Venezuela' }}.</p>
      </div>

      <div class="filters card">
        <label class="field">
          <span class="label">Buscar</span>
          <input class="input" [ngModel]="q()" (ngModelChange)="q.set($event)" placeholder="Cargo, empresa o palabra clave" />
        </label>
        <label class="field">
          <span class="label">Ciudad</span>
          <select class="select" [ngModel]="city()" (ngModelChange)="city.set($event)">
            <option value="">Todas</option>
            @for (c of cities; track c) { <option [value]="c">{{ c }}</option> }
          </select>
        </label>
        <label class="field">
          <span class="label">Área</span>
          <select class="select" [ngModel]="area()" (ngModelChange)="area.set($event)">
            <option value="">Todas</option>
            @for (a of areas; track a) { <option [value]="a">{{ a }}</option> }
          </select>
        </label>
        <label class="field">
          <span class="label">Modalidad</span>
          <select class="select" [ngModel]="modality()" (ngModelChange)="modality.set($event)">
            <option value="">Todas</option>
            @for (m of modalities; track m) { <option [value]="m">{{ m }}</option> }
          </select>
        </label>
      </div>

      @if (store.user()?.profile; as p) {
        @if (!city() && !area()) {
          <button class="btn btn-outline btn-sm mine" (click)="city.set(p.city); area.set(p.area)">
            <app-icon name="sliders" [size]="16" /> Ver solo vacantes para mi perfil ({{ p.city }} · {{ p.area }})
          </button>
        }
      }

      @if (results().length) {
        <div class="grid-3 list">
          @for (v of results(); track v.id) { <app-job-card [job]="v" /> }
        </div>
      } @else {
        <div class="card empty list">
          <app-icon name="search" [size]="40" />
          <p><b>No hay vacantes con esos filtros.</b><br />Prueba con otra ciudad o activa alertas para enterarte primero.</p>
          <button class="btn btn-outline" (click)="clear()">Limpiar filtros</button>
        </div>
      }
    </div>
  `,
  styles: `
    .filters { display: grid; gap: 12px; grid-template-columns: 1fr; padding: 16px; }
    @media (min-width: 768px) { .filters { grid-template-columns: 2fr 1fr 1fr 1fr; } }
    .mine { margin-top: 12px; }
    .list { margin-top: 20px; }
  `,
})
export class Jobs {
  store = inject(Store);
  private router = inject(Router);
  cities = CITIES;
  areas = AREA_NAMES;
  modalities = MODALITIES;

  private params = inject(ActivatedRoute).snapshot.queryParamMap;
  q = signal(this.params.get('q') ?? '');
  city = signal(this.params.get('city') ?? '');
  area = signal(this.params.get('area') ?? '');
  modality = signal(this.params.get('modality') ?? '');

  /** Texto normalizado una vez por vacante, no en cada tecla. */
  private indexed = computed(() =>
    this.store.activeVacancies().map((v) => ({ v, text: norm(`${v.title} ${v.companyName} ${v.description} ${v.area}`) })),
  );

  results = computed(() => {
    const q = norm(this.q().trim());
    return this.indexed()
      .filter(
        ({ v, text }) =>
          (!this.city() || v.city === this.city()) &&
          (!this.area() || v.area === this.area()) &&
          (!this.modality() || v.modality === this.modality()) &&
          (!q || text.includes(q)),
      )
      .map(({ v }) => v);
  });

  constructor() {
    // Refleja los filtros en la URL (compartible) con debounce para no navegar en cada tecla.
    effect((onCleanup) => {
      const queryParams = { q: this.q() || null, city: this.city() || null, area: this.area() || null, modality: this.modality() || null };
      const t = setTimeout(() => this.router.navigate([], { queryParams, replaceUrl: true }), 300);
      onCleanup(() => clearTimeout(t));
    });
  }

  clear() {
    this.q.set('');
    this.city.set('');
    this.area.set('');
    this.modality.set('');
  }
}
