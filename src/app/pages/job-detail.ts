import { Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { CONFIG } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { Avatar, EmptyState, placeLabel, salary, scoreTone, timeAgo, smoothScroll, waLink } from '../shared/ui';

@Component({
  selector: 'app-job-detail',
  imports: [FormsModule, RouterLink, Icon, Avatar, EmptyState],
  template: `
    <div class="container">
      <a routerLink="/empleos" class="back"><app-icon name="chevronLeft" [size]="18" /> Volver a empleos</a>
      @if (store.loading()) {
        <div class="layout" aria-busy="true" aria-label="Cargando vacante">
          <div class="card main">
            <div class="head"><span class="sk logo-sk"></span><div class="grow"><span class="sk sk-title" style="width:70%"></span><span class="sk sk-line" style="width:40%;margin-top:10px"></span></div></div>
            <div class="meta"><span class="sk sk-pill"></span><span class="sk sk-pill"></span><span class="sk sk-pill" style="width:140px"></span></div>
            <span class="sk sk-title" style="width:180px;height:28px"></span>
            <div class="sk-block">
              @for (w of [100, 96, 92, 60]; track $index) { <span class="sk sk-line" [style.width.%]="w"></span> }
            </div>
            <div class="sk-block">
              @for (w of [70, 55, 64]; track $index) { <span class="sk sk-line" [style.width.%]="w"></span> }
            </div>
          </div>
          <aside class="card side"><span class="sk sk-title" style="width:50%"></span><span class="sk" style="height:48px;border-radius:12px"></span><span class="sk" style="height:48px;border-radius:12px"></span></aside>
        </div>
      } @else if (job(); as v) {
        <div class="layout">
          <article class="card main fade">
            <div class="banner" aria-hidden="true"></div>
            <div class="head">
              <app-avatar class="lg" [name]="v.companyName" [src]="v.companyAvatar" style="view-transition-name: logo" />
              <div class="grow">
                <h1>{{ v.title }}</h1>
                <p class="company">{{ v.companyName }}
                  @if (verified()) { <span class="chip chip-green"><app-icon name="shield" [size]="14" /> Empresa verificada</span> }
                </p>
              </div>
            </div>
            <div class="meta">
              <span class="chip chip-gray"><app-icon name="pin" [size]="14" /> {{ place(v) }}{{ v.region && v.region !== v.city ? ' · ' + v.region : '' }}</span>
              <span class="chip chip-gray"><app-icon name="briefcase" [size]="14" /> {{ v.modality }}</span>
              <span class="chip chip-gray"><app-icon name="clock" [size]="14" /> Publicada {{ timeAgo(v.createdAt) }}</span>
              @if (v.featured) { <span class="chip chip-warn"><app-icon name="star" [size]="14" /> Destacada</span> }
            </div>
            <div class="salary"><span class="xs muted">Salario</span><b>{{ salary(v) }}</b></div>
            <a [href]="shareLink()" target="_blank" rel="noopener" class="btn btn-ghost btn-sm share"><app-icon name="send" [size]="16" /> Compartir por WhatsApp</a>
            <section>
              <h2 class="h">Descripción</h2>
              <p class="desc">{{ v.description }}</p>
            </section>
            <section>
              <h2 class="h">Requisitos clave</h2>
              <ul class="req">
                @for (r of v.requirements; track r; let i = $index) { <li class="rise" [style.--i]="i"><span class="tick"><app-icon name="check" [size]="14" /></span> {{ r }}</li> }
              </ul>
            </section>
          </article>

          @if (showMobileCta()) {
            <div class="mbar">
              <div class="mbar-in">
                <span class="mb-t"><b>{{ salary(v) }}</b><span class="xs muted">{{ place(v) }} · {{ v.modality }}</span></span>
                <button class="btn btn-cta" (click)="toApply()"><app-icon name="send" [size]="18" /> Postularme</button>
              </div>
            </div>
          }

          <aside class="card side fade" id="postular" #applyCard>
            @if (existing(); as a) {
              <div class="done-ic" aria-hidden="true"><app-icon name="checkCircle" [size]="28" /></div>
              <h3>Ya te postulaste</h3>
              <p class="small muted mb-0">Sigue el estado de tu postulación desde tu panel. Te avisamos con cada cambio.</p>
              <a routerLink="/panel" class="btn btn-primary btn-block">Ver mi postulación <app-icon name="arrowRight" [size]="18" /></a>
            } @else if (!store.user()) {
              <h3>Postúlate a esta vacante</h3>
              <p class="small muted mb-0">Crea tu cuenta gratis en 1 minuto para postularte y seguir el proceso en tiempo real.</p>
              <a routerLink="/registro" class="btn btn-cta btn-block btn-lg">Crear cuenta y postularme</a>
              <a routerLink="/entrar" class="btn btn-ghost btn-block">Ya tengo cuenta</a>
            } @else if (store.user()!.role !== 'candidato') {
              <div class="done-ic muted-ic" aria-hidden="true"><app-icon name="building" [size]="26" /></div>
              <p class="small muted mb-0">Estás viendo esta vacante como empresa.</p>
            } @else {
              <h3>Postúlate</h3>
              @let u = store.user()!;
              @if (u.ats) {
                <div [class]="'ats-mini ' + tone(u.ats.total)">
                  <span><app-icon name="sparkles" [size]="16" /> Tu puntaje ATS</span><b>{{ u.ats.total }}<small>/90</small></b>
                </div>
                @if (u.ats.total < threshold) {
                  <p class="xs muted mb-0">Las empresas ordenan por puntaje. <a routerLink="/ats">Mejora tu CV</a> antes de postularte.</p>
                }
              } @else {
                <div class="alert alert-info small"><app-icon name="file" [size]="18" /><span>Aún no tienes puntaje ATS. <a routerLink="/ats">Evalúa tu CV</a> para destacar ante la empresa.</span></div>
              }

              <form class="stack form" (ngSubmit)="apply()">
                @for (q of v.questions; track q; let i = $index) {
                  <fieldset>
                    <legend class="label">{{ q }}</legend>
                    <div class="yn">
                      @for (o of ['Sí', 'No']; track o) {
                        <label class="opt"><input type="radio" [name]="'q' + i" [value]="o" [(ngModel)]="answers[i]" required /> {{ o }}</label>
                      }
                    </div>
                  </fieldset>
                }
                @if (error()) { <p class="error mb-0" role="alert">{{ error() }}</p> }
                <button class="btn btn-cta btn-block btn-lg" type="submit" [class.loading]="sending()" [disabled]="!answered() || sending()">
                  <app-icon name="send" [size]="18" /> Enviar postulación
                </button>
                <p class="xs muted center mb-0">
                  @if (store.isPro()) { Postulaciones ilimitadas (Pro) }
                  @else { Te quedan <b>{{ store.applicationsLeft() }}</b> de {{ store.applicationLimit() }} postulaciones este mes }
                </p>
              </form>
            }
          </aside>
        </div>
      } @else {
        <app-empty class="gone" icon="briefcase" title="Esta vacante ya no está disponible" text="Puede que la empresa la haya cerrado o que haya vencido. Hay más esperándote.">
          <a routerLink="/empleos" class="btn btn-primary">Ver otras vacantes <app-icon name="arrowRight" [size]="18" /></a>
        </app-empty>
      }
    </div>
  `,
  styles: `
    .layout { display: grid; gap: 20px; align-items: start; }
    @media (min-width: 900px) { .layout { grid-template-columns: 1fr 360px; gap: 24px; } .side { position: sticky; top: 88px; } }
    .main { position: relative; overflow: hidden; padding: 24px; display: flex; flex-direction: column; gap: 18px; }
    @media (min-width: 768px) { .main { padding: 32px; } }
    .banner { position: absolute; inset: 0 0 auto; height: 88px; background: linear-gradient(120deg, var(--tint), transparent 70%), radial-gradient(60% 100% at 100% 0, var(--cta-tint), transparent); }
    .head { position: relative; display: flex; gap: 16px; align-items: center; }
    .logo-sk { width: 64px; height: 64px; border-radius: 18px; flex-shrink: 0; }
    .share { align-self: flex-start; }
    app-avatar.lg { box-shadow: 0 0 0 4px var(--surface), var(--shadow-md); }
    h1 { font-size: clamp(1.5rem, 3.4vw, 2.125rem); margin: 0 0 6px; overflow-wrap: anywhere; }
    .company { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; color: var(--muted); font-weight: 600; }
    .meta { display: flex; flex-wrap: wrap; gap: 8px; }
    .salary { display: flex; flex-direction: column; padding: 14px 16px; border-radius: 14px; background: var(--cta-tint); border: 1px solid var(--cta-border); width: fit-content; max-width: 100%; }
    .salary b { font-size: 1.375rem; color: var(--cta-tint-ink); letter-spacing: -0.02em; }
    .h { font-size: 1.125rem; margin: 6px 0 10px; }
    .desc { margin: 0; white-space: pre-line; line-height: 1.7; }
    .req { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
    .req li { display: flex; gap: 10px; align-items: flex-start; }
    .sk-block { display: grid; gap: 10px; }
    .side { display: flex; flex-direction: column; gap: 14px; padding: 24px; box-shadow: var(--shadow-md); }
    .side h3 { margin: 0; font-size: 1.25rem; }
    .done-ic { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; background: var(--cta-tint); color: var(--cta-ink); animation: pop .5s var(--ease-spring) both; }
    .muted-ic { background: var(--surface-2); color: var(--muted); }
    .ats-mini { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 12px 14px; border-radius: 12px; background: var(--cta-tint); color: var(--cta-tint-ink); font-weight: 700; }
    .ats-mini span { display: inline-flex; align-items: center; gap: 6px; }
    .ats-mini.mid { background: var(--warn-tint); color: var(--warn-tint-ink); }
    .ats-mini.low { background: var(--danger-tint); color: var(--danger-ink); }
    .ats-mini b { font-size: 1.375rem; } .ats-mini small { font-size: .8125rem; opacity: .8; }
    .form { gap: 16px; }
    .yn { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .yn .opt { justify-content: center; }
    .mbar { position: sticky; bottom: 0; z-index: 4; margin: 0 -16px; padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
      background: var(--surface-glass); border-top: 1px solid var(--border); }
    .mbar-in { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .mb-t { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
    .mb-t b { color: var(--cta-ink); font-size: .9375rem; }
    @media (min-width: 768px) { .mbar { margin: 0 -24px; padding-inline: 24px; } }
    @media (min-width: 900px) { .mbar { display: none; } }
    .gone { margin-top: 16px; }
  `,
})
export class JobDetail {
  store = inject(Store);
  private router = inject(Router);
  private title = inject(Title);
  id = input.required<string>();
  threshold = CONFIG.atsThreshold;
  place = placeLabel;
  salary = salary;
  timeAgo = timeAgo;
  tone = scoreTone;
  answers: string[] = [];
  error = signal('');
  sending = signal(false);

  job = computed(() => this.store.activeVacancies().find((v) => v.id === this.id()));
  shareLink = computed(() => {
    const v = this.job();
    return v ? waLink(`${v.title} en ${placeLabel(v)} (${salary(v)}). Postúlate aquí: ${new URL(`empleos/${v.id}`, document.baseURI)}`) : '';
  });
  verified = computed(() => this.store.userById(this.job()?.companyId ?? '')?.company?.verified);
  existing = computed(() => this.store.myApplications().find((a) => a.vacancyId === this.id()));
  /** En móvil el formulario queda abajo: barra fija con el CTA para quien aún puede postularse. */
  private applyCard = viewChild<ElementRef<HTMLElement>>('applyCard');
  /** La barra sobra cuando la tarjeta de postulación ya está en pantalla. */
  private cardVisible = signal(false);
  showMobileCta = computed(
    () => !this.cardVisible() && !this.existing() && (!this.store.user() || this.store.user()!.role === 'candidato'),
  );

  constructor() {
    effect(() => {
      const v = this.job();
      this.title.setTitle(v ? `${v.title} en ${placeLabel(v)} · Talento Local` : 'Vacante · Talento Local');
    });
    effect((onCleanup) => {
      const el = this.applyCard()?.nativeElement;
      if (!el) return;
      const io = new IntersectionObserver(([e]) => this.cardVisible.set(e.isIntersecting));
      io.observe(el);
      onCleanup(() => io.disconnect());
    });
  }

  answered() {
    return (this.job()?.questions ?? []).every((_, i) => this.answers[i]);
  }

  toApply() {
    const el = document.getElementById('postular');
    if (el) smoothScroll(el);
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
