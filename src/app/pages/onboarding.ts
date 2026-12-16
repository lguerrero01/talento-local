import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { AREA_NAMES, CITIES, MODALITIES } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-onboarding',
  imports: [FormsModule, Icon],
  template: `
    <div class="container form-wrap">
      <div class="card box rise">
        @if (!editing) {
          <div class="progress-steps" aria-hidden="true"><span class="on"></span><span class="on fill-in"></span></div>
          <p class="eyebrow mb-0">Paso 2 de 2 · Perfil y match local</p>
        } @else {
          <p class="eyebrow mb-0">Mi perfil</p>
        }
        <div class="title">
          <span class="t-ic" aria-hidden="true"><app-icon [name]="editing ? 'user' : 'bell'" [size]="22" /></span>
          <h1>{{ editing ? 'Edita tu perfil' : 'Cuéntanos qué buscas' }}</h1>
        </div>
        <p class="muted mb-0">Con estos datos te avisamos apenas una empresa publique una vacante en tu zona que encaje contigo.</p>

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
              <input id="years" class="input" type="number" inputmode="numeric" min="0" max="50" name="years" [ngModel]="p?.years ?? 0" required />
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
          @if (invalid) { <p class="error mb-0" role="alert">Elige tu ciudad y tu área.</p> }
          <button class="btn btn-cta btn-block btn-lg" type="submit" [class.loading]="saving()" [disabled]="saving()"><app-icon name="bell" [size]="18" /> {{ editing ? 'Guardar cambios' : 'Activar mis alertas' }}</button>
        </form>
      </div>
    </div>
  `,
  styles: `
    .box { width: 100%; max-width: 580px; padding: 28px 22px; display: flex; flex-direction: column; gap: 12px; box-shadow: var(--shadow-lg); border-radius: var(--radius-lg); }
    @media (min-width: 768px) { .box { padding: 40px; } }
    .progress-steps { margin-bottom: 4px; }
    .progress-steps .fill-in { transform-origin: left; animation: grow .8s var(--ease-out) .2s both; }
    .title { display: flex; align-items: center; gap: 12px; margin-top: 4px; }
    .t-ic { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: var(--tint); color: var(--link); flex-shrink: 0; }
    h1 { font-size: clamp(1.5rem, 4vw, 1.875rem); margin: 0; }
    form { margin-top: 8px; }
    .mods { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .opt { position: relative; justify-content: center; padding: 0 6px; font-size: .9375rem; gap: 6px; }
    @media (max-width: 380px) { .opt input { position: absolute; opacity: 0; width: 1px; height: 1px; } }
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
  saving = signal(false);

  async save(f: NgForm) {
    this.invalid = !!f.invalid;
    if (f.invalid) return;
    this.saving.set(true);
    const err = await this.store.saveProfile({ ...f.value, years: Number(f.value.years) });
    this.saving.set(false);
    if (err) return this.store.notify(err, 'error');
    this.store.notify(this.editing ? 'Perfil actualizado.' : '¡Listo! Te avisaremos de vacantes en tu zona.');
    this.router.navigateByUrl('/panel');
  }
}
