import { Location } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { AREA_NAMES, CITIES, MODALITIES } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { EmptyState, JobCard, JobCardSkeleton, fromSlug, norm, slug } from '../shared/ui';

@Component({
  selector: 'app-jobs',
  imports: [FormsModule, Icon, JobCard, JobCardSkeleton, EmptyState],
  template: `
    <div class="container">
      <div class="page-head">
        <p class="eyebrow">Bolsa de empleo</p>
        <h1>Empleos{{ city() ? ' en ' + city() : '' }}</h1>
        <p class="count" aria-live="polite">
          @if (store.loading()) { <span class="sk sk-line count-sk"></span> }
          @else { <b>{{ results().length }}</b> vacante{{ results().length === 1 ? '' : 's' }} activa{{ results().length === 1 ? '' : 's' }}{{ city() ? '' : ' en Venezuela' }} }
        </p>
      </div>

      <div class="filters card" [class.open]="showFilters()">
        <div class="search-row">
          <label class="field-i grow">
            <app-icon name="search" />
            <span class="sr-only">Buscar</span>
            <input class="input" type="search" [ngModel]="q()" (ngModelChange)="q.set($event)" placeholder="Cargo, empresa o palabra clave" enterkeyhint="search" />
          </label>
          <button class="btn btn-outline toggle" type="button" (click)="showFilters.set(!showFilters())" [attr.aria-expanded]="showFilters()" aria-controls="more-filters">
            <app-icon name="sliders" [size]="18" /> Filtros
            @if (activeFilters().length; as n) { <span class="n">{{ n }}</span> }
          </button>
        </div>
        <div class="more" id="more-filters">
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
      </div>

      @if (activeFilters().length || mineHint()) {
        <div class="actives">
          @for (f of activeFilters(); track f.key) {
            <button class="fchip" (click)="f.clear()" [attr.aria-label]="'Quitar filtro ' + f.label">{{ f.label }} <app-icon name="x" [size]="14" /></button>
          }
          @if (activeFilters().length > 1) { <button class="btn btn-ghost btn-sm" (click)="clear()">Limpiar todo</button> }
          @if (mineHint(); as p) {
            <button class="btn btn-outline btn-sm mine" (click)="city.set(p.city); area.set(p.area)">
              <app-icon name="sparkles" [size]="16" /> Ver vacantes para mi perfil ({{ p.city }} · {{ p.area }})
            </button>
          }
        </div>
      }

      @if (store.loading()) {
        <div class="grid-3 list" aria-busy="true" aria-label="Cargando vacantes">
          @for (s of skeletons; track s) { <app-job-card-skeleton /> }
        </div>
      } @else if (results().length) {
        <div class="grid-3 list">
          @for (v of results(); track v.id; let i = $index) { <app-job-card [class.rise]="i < 9" [style.--i]="i" [job]="v" /> }
        </div>
      } @else {
        <app-empty class="list" icon="search" title="No hay vacantes con esos filtros"
          text="Prueba con otra ciudad o área. Si completas tu perfil, te avisamos apenas publiquen algo en tu zona.">
          @if (activeFilters().length || q()) { <button class="btn btn-primary" (click)="clear()"><app-icon name="refresh" [size]="18" /> Limpiar filtros</button> }
        </app-empty>
      }
    </div>
  `,
  styles: `
    .page-head { padding-bottom: 20px; }
    .count { margin: 0; min-height: 1.7em; display: flex; align-items: center; gap: 6px; }
    .count b { color: var(--heading); }
    .count-sk { width: 180px; height: 14px; }
    .filters { display: grid; gap: 12px; padding: 12px; position: sticky; top: 72px; z-index: 5; box-shadow: var(--shadow-sm); }
    .filters.open { position: static; }
    .search-row { display: flex; gap: 8px; }
    .toggle { position: relative; padding-inline: 14px; }
    .n { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: var(--primary); color: #fff; font-size: .75rem; display: inline-grid; place-items: center; animation: pop .35s var(--ease-spring) both; }
    .more { display: none; gap: 12px; grid-template-columns: 1fr; }
    .open .more { display: grid; animation: rise .3s var(--ease-out) both; }
    @media (min-width: 768px) {
      .filters { grid-template-columns: 1.6fr 3fr; align-items: end; padding: 14px; position: static; }
      .toggle { display: none; }
      .more, .open .more { display: grid; grid-template-columns: repeat(3, 1fr); animation: none; }
      .search-row { align-self: end; }
    }
    @media (max-width: 767px) { .more .field .label { font-size: .8125rem; } }
    .actives { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 14px; }
    .fchip { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 10px 0 14px; border-radius: 999px; border: 1px solid var(--tint-border);
      background: var(--tint); color: var(--tint-ink); font: inherit; font-size: .875rem; font-weight: 700; cursor: pointer; animation: pop .3s var(--ease-spring) both;
      transition: background-color .2s, transform .15s; }
    .fchip:hover { background: var(--surface); }
    .fchip:active { transform: scale(.95); }
    @media (pointer: coarse) { .fchip { min-height: 44px; } }
    .mine { white-space: normal; text-align: left; }
    .list { margin-top: 20px; }
  `,
})
export class Jobs {
  store = inject(Store);
  private router = inject(Router);
  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private title = inject(Title);
  private meta = inject(Meta);
  cities = CITIES;
  areas = AREA_NAMES;
  modalities = MODALITIES;
  skeletons = [0, 1, 2, 3, 4, 5];
  showFilters = signal(false);

