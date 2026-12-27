import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AREA_NAMES, COUNTRIES } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { InstallButton } from '../shared/install';
import { EmptyState, JobCard, JobCardSkeleton, Score } from '../shared/ui';

const AREA_ICON: Record<string, string> = {
  'Administración y Finanzas': 'dollar', 'Ventas y Comercial': 'trending', 'Tecnología': 'zap',
  'Atención al Cliente': 'message', 'Salud': 'shield', 'Educación': 'award', 'Logística y Transporte': 'briefcase',
  'Gastronomía y Turismo': 'star', 'Construcción y Mantenimiento': 'building', 'Marketing y Diseño': 'sparkles',
};

@Component({
  selector: 'app-home',
  imports: [FormsModule, RouterLink, Icon, InstallButton, JobCard, JobCardSkeleton, Score, EmptyState],
  template: `
    <section class="hero">
      <div class="bg" aria-hidden="true"></div>
      <div class="container hero-inner">
        <span class="pill rise"><span class="dot"></span> Empleos reales en tu ciudad</span>
        <h1 class="rise" style="--i:1">Encuentra trabajo <span class="hl">cerca de ti</span>, con un CV que sí pasa los filtros</h1>
        <p class="lead rise" style="--i:2">Vacantes filtradas por ciudad y un auditor ATS que te dice qué corregir antes de postularte.</p>

        <form class="search rise" style="--i:3" (ngSubmit)="search()" role="search">
          <label class="field-i">
            <app-icon name="search" />
            <span class="sr-only">Cargo o palabra clave</span>
            <input class="input" name="q" [(ngModel)]="q" placeholder="Cargo o palabra clave" autocomplete="off" enterkeyhint="search" />
          </label>
          <label class="field-i">
            <app-icon name="pin" />
            <span class="sr-only">País</span>
            <select class="select" name="country" [(ngModel)]="country">
              <option value="">Todos los países</option>
              @for (c of countries; track c) { <option [value]="c">{{ c }}</option> }
            </select>
          </label>
          <button class="btn btn-cta btn-lg" type="submit"><app-icon name="search" [size]="18" /> Buscar empleo</button>
        </form>

        <app-install-button class="rise" style="--i:4" />

        <div class="popular rise" style="--i:4">
          <span class="small muted">Populares:</span>
          @for (p of popular; track p) {
            <a class="chip chip-gray" [routerLink]="['/empleos']" [queryParams]="{ q: p }">{{ p }}</a>
          }
        </div>

        <dl class="stats rise" style="--i:5">
          <div>
            <dt>vacantes activas</dt>
            <dd>@if (store.loading()) { <span class="sk num-sk"></span> } @else { {{ store.activeVacancies().length }} }</dd>
          </div>
          <div>
            <dt>ciudades</dt>
            <dd>@if (store.loading()) { <span class="sk num-sk"></span> } @else { {{ cityCount() }} }</dd>
          </div>
          <div><dt>rúbrica ATS</dt><dd>90 pts</dd></div>
        </dl>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="head">
          <div><p class="eyebrow">Por área</p><h2 class="mb-0">Explora por área</h2></div>
          <a routerLink="/empleos" class="more">Ver todas <app-icon name="arrowRight" [size]="18" /></a>
        </div>
        <div class="areas">
          @for (a of areas(); track a.name; let i = $index) {
            <a class="card card-link area rise" [style.--i]="i" [routerLink]="['/empleos']" [queryParams]="{ area: a.name }">
              <span class="ic"><app-icon [name]="a.icon" /></span>
              <span class="area-t">
                <b>{{ a.name }}</b>
                @if (store.loading()) { <span class="sk sk-line count-sk"></span> }
                @else { <span class="xs muted block">{{ a.count }} vacante{{ a.count === 1 ? '' : 's' }}</span> }
              </span>
            </a>
          }
        </div>
      </div>
    </section>

    <section class="section alt">
      <div class="container">
        <div class="head">
          <div><p class="eyebrow">Recién publicadas</p><h2 class="mb-0">Vacantes destacadas</h2></div>
          <a routerLink="/empleos" class="more">Ver todas <app-icon name="arrowRight" [size]="18" /></a>
        </div>
        @if (store.loading()) {
          <div class="grid-3" aria-busy="true" aria-label="Cargando vacantes">
            @for (s of skeletons; track s) { <app-job-card-skeleton /> }
          </div>
        } @else {
          <div class="grid-3">
            @for (v of featured(); track v.id; let i = $index) { <app-job-card class="rise" [style.--i]="i" [job]="v" /> }
          </div>
          @if (!featured().length) {
            <app-empty icon="briefcase" title="Aún no hay vacantes publicadas" text="Sé la primera empresa de tu ciudad en publicar. Es gratis.">
              <a routerLink="/registro" [queryParams]="{ rol: 'empresa' }" class="btn btn-primary">Publicar vacante gratis</a>
            </app-empty>
          }
        }
      </div>
    </section>

    <section class="section">
      <div class="container ats">
        <div class="reveal">
          <span class="chip chip-pro"><app-icon name="sparkles" [size]="14" /> Auditor ATS integrado</span>
          <h2>¿Tu CV pasa el filtro de los robots?</h2>
          <p class="muted lead-s">El 75% de los CV se descartan antes de que una persona los lea. Sube el tuyo (PDF o DOCX) y en segundos te damos un diagnóstico en 8 criterios.</p>
          <ul class="checks">
            @for (c of criteria; track c) { <li><span class="tick"><app-icon name="check" [size]="14" /></span> {{ c }}</li> }
          </ul>
          <a routerLink="/ats" class="btn btn-primary btn-lg">Evaluar mi CV gratis <app-icon name="arrowRight" [size]="18" /></a>
        </div>
        <div class="preview-wrap reveal" aria-hidden="true">
          <div class="card preview">
            <div class="pv-head">
              <app-score [score]="64" />
              <div><span class="chip chip-warn">Impacto medio</span><p class="pv-t">64 de 90 puntos</p><p class="xs muted mb-0">mi-cv.pdf · 1 pág.</p></div>
            </div>
            @for (r of previewRows; track r[0]; let i = $index) {
              <div class="pr"><span class="small">{{ r[0] }}</span><div class="bar"><span [style.width.%]="r[1]" [style.--i]="i" [class]="r[1] >= 75 ? 'good' : r[1] >= 50 ? 'mid' : 'low'"></span></div></div>
            }
          </div>
          <div class="float f1"><app-icon name="checkCircle" [size]="16" /> Contacto completo</div>
          <div class="float f2"><app-icon name="alert" [size]="16" /> Faltan palabras clave</div>
        </div>
      </div>
    </section>

    <section class="section alt">
      <div class="container">
        <div class="center head-c">
          <p class="eyebrow">En 3 pasos</p>
          <h2>Cómo funciona</h2>
        </div>
        <ol class="steps">
          @for (s of steps; track s.t; let i = $index) {
            <li class="card step reveal">
              <span class="ic big"><app-icon [name]="s.i" [size]="24" /></span>
              <span class="num">0{{ i + 1 }}</span>
              <h3>{{ s.t }}</h3>
              <p class="muted small mb-0">{{ s.d }}</p>
            </li>
          }
        </ol>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="biz reveal">
          <div class="biz-text">
            <span class="pill on-dark"><app-icon name="building" [size]="14" /> Para empresas</span>
            <h2>Contrata talento de tu zona en días, no semanas</h2>
            <p>Publica tu primera vacante gratis. Ordena postulantes por puntaje ATS, cambia su estado con un clic y coordina entrevistas por chat.</p>
          </div>
          <div class="biz-acts">
            <a routerLink="/registro" [queryParams]="{ rol: 'empresa' }" class="btn btn-lg btn-light">Publicar vacante gratis <app-icon name="arrowRight" [size]="18" /></a>
            <a routerLink="/planes" [queryParams]="{ para: 'empresas' }" class="btn btn-lg btn-glass">Ver planes</a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .hero { position: relative; overflow: hidden; padding: 48px 0 44px; border-bottom: 1px solid var(--border); background: var(--surface); }
    @media (min-width: 768px) { .hero { padding: 96px 0 72px; } }
    .bg { position: absolute; inset: 0; pointer-events: none;
      background:
        radial-gradient(60% 55% at 12% 0%, rgb(14 165 233 / .16), transparent 70%),
        radial-gradient(50% 50% at 95% 30%, rgb(34 197 94 / .12), transparent 70%),
        radial-gradient(40% 40% at 50% 110%, rgb(124 58 237 / .08), transparent 70%); }
    .bg::after { content: ''; position: absolute; inset: 0; opacity: .5;
      background-image: linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px);
      background-size: 44px 44px; mask-image: radial-gradient(70% 60% at 50% 30%, #000, transparent 75%); -webkit-mask-image: radial-gradient(70% 60% at 50% 30%, #000, transparent 75%); }
    .hero-inner { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 18px; }
    .pill { display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px 6px 10px; border-radius: 999px; font-size: .8125rem; font-weight: 700;
      color: var(--cta-tint-ink); background: var(--surface); border: 1px solid var(--cta-border); box-shadow: var(--shadow-sm); }
    .dot { position: relative; width: 8px; height: 8px; border-radius: 50%; background: #22c55e; }
    .dot::after { content: ''; position: absolute; inset: 0; border-radius: 50%; background: rgb(34 197 94 / .5); animation: ping 2s ease-out infinite; }
    @keyframes ping { 70%, 100% { transform: scale(3); opacity: 0; } }
    h1 { max-width: 19ch; margin: 0; }
    .hl { background: linear-gradient(100deg, var(--link), var(--cta-ink)); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .lead { font-size: clamp(1.0625rem, 2vw, 1.1875rem); color: var(--muted); max-width: 52ch; margin: 0; }
    .search { width: 100%; max-width: 780px; display: grid; gap: 8px; padding: 8px; margin-top: 10px;
      background: var(--surface-glass);
      border: 1px solid var(--border); border-radius: 20px; box-shadow: var(--shadow-lg); }
    @media (min-width: 768px) { .search { grid-template-columns: 1.4fr 1fr auto; } }
    .field-i .input, .field-i .select { min-height: 52px; border-color: transparent; background-color: var(--surface-2); }
    .field-i .input:focus, .field-i .select:focus { background-color: var(--surface); }
    .popular { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }
    .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 14px 0 0; width: 100%; max-width: 520px; }
    .stats div { display: flex; flex-direction: column-reverse; align-items: center; padding: 12px 8px; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-xs); }
    .stats dd { margin: 0; font-size: 1.5rem; font-weight: 800; color: var(--heading); letter-spacing: -0.02em; line-height: 1.25; min-height: 1.875rem; display: grid; place-items: center; font-variant-numeric: tabular-nums; }
    .stats dt { font-size: .8125rem; color: var(--muted); }
    .num-sk { width: 40px; height: 24px; }

    .head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px; margin-bottom: 24px; }
    .head .eyebrow, .head-c .eyebrow { margin: 0 0 6px; }
    .head-c { margin-bottom: 32px; }
    .more { display: inline-flex; align-items: center; gap: 4px; font-weight: 700; min-height: 44px; }
    .more app-icon { transition: transform .25s var(--ease-out); }
    .more:hover { text-decoration: none; } .more:hover app-icon { transform: translateX(3px); }
    .alt { background: var(--surface); border-block: 1px solid var(--border); }

    .areas { display: grid; gap: 10px; grid-template-columns: repeat(2, 1fr); }
    @media (max-width: 559px) { .area { flex-direction: column; align-items: flex-start; gap: 10px; padding: 14px; } .area b { font-size: .875rem; } }
    @media (min-width: 1024px) { .areas { grid-template-columns: repeat(5, 1fr); } }
    .area { display: flex; gap: 12px; align-items: center; padding: 14px 16px; }
    .area b { display: block; font-size: .9375rem; line-height: 1.3; }
    .area-t { min-width: 0; }
    .count-sk { width: 70px; margin-top: 6px; }
    .ic { width: 44px; height: 44px; border-radius: 12px; background: var(--tint); color: var(--link); display: grid; place-items: center; flex-shrink: 0;
      transition: transform .35s var(--ease-spring), background-color .2s, color .2s; }
    .area:hover .ic { transform: rotate(-6deg) scale(1.08); background: var(--primary); color: #fff; }

    .ats { display: grid; gap: 40px; align-items: center; }
    @media (min-width: 900px) { .ats { grid-template-columns: 1.05fr 1fr; gap: 72px; } }
    .ats h2 { margin-top: 14px; }
    .lead-s { font-size: 1.0625rem; }
    .checks { list-style: none; padding: 0; margin: 0 0 28px; display: grid; gap: 10px; }
    @media (min-width: 560px) { .checks { grid-template-columns: 1fr 1fr; } }
    .checks li { display: flex; gap: 10px; align-items: center; font-size: .9375rem; font-weight: 500; }
    .preview-wrap { position: relative; padding: 16px 8px; }
    .preview-wrap::before { content: ''; position: absolute; inset: -6% -10%; opacity: .55;
      background: radial-gradient(closest-side at 35% 40%, rgb(14 165 233 / .5), transparent), radial-gradient(closest-side at 70% 65%, rgb(124 58 237 / .4), transparent); }
    .preview { position: relative; display: flex; flex-direction: column; gap: 14px; padding: 24px; box-shadow: var(--shadow-lg); border-radius: var(--radius-lg); }
    .pv-head { display: flex; align-items: center; gap: 20px; margin-bottom: 6px; }
    .pv-head app-score { --s: 104px; }
    .pv-t { margin: 8px 0 2px; font-weight: 800; font-size: 1.25rem; color: var(--heading); }
    .pr { display: grid; grid-template-columns: 1fr 1.3fr; gap: 12px; align-items: center; }
    .float { position: absolute; display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border-radius: 12px; font-size: .8125rem; font-weight: 700;
      background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-md); animation: bob 5s ease-in-out infinite; }
    .f1 { top: -4px; right: 4px; color: var(--cta-ink); }
    .f2 { bottom: -6px; left: 0; color: var(--warn-ink); animation-delay: -2.5s; }
    @media (max-width: 480px) { .float { display: none; } }

    .steps { list-style: none; padding: 0; margin: 0; display: grid; gap: 16px; counter-reset: s; }
    @media (min-width: 768px) { .steps { grid-template-columns: repeat(3, 1fr); gap: 20px; } }
    .step { position: relative; display: flex; flex-direction: column; gap: 10px; padding: 24px; }
    .step h3 { margin: 6px 0 0; }
    .ic.big { width: 52px; height: 52px; border-radius: 16px; background: linear-gradient(140deg, var(--tint), transparent); border: 1px solid var(--tint-border); }
    .num { position: absolute; top: 18px; right: 22px; font-size: 2.5rem; font-weight: 800; letter-spacing: -0.04em; line-height: 1;
      background: linear-gradient(180deg, var(--tint-border), transparent); -webkit-background-clip: text; background-clip: text; color: transparent; }

    .biz { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 24px; padding: 32px 24px; border-radius: var(--radius-lg); color: #e0f2fe;
      background: radial-gradient(80% 120% at 100% 0%, rgb(34 197 94 / .35), transparent 60%), linear-gradient(135deg, #075985, #0b2e4a 70%);
      box-shadow: var(--shadow-lg); }
    .biz::after { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .18;
      background-image: radial-gradient(rgb(255 255 255 / .6) 1px, transparent 1px); background-size: 18px 18px;
      mask-image: linear-gradient(90deg, transparent 40%, #000); -webkit-mask-image: linear-gradient(90deg, transparent 40%, #000); }
    @media (min-width: 900px) { .biz { flex-direction: row; align-items: center; justify-content: space-between; padding: 48px; } .biz-text { max-width: 58ch; } }
    .biz-text, .biz-acts { position: relative; z-index: 1; }
    .biz h2 { color: #fff; margin: 14px 0 10px; }
    .biz p { margin: 0; color: #cfe8f7; }
    .pill.on-dark { color: #fff; background: rgb(255 255 255 / .12); border-color: rgb(255 255 255 / .2); box-shadow: none; }
    .biz-acts { display: flex; flex-wrap: wrap; gap: 10px; }
    @media (max-width: 480px) { .biz-acts .btn { width: 100%; } }
  `,
})
export class Home {
  store = inject(Store);
  private router = inject(Router);
  countries = COUNTRIES;
  q = '';
  country = this.store.user()?.profile?.country ?? '';
  popular = ['Ventas', 'Cajero', 'Farmacia', 'Chofer', 'Angular'];
  skeletons = [0, 1, 2, 3, 4, 5];
  criteria = ['Datos de contacto', 'Estructura legible', 'Perfil profesional', 'Experiencia y logros', 'Formación', 'Habilidades', 'Palabras clave', 'Legibilidad'];
  previewRows: [string, number][] = [['Contacto', 100], ['Estructura', 60], ['Experiencia', 40], ['Palabras clave', 30]];
  steps = [
    { i: 'user', t: 'Crea tu cuenta en 1 minuto', d: 'Solo nombre, correo y teléfono. Luego dinos tu ciudad y área para enviarte alertas.' },
    { i: 'file', t: 'Audita tu CV', d: 'Recibe tu puntaje ATS y qué corregir. Si es bajo, te ayudamos a optimizarlo.' },
    { i: 'send', t: 'Postúlate y sigue el proceso', d: 'Ve en tiempo real si tu CV fue visto, si estás en revisión o te llaman a entrevista.' },
  ];

  cityCount = computed(() => new Set(this.store.activeVacancies().map((v) => v.city)).size);
  featured = computed(() => this.store.activeVacancies().slice(0, 6));
  areas = computed(() => {
    const vs = this.store.activeVacancies();
    return AREA_NAMES.map((name) => ({ name, icon: AREA_ICON[name], count: vs.filter((v) => v.area === name).length }));
  });

  search() {
    this.router.navigate(['/empleos'], { queryParams: { q: this.q || null, country: this.country || null } });
  }
}
