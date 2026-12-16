import { Component, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { AREA_NAMES, CITIES, MODALITIES } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-onboarding',
  imports: [FormsModule, Icon],
  template: `
    <div class="container wrap">
      <div class="card box">
        <span class="chip">{{ editing ? 'Mi perfil' : 'Paso 2 de 2 · Perfil y match local' }}</span>
        <h1>{{ editing ? 'Edita tu perfil' : 'Cuéntanos qué buscas' }}</h1>
        <p class="muted">Con estos datos te avisamos apenas una empresa publique una vacante en tu zona que encaje contigo.</p>

        <form class="stack" #f="ngForm" (ngSubmit)="save(f)">
          <div class="grid-2">
            <div class="field">
              <label for="city">Ciudad / municipio</label>
              <select id="city" class="select" name="city" [ngModel]="p?.city" required>
                @for (c of cities; track c) { <option [value]="c">{{ c }}</option> }
              </select>
            </div>
            <div class="field">
              <label for="area">Área profesional</label>
              <select id="area" class="select" name="area" [ngModel]="p?.area" required>
                @for (a of areas; track a) { <option [value]="a">{{ a }}</option> }
              </select>
            </div>
          </div>
          <div class="field">
            <label for="headline">Cargo que buscas</label>
            <input id="headline" class="input" name="headline" [ngModel]="p?.headline" placeholder="Ej. Asistente administrativo" />
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="years">Años de experiencia</label>
              <input id="years" class="input" type="number" min="0" max="50" name="years" [ngModel]="p?.years ?? 0" required />
            </div>
            <div class="field">
              <label for="avail">Disponibilidad</label>
              <select id="avail" class="select" name="availability" [ngModel]="p?.availability ?? 'Inmediata'">
                <option>Inmediata</option><option>15 días</option><option>30 días</option>
              </select>
            </div>
          </div>
          <fieldset>
            <legend class="label">Modalidad preferida</legend>
            <div class="mods">
              @for (m of modalities; track m) {
                <label class="opt"><input type="radio" name="modality" [value]="m" [ngModel]="p?.modality ?? 'Presencial'" /> {{ m }}</label>
              }
            </div>
          </fieldset>
          @if (invalid) { <p class="error mb-0">Elige tu ciudad y tu área.</p> }
          <button class="btn btn-cta btn-block" type="submit"><app-icon name="bell" [size]="18" /> {{ editing ? 'Guardar cambios' : 'Activar mis alertas' }}</button>
        </form>
      </div>
    </div>
  `,
  styles: `
    .wrap { display: grid; place-items: center; padding-block: 40px; }
    .box { width: 100%; max-width: 560px; padding: 28px; }
    h1 { font-size: 1.75rem; margin: 12px 0 4px; }
    .mods { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .opt { justify-content: center; padding: 0 8px; font-size: .9375rem; }
  `,
})
export class Onboarding {
  private store = inject(Store);
  private router = inject(Router);
  cities = CITIES;
  areas = AREA_NAMES;
  modalities = MODALITIES;
  p =this.store.user()?.profile;
  editing = !!this.p;
  invalid = false;

  async save(f: NgForm) {
    this.invalid = !!f.invalid;
    if (f.invalid) return;
    const err = await this.store.saveProfile({ ...f.value, years: Number(f.value.years) });
    if (err) return this.store.notify(err, 'error');
    this.store.notify(this.editing ? 'Perfil actualizado.' : '¡Listo! Te avisaremos de vacantes en tu zona.');
    this.router.navigateByUrl('/panel');
  }
}