  private params = this.route.snapshot.queryParamMap;
  q = signal(this.params.get('q') ?? '');
  // /trabajo/:city/:area es la versión indexable de los filtros ?city=&area=.
  private path = this.route.snapshot.paramMap;
  city = signal(fromSlug(CITIES, this.path.get('city')) || (this.params.get('city') ?? ''));
  area = signal(fromSlug(AREA_NAMES, this.path.get('area')) || (this.params.get('area') ?? ''));
  modality = signal(this.params.get('modality') ?? '');

  /** Filtros de selección activos, como chips que se pueden quitar. */
  activeFilters = computed(() =>
    [
      { key: 'city', label: this.city(), clear: () => this.city.set('') },
      { key: 'area', label: this.area(), clear: () => this.area.set('') },
      { key: 'modality', label: this.modality(), clear: () => this.modality.set('') },
    ].filter((f) => f.label),
  );
  /** Atajo para el candidato con perfil cuando no filtró por ciudad ni área. */
  mineHint = computed(() => {
    const p = this.store.user()?.profile;
    return p && !this.city() && !this.area() ? p : null;
  });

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
    // Refleja los filtros en la URL (compartible) sin navegar: la página solo lee la URL al entrar.
    // Con ciudad, la URL es /trabajo/ciudad[/area]: la que indexa Google y muestra WhatsApp.
    effect((onCleanup) => {
      const city = this.city(), area = this.area();
      const path = city ? ['/trabajo', slug(city), ...(area ? [slug(area)] : [])] : ['/empleos'];
      const queryParams = { q: this.q() || null, area: city ? null : area || null, modality: this.modality() || null };
      const url = this.router.serializeUrl(this.router.createUrlTree(path, { queryParams }));
      const t = setTimeout(() => this.location.replaceState(url), 300);
      onCleanup(() => clearTimeout(t));
    });
    effect(() => {
      const what = `${this.area() ? 'Empleos de ' + this.area() : 'Empleos'} en ${this.city() || 'Venezuela'}`;
      this.title.setTitle(`${what} · Talento Local`);
      this.meta.updateTag({ name: 'description', content: `${what}. Postúlate gratis y mide tu CV con el auditor ATS.` });
    });
  }

  clear() {
    this.q.set('');
    this.city.set('');
    this.area.set('');
    this.modality.set('');
  }
}
