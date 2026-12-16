import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AREA_NAMES, CITIES } from '../core/config';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { JobCard, Score } from '../shared/ui';

const AREA_ICON: Record<string, string> = {
  'Administración y Finanzas': 'dollar', 'Ventas y Comercial': 'trending', 'Tecnología': 'zap',
  'Atención al Cliente': 'message', 'Salud': 'shield', 'Educación': 'award', 'Logística y Transporte': 'briefcase',
  'Gastronomía y Turismo': 'star', 'Construcción y Mantenimiento': 'building', 'Marketing y Diseño': 'sparkles',
};

@Component({
  selector: 'app-home',
  imports: [FormsModule, RouterLink, Icon, JobCard, Score],
  template: `
    <section class="hero">
      <div class="container hero-inner">
        <span class="chip chip-green"><app-icon name="pin" [size]="14" /> Empleos reales en tu ciudad</span>
        <h1>Encuentra trabajo <span class="hl">cerca de ti</span>, con un CV que sí pasa los filtros</h1>
        <p class="lead">Vacantes filtradas por ciudad y un auditor ATS que te dice qué corregir antes de postularte.</p>

        <form class="search" (ngSubmit)="search()" role="search">
          <label class="field-i">
            <app-icon name="search" />
            <span class="sr-only">Cargo o palabra clave</span>
            <input class="input" name="q" [(ngModel)]="q" placeholder="Cargo o palabra clave" autocomplete="off" />
          </label>
          <label class="field-i">
            <app-icon name="pin" />
            <span class="sr-only">Ciudad</span>
            <select class="select" name="city" [(ngModel)]="city">
              <option value="">Todas las ciudades</option>
              @for (c of cities; track c) { <option [value]="c">{{ c }}</option> }
            </select>
          </label>
          <button class="btn btn-cta" type="submit">Buscar empleo</button>
        </form>

        <div class="row popular small">
          <span class="muted">Populares:</span>
          @for (p of popular; track p) {
            <a class="chip chip-gray" [routerLink]="['/empleos']" [queryParams]="{ q: p }">{{ p }}</a>
          }
        </div>

        <div class="stats">
          <div><b>{{ store.activeVacancies().length }}</b><span>vacantes activas</span></div>
          <div><b>{{ cityCount() }}</b><span>ciudades</span></div>
          <div><b>90 pts</b><span>rúbrica ATS</span></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="row between head">
          <h2 class="mb-0">Explora por área</h2>
          <a routerLink="/empleos" class="row link">Ver todas <app-icon name="arrowRight" [size]="18" /></a>
        </div>
        <div class="areas">
          @for (a of areas(); track a.name) {
            <a class="card card-link area" [routerLink]="['/empleos']" [queryParams]="{ area: a.name }">
              <span class="ic"><app-icon [name]="a.icon" /></span>
              <span><b>{{ a.name }}</b><span class="xs muted block">{{ a.count }} vacante{{ a.count === 1 ? '' : 's' }}</span></span>
            </a>
          }
        </div>
      </div>
    </section>

    <section class="section alt">
      <div class="container">
        <div class="row between head">
          <h2 class="mb-0">Vacantes destacadas</h2>
          <a routerLink="/empleos" class="row link">Ver todas <app-icon name="arrowRight" [size]="18" /></a>
        </div>
        <div class="grid-3">
          @for (v of featured(); track v.id) { <app-job-card [job]="v" /> }
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container ats">
        <div>
          <span class="chip chip-pro"><app-icon name="sparkles" [size]="14" /> Auditor ATS integrado</span>
          <h2>¿Tu CV pasa el filtro de los robots?</h2>
          <p class="muted">El 75% de los CV se descartan antes de que una persona los lea. Sube el tuyo (PDF o DOCX) y en segundos te damos un diagnóstico en 8 criterios.</p>
          <ul class="checks">
            @for (c of criteria; track c) { <li><app-icon name="checkCircle" [size]="18" /> {{ c }}</li> }
          </ul>
          <a routerLink="/ats" class="btn btn-primary">Evaluar mi CV gratis <app-icon name="arrowRight" [size]="18" /></a>
        </div>
        <div class="card preview" aria-hidden="true">
          <div class="row"><app-score [score]="52" /><div><b>52 / 90</b><p class="small muted mb-0">Impacto medio</p></div></div>
          @for (r of previewRows; track r[0]) {
            <div class="pr"><span class="small">{{ r[0] }}</span><div class="bar"><span [style.width.%]="r[1]"></span></div></div>
          }
        </div>
      </div>
    </section>

    <section class="section alt">
      <div class="container">
        <h2 class="center">Cómo funciona</h2>
        <div class="grid-3 steps">
          @for (s of steps; track s.t; let i = $index) {
            <div class="card step">
              <span class="num">{{ i + 1 }}</span>
              <app-icon [name]="s.i" [size]="28" />
              <h3>{{ s.t }}</h3>
              <p class="muted small mb-0">{{ s.d }}</p>
            </div>
          }
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="card biz">
          <div>
            <span class="chip"><app-icon name="building" [size]="14" /> Para empresas</span>
            <h2>Contrata talento de tu zona en días, no semanas</h2>
            <p class="muted">Publica tu primera vacante gratis. Ordena postulantes por puntaje ATS, cambia su estado con un clic y coordina entrevistas por chat.</p>
          </div>
          <div class="row">
            <a routerLink="/registro" [queryParams]="{ rol: 'empresa' }" class="btn btn-primary">Publicar vacante gratis</a>
            <a routerLink="/planes" class="btn btn-outline">Ver planes</a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .hero { background: #fff; border-bottom: 1px solid var(--border); padding: 48px 0 40px; }
    @media (min-width: 768px) { .hero { padding: 80px 0 64px; } }
    .hero-inner { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 16px; }
    h1 { max-width: 20ch; margin: 0; }
    .hl { color: var(--primary); }
    .lead { font-size: 1.125rem; color: var(--muted); max-width: 52ch; margin: 0; }
    .search { width: 100%; max-width: 760px; display: grid; gap: 8px; padding: 8px; background: var(--bg); border: 1.5px solid var(--border-strong); border-radius: 14px; margin-top: 8px; }
    @media (min-width: 768px) { .search { grid-template-columns: 1.4fr 1fr auto; } }
    .field-i { position: relative; display: block; }
    .field-i app-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
    .field-i .input, .field-i .select { padding-left: 40px; border-color: transparent; }
    .search .btn { min-height: 48px; }
    .popular { justify-content: center; }
    .popular .chip { text-decoration: none; }
    .popular .chip:hover { background: var(--primary-50); color: var(--primary); }
    .stats { display: flex; gap: 32px; margin-top: 16px; flex-wrap: wrap; justify-content: center; }
    .stats div { display: flex; flex-direction: column; }
    .stats b { font-size: 1.5rem; color: var(--heading); }
    .stats span { font-size: .875rem; color: var(--muted); }
    .head { margin-bottom: 20px; }
    .link { gap: 4px; font-weight: 600; }
    .alt { background: #fff; border-block: 1px solid var(--border); }
    .areas { display: grid; gap: 12px; grid-template-columns: 1fr; }
    @media (min-width: 640px) { .areas { grid-template-columns: repeat(2, 1fr); } }
    @media (min-width: 1024px) { .areas { grid-template-columns: repeat(5, 1fr); } }
    .area { display: flex; gap: 12px; align-items: center; padding: 16px; }
    .area b { display: block; font-size: .9375rem; line-height: 1.3; }
    .ic { width: 44px; height: 44px; border-radius: 10px; background: var(--primary-50); color: var(--primary); display: grid; place-items: center; flex-shrink: 0; }
    .ats { display: grid; gap: 32px; align-items: center; }
    @media (min-width: 900px) { .ats { grid-template-columns: 1.1fr 1fr; gap: 64px; } }
    .checks { list-style: none; padding: 0; margin: 0 0 24px; display: grid; gap: 8px; }
    @media (min-width: 640px) { .checks { grid-template-columns: 1fr 1fr; } }
    .checks li { display: flex; gap: 8px; align-items: center; font-size: .9375rem; }
    .checks app-icon { color: var(--cta); }
    .preview { display: flex; flex-direction: column; gap: 14px; padding: 24px; }
    .preview .row { gap: 20px; margin-bottom: 8px; }
    .preview app-score { --s: 96px; }
    .pr { display: grid; grid-template-columns: 1fr 1.2fr; gap: 12px; align-items: center; }
    .steps { margin-top: 24px; }
    .step { position: relative; display: flex; flex-direction: column; gap: 8px; color: var(--primary); }
    .step h3 { margin: 4px 0 0; }
    .num { position: absolute; top: 16px; right: 20px; font-size: 2rem; font-weight: 800; color: var(--primary-50); }
    .biz { display: flex; flex-direction: column; gap: 20px; padding: 32px; background: var(--primary-50); border-color: var(--border-strong); }
    @media (min-width: 900px) { .biz { flex-direction: row; align-items: center; justify-content: space-between; } .biz > div:first-child { max-width: 60ch; } }
  `,
})
export class Home {
  store = inject(Store);
  private router = inject(Router);
  cities = CITIES;
  q = '';
  city = this.store.user()?.profile?.city ?? '';
  popular = ['Ventas', 'Cajero', 'Farmacia', 'Chofer', 'Angular'];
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
    this.router.navigate(['/empleos'], { queryParams: { q: this.q || null, city: this.city || null } });
  }
}
