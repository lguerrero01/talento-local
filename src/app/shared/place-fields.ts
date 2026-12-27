import { Component, computed, input, linkedSignal } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { CITIES, CITY_REGION, COUNTRIES, DEFAULT_COUNTRY, REGIONS } from '../core/config';
import { Place } from '../core/models';

let uid = 0;

/**
 * País → estado / provincia → ciudad, dentro del formulario del padre:
 * sus campos (country, region, city) entran en el f.value del NgForm que lo contiene.
 */
@Component({
  selector: 'app-place-fields',
  imports: [FormsModule],
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
  template: `
    <div class="field">
      <label [for]="id + 'c'">País</label>
      <select [id]="id + 'c'" class="select" name="country" [ngModel]="country()" (ngModelChange)="setCountry($event)" required>
        @for (c of countries; track c) { <option [value]="c">{{ c }}</option> }
      </select>
    </div>
    @if (regions().length) {
      <div class="field">
        <label [for]="id + 'r'">{{ regionLabel() }}</label>
        <select [id]="id + 'r'" class="select" name="region" [ngModel]="region()" (ngModelChange)="region.set($event)" required>
          <option value="" disabled>Elige una opción</option>
          @for (r of regions(); track r) { <option [value]="r">{{ r }}</option> }
        </select>
      </div>
    }
    <div class="field">
      <label [for]="id + 'm'">Ciudad / municipio</label>
      <input [id]="id + 'm'" class="input" name="city" [ngModel]="value()?.city" (ngModelChange)="onCity($event)" required
        [attr.list]="suggestions().length ? id + 'l' : null" autocomplete="address-level2" />
      @if (suggestions().length) {
        <datalist [id]="id + 'l'">@for (c of suggestions(); track c) { <option [value]="c"></option> }</datalist>
      }
    </div>
  `,
  styles: `:host { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); }`,
})
export class PlaceFields {
  readonly value = input<Partial<Place>>();
  readonly id = `place${++uid}-`;
  countries = COUNTRIES;

  country = linkedSignal(() => this.value()?.country || DEFAULT_COUNTRY);
  region = linkedSignal(() => this.value()?.region || CITY_REGION[this.value()?.city ?? ''] || '');
  regions = computed(() => REGIONS[this.country()] ?? []);
  regionLabel = computed(() => ({ Venezuela: 'Estado', México: 'Estado', Brasil: 'Estado', Colombia: 'Departamento', Perú: 'Departamento' })[this.country()] ?? 'Provincia / estado');
  /** Sugerencias solo donde hay lista (Venezuela); en el resto la ciudad es libre. */
  suggestions = computed(() => (this.country() === DEFAULT_COUNTRY ? CITIES : []));

  setCountry(c: string) {
    this.country.set(c);
    this.region.set('');
  }

  /** Una ciudad venezolana conocida completa su estado. */
  onCity(city: string) {
    const r = this.country() === DEFAULT_COUNTRY && CITY_REGION[city];
    if (r) this.region.set(r);
  }
}
