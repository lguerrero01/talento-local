import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AtsService, SAMPLE_CV } from '../core/ats';
import { AREA_NAMES, CONFIG, PRO_PRICE } from '../core/config';
import { AtsResult } from '../core/models';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { Score, TONE_CHIP, TONE_LABEL, scoreTone } from '../shared/ui';

@Component({
  selector: 'app-ats-page',
  imports: [FormsModule, RouterLink, Icon, Score],
  template: `
    <div class="container narrow">
      <div class="page-head center">
        <span class="chip chip-pro"><app-icon name="sparkles" [size]="14" /> Auditor ATS</span>
        <h1>Evalúa tu CV en segundos</h1>
        <p class="mx">Analizamos tu CV con la misma lógica que usan los filtros automáticos de las empresas: 8 criterios, 90 puntos.</p>
      </div>

      @if (!result()) {
        <div class="card upload-card">
          <label class="field">
            <span class="label">Área profesional a evaluar</span>
            <select class="select" [(ngModel)]="area">
              @for (a of areas; track a) { <option [value]="a">{{ a }}</option> }
            </select>
            <span class="hint">Usamos las palabras clave que buscan las empresas de esta área.</span>
          </label>

          @if (store.canScan()) {
            <label class="drop" [class.over]="over()" (dragover)="$event.preventDefault(); over.set(true)" (dragleave)="over.set(false)" (drop)="onDrop($event)">
              <input type="file" accept=".pdf,.docx" class="sr-only" (change)="onFile($event)" [disabled]="busy()" />
              @if (busy()) {
                <span class="spinner" aria-hidden="true"></span>
                <b>Analizando tu CV…</b>
              } @else {
                <span class="ic"><app-icon name="upload" [size]="28" /></span>
                <b>Arrastra tu CV aquí o haz clic para subirlo</b>
                <span class="small muted">PDF o DOCX · máximo 5 MB · se procesa en tu navegador, no se sube a ningún servidor</span>
              }
            </label>
            @if (error()) { <p class="error center">{{ error() }}</p> }
            <button class="btn btn-ghost" (click)="sample()" [disabled]="busy()"><app-icon name="file" [size]="18" /> Probar con un CV de ejemplo</button>
            @if (!store.isPro()) { <p class="xs muted center mb-0">El plan gratis incluye 1 escaneo. Pro: escaneos ilimitados.</p> }
          } @else {
            <div class="alert alert-info">
              <app-icon name="lock" />
              <div>
                <b>Ya usaste tu escaneo gratis.</b>
                <p class="small mb-0">Hazte Pro para escanear sin límite y ver el reporte completo, o pide a nuestro equipo que optimice tu CV.</p>
                <div class="row" style="margin-top:12px">
                  @if (store.user()) { <a routerLink="/planes" class="btn btn-pro btn-sm">Ver Plan Pro · \${{ proPrice }}</a> }
                  @else { <a routerLink="/registro" class="btn btn-primary btn-sm">Crear cuenta</a> }
                  <a [href]="whatsapp(store.user()?.ats?.total)" target="_blank" rel="noopener" class="btn btn-cta btn-sm">Optimizar mi CV</a>
                </div>
              </div>
            </div>
            @if (store.user()?.ats?.criteria?.length) { <button class="btn btn-outline" (click)="result.set(store.user()!.ats!)">Ver mi último resultado</button> }
          }
        </div>
      } @else {
        @let r = result()!;
        <div class="card summary">
          <app-score [score]="r.total" [max]="r.max" />
          <div class="sum-text">
            <span [class]="toneChip[tone(r.total)]">{{ toneLabel[tone(r.total)] }}</span>
            <h2>{{ r.total }} de {{ r.max }} puntos</h2>
            <p class="muted small mb-0">{{ r.fileName }} · {{ r.pages }} pág. · {{ r.words }} palabras · {{ r.area }}</p>
          </div>
        </div>

        @if (r.total < threshold) {
          <div class="card upsell">
            <app-icon name="alert" [size]="28" />
            <div>
              <h3>Tu CV tiene bajo impacto para los filtros de las empresas</h3>
              <p class="mb-0">Mejora tus posibilidades antes de postularte. Nuestro equipo lo reescribe y diseña para superar <b>80/90</b> en el escáner.</p>
            </div>
            <a [href]="whatsapp(r.total)" target="_blank" rel="noopener" class="btn btn-cta">
              <app-icon name="message" [size]="18" /> Optimizar mi CV con Curriculum Digitales Ve
            </a>
          </div>
        }

        <div class="criteria">
          @for (c of r.criteria; track c.key) {
            <div class="card crit">
              <div class="row between">
                <h3 class="mb-0">{{ c.label }}</h3>
                <b [class]="'tone-' + tone(c.score, c.max)">{{ c.score }}/{{ c.max }}</b>
              </div>
              <div class="bar"><span [style.width.%]="(c.score / c.max) * 100" [class]="tone(c.score, c.max)"></span></div>
              <ul class="finds">
                @for (g of store.isPro() ? c.good : c.good.slice(0, 1); track g) { <li class="ok"><app-icon name="checkCircle" [size]="16" /> {{ g }}</li> }
                @if (store.isPro()) {
                  @for (f of c.fix; track f) { <li class="bad"><app-icon name="alert" [size]="16" /> {{ f }}</li> }
                } @else if (c.fix.length) {
                  <li class="locked"><app-icon name="lock" [size]="16" /> {{ c.fix.length }} {{ c.fix.length > 1 ? 'recomendaciones' : 'recomendación' }} de mejora · solo Pro</li>
                }
              </ul>
            </div>
          }
        </div>

        @if (!store.isPro()) {
          <div class="card pro-cta">
            <div>
              <h3>Desbloquea el reporte completo</h3>
              <p class="small muted mb-0">Sugerencias palabra por palabra, escaneos ilimitados e insignia "Destacado" ante las empresas.</p>
            </div>
            <a [routerLink]="store.user() ? '/planes' : '/registro'" class="btn btn-pro">Hazte Pro · \${{ proPrice }}/mes</a>
          </div>
        }

        <div class="row actions">
          @if (store.canScan()) { <button class="btn btn-outline" (click)="result.set(null)"><app-icon name="refresh" [size]="18" /> Evaluar otro CV</button> }
          <a routerLink="/empleos" class="btn btn-primary">Buscar empleos <app-icon name="arrowRight" [size]="18" /></a>
        </div>
        @if (!store.user()) {
          <p class="small muted center">¿Quieres guardar tu puntaje y que las empresas lo vean? <a routerLink="/registro">Crea tu cuenta gratis</a>.</p>
        }
      }
    </div>
  `,
  styles: `
    .narrow { max-width: 860px; }
    .mx { margin-inline: auto; }
    .upload-card { display: flex; flex-direction: column; gap: 16px; padding: 24px; }
    .drop { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; min-height: 220px; padding: 24px;
      border: 2px dashed var(--border-strong); border-radius: var(--radius); background: var(--bg); cursor: pointer; transition: border-color .18s, background-color .18s; }
    .drop:hover, .drop.over, .drop:focus-within { border-color: var(--primary); background: var(--primary-50); }
    .ic { width: 56px; height: 56px; border-radius: 50%; background: #fff; color: var(--primary); display: grid; place-items: center; border: 1px solid var(--border-strong); }
    .spinner { width: 40px; height: 40px; border: 4px solid var(--primary-50); border-top-color: var(--primary); border-radius: 50%; animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .summary { display: flex; flex-wrap: wrap; align-items: center; gap: 24px; padding: 24px; }
    .sum-text h2 { margin: 8px 0 4px; }
    .upsell { margin-top: 16px; display: flex; flex-direction: column; gap: 12px; background: var(--warn-50); border-color: #fde68a; color: #78350f; }
    .upsell h3 { color: #78350f; margin-bottom: 4px; }
    @media (min-width: 900px) { .upsell { flex-direction: row; align-items: center; } }
    .upsell .btn { white-space: normal; text-align: center; }
    .criteria { display: grid; gap: 12px; margin-top: 16px; }
    @media (min-width: 768px) { .criteria { grid-template-columns: 1fr 1fr; } }
    .crit { display: flex; flex-direction: column; gap: 10px; }
    .crit h3 { font-size: 1rem; }
    .finds { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; font-size: .875rem; }
    .finds li { display: flex; gap: 8px; align-items: flex-start; }
    .finds app-icon { margin-top: 2px; }
    .ok app-icon { color: var(--cta); }
    .bad app-icon { color: var(--warn); }
    .locked { color: var(--pro); font-weight: 600; }
    .pro-cta { margin-top: 16px; display: flex; flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between; background: var(--pro-50); border-color: #ddd6fe; }
    .pro-cta h3 { color: var(--pro); margin-bottom: 4px; }
    .actions { margin: 24px 0; justify-content: center; }
  `,
})
export class AtsPage {
  store = inject(Store);
  private ats = inject(AtsService);
  areas = AREA_NAMES;
  area = this.store.user()?.profile?.area ?? AREA_NAMES[1];
  threshold = CONFIG.atsThreshold;
  busy = signal(false);
  over = signal(false);
  error = signal('');
  result = signal<AtsResult | null>(null);
  tone = scoreTone;
  toneChip = TONE_CHIP;
  toneLabel = TONE_LABEL;
  proPrice = PRO_PRICE;

