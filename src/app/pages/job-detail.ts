import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CONFIG } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { initials, salary, scoreTone, timeAgo } from '../shared/ui';

@Component({
  selector: 'app-job-detail',
  imports: [FormsModule, RouterLink, Icon],
  template: `
    <div class="container">
      @if (job(); as v) {
        <a routerLink="/empleos" class="back row"><app-icon name="chevronLeft" [size]="18" /> Volver a empleos</a>
        <div class="layout">
          <article class="card main">
            <div class="row">
              <span class="avatar lg">{{ initials(v.companyName) }}</span>
              <div>
                <h1>{{ v.title }}</h1>
                <p class="muted mb-0 row company">{{ v.companyName }}
                  @if (verified()) { <span class="chip chip-green"><app-icon name="shield" [size]="14" /> Empresa verificada</span> }
                </p>
              </div>
            </div>
            <div class="row meta">
              <span class="chip chip-gray"><app-icon name="pin" [size]="14" /> {{ v.city }}</span>
              <span class="chip chip-gray"><app-icon name="briefcase" [size]="14" /> {{ v.modality }}</span>
              <span class="chip chip-gray"><app-icon name="clock" [size]="14" /> Publicada {{ timeAgo(v.createdAt) }}</span>
              @if (v.featured) { <span class="chip chip-warn"><app-icon name="star" [size]="14" /> Destacada</span> }
            </div>
            <p class="salary">{{ salary(v) }}</p>
            <h3>Descripción</h3>
            <p>{{ v.description }}</p>
            <h3>Requisitos clave</h3>
            <ul class="req">
              @for (r of v.requirements; track r) { <li><app-icon name="check" [size]="18" /> {{ r }}</li> }
            </ul>
          </article>

          <aside class="card side">
            @if (existing(); as a) {
              <div class="alert alert-ok"><app-icon name="checkCircle" /><div><b>Ya te postulaste.</b><br /><span class="small">Sigue el estado desde tu panel.</span></div></div>
              <a routerLink="/panel" class="btn btn-primary btn-block">Ver mi postulación</a>
            } @else if (!store.user()) {
              <h3>Postúlate a esta vacante</h3>
              <p class="small muted">Crea tu cuenta gratis en 1 minuto para postularte y seguir el proceso.</p>
              <a routerLink="/registro" class="btn btn-cta btn-block">Crear cuenta y postularme</a>
              <a routerLink="/entrar" class="btn btn-ghost btn-block">Ya tengo cuenta</a>
            } @else if (store.user()!.role !== 'candidato') {
              <p class="small muted mb-0">Estás viendo esta vacante como empresa.</p>
            } @else {
              <h3>Postúlate</h3>
              @let u = store.user()!;
              @if (u.ats) {
                <div [class]="'ats-mini ' + tone(u.ats.total)">
                  <span>Tu puntaje ATS</span><b>{{ u.ats.total }}/90</b>
                </div>
                @if (u.ats.total < threshold) {
                  <p class="xs muted">Las empresas ordenan por puntaje. <a routerLink="/ats">Mejora tu CV</a> antes de postularte.</p>
                }
              } @else {
                <div class="alert alert-info small"><app-icon name="file" [size]="18" /><span>Aún no tienes puntaje ATS. <a routerLink="/ats">Evalúa tu CV</a> para destacar ante la empresa.</span></div>
              }

              <form class="stack form" (ngSubmit)="apply()">
                @for (q of v.questions; track q; let i = $index) {
                  <fieldset>
                    <legend class="label">{{ q }}</legend>
                    <div class="row">
                      @for (o of ['Sí', 'No']; track o) {
                        <label class="opt"><input type="radio" [name]="'q' + i" [value]="o" [(ngModel)]="answers[i]" required /> {{ o }}</label>
                      }
                    </div>
                  </fieldset>
                }
                @if (error()) { <p class="error mb-0">{{ error() }}</p> }
                <button class="btn btn-cta btn-block" type="submit" [disabled]="!answered() || sending()">
                  <app-icon name="send" [size]="18" /> Enviar postulación
                </button>
                <p class="xs muted center mb-0">
                  @if (store.isPro()) { Postulaciones ilimitadas (Pro) }
                  @else { Te quedan {{ store.applicationsLeft() }} de {{ store.applicationLimit() }} postulaciones este mes }
                </p>
              </form>
            }
          </aside>
        </div>
      } @else {
        <div class="card empty" style="margin-top:32px">
          <app-icon name="briefcase" [size]="40" />
          <p><b>Esta vacante ya no está disponible.</b></p>
          <a routerLink="/empleos" class="btn btn-primary">Ver otras vacantes</a>
        </div>
      }
    </div>
  `,
  styles: `
    .back { margin: 24px 0 16px; gap: 4px; font-weight: 600; display: inline-flex; }
    .layout { display: grid; gap: 20px; align-items: start; }
    @media (min-width: 900px) { .layout { grid-template-columns: 1fr 360px; } .side { position: sticky; top: 84px; } }
    .main { padding: 24px; }
    h1 { font-size: clamp(1.5rem, 3vw, 2rem); margin: 0 0 4px; }
    .company { gap: 8px; }
    .meta { margin: 20px 0 8px; gap: 8px; }
    .salary { font-size: 1.25rem; font-weight: 700; color: var(--cta-700); }
    h3 { margin-top: 24px; }
    .req { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
    .req li { display: flex; gap: 8px; align-items: flex-start; }
    .req app-icon { color: var(--cta); margin-top: 3px; }
    .side { display: flex; flex-direction: column; gap: 12px; }
    .side h3 { margin: 0; }
    .ats-mini { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-radius: 10px; background: var(--cta-50); color: var(--cta-700); font-weight: 600; }
    .ats-mini.mid { background: var(--warn-50); color: var(--warn); }
    .ats-mini.low { background: var(--danger-50); color: var(--danger); }
    .ats-mini b { font-size: 1.25rem; }
    .form { gap: 14px; }
  `,
})
export class JobDetail {
  store = inject(Store);
  private router = inject(Router);
  id = input.required<string>();
  threshold = CONFIG.atsThreshold;
  initials = initials;
  salary = salary;
  timeAgo = timeAgo;
  tone = scoreTone;
  answers: string[] = [];
  error = signal('');
  sending = signal(false);

  job = computed(() => this.store.activeVacancies().find((v) => v.id === this.id()));
  verified = computed(() => this.store.userById(this.job()?.companyId ?? '')?.company?.verified);
  existing = computed(() => this.store.myApplications().find((a) => a.vacancyId === this.id()));

  answered() {
    return (this.job()?.questions ?? []).every((_, i) => this.answers[i]);
  }

  async apply() {
    this.sending.set(true);
    const err = await this.store.apply(this.id(), this.answers);
    this.sending.set(false);
    if (err) return this.error.set(err);
    this.store.notify('¡Postulación enviada! Te avisaremos cuando la empresa vea tu CV.');
    this.router.navigateByUrl('/panel');
  }
}