  whatsapp(score?: number) {
    const msg = score != null
      ? `Hola, vengo de la App de Empleos Talento Local, saqué ${score}/90 en mi evaluación ATS y quiero mejorar mi currículum.`
      : 'Hola, vengo de la App de Empleos Talento Local y quiero mejorar mi currículum.';
    return `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
  }

  onDrop(e: DragEvent) {
    e.preventDefault();
    this.over.set(false);
    const f = e.dataTransfer?.files?.[0];
    if (f) this.process(f);
  }

  onFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (f) this.process(f);
  }

  private async process(file: File) {
    this.error.set('');
    if (file.size > 5 * 1024 * 1024) {
      this.error.set('El archivo supera 5 MB.');
      return;
    }
    this.busy.set(true);
    try {
      const { text, pages } = await this.ats.extract(file);
      this.finish(this.ats.evaluate(text, pages, this.area, file.name));
    } catch (e: any) {
      this.error.set(e?.message?.startsWith('Formato') ? e.message : 'No pudimos leer el archivo. ¿Está protegido o es una imagen escaneada?');
    } finally {
      this.busy.set(false);
    }
  }

  /** El ejemplo no gasta el escaneo gratis ni reemplaza el puntaje guardado. */
  sample() {
    this.result.set(this.ats.evaluate(SAMPLE_CV, 1, 'Ventas y Comercial', 'cv-ejemplo.pdf'));
  }

  private finish(r: AtsResult) {
    this.store.saveAts(r);
    this.result.set(r);
  }
}
