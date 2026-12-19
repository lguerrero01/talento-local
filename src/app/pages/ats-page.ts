import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AtsService, SAMPLE_CV } from '../core/ats';
import { AREA_NAMES, CONFIG } from '../core/config';
import { AtsResult } from '../core/models';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { scoreCard } from '../shared/share-card';
import { Score, TONE_CHIP, TONE_LABEL, scoreTone, smoothScroll, waLink } from '../shared/ui';

/** Criterios que ve un visitante sin cuenta. */
const GUEST_CRITERIA = 2;

@Component({
  selector: 'app-ats-page',
  imports: [FormsModule, RouterLink, Icon, Score],
  template: `
    <div class="container narrow">
      <div class="page-head center">
        <span class="chip chip-pro rise"><app-icon name="sparkles" [size]="14" /> Auditor ATS</span>
        <h1 class="rise" style="--i:1">Evalúa tu CV en segundos</h1>
        <p class="mx rise" style="--i:2">Analizamos tu CV con la misma lógica que usan los filtros automáticos de las empresas: 8 criterios, 90 puntos.</p>
      </div>

      @if (!result()) {
        <div class="card upload-card rise" style="--i:3">
          <label class="field">
            <span class="label">Área profesional a evaluar</span>
            <select class="select" [(ngModel)]="area">
              @for (a of areas; track a) { <option [value]="a">{{ a }}</option> }
            </select>
            <span class="hint">Usamos las palabras clave que buscan las empresas de esta área.</span>
          </label>

          @if (store.canScan()) {
            <label class="drop" [class.over]="over()" [class.busy]="busy()" (dragover)="$event.preventDefault(); over.set(true)" (dragleave)="over.set(false)" (drop)="onDrop($event)">
              <input type="file" accept=".pdf,.docx" class="sr-only" (change)="onFile($event)" [disabled]="busy()" />
              @if (busy()) {
                <span class="scan" aria-hidden="true"><app-icon name="file" [size]="34" /><span class="beam"></span></span>
                <b role="status">Analizando tu CV…</b>
                <span class="small muted">Revisando estructura, palabras clave y legibilidad</span>
              } @else {
                <span class="ic"><app-icon name="upload" [size]="28" /></span>
                <b>Arrastra tu CV aquí o <u>elige un archivo</u></b>
                <span class="small muted">PDF o DOCX · máximo 5 MB</span>
                <span class="fmt"><span>PDF</span><span>DOCX</span></span>
              }
            </label>
            @if (error()) { <p class="error center mb-0" role="alert">{{ error() }}</p> }
            <button class="btn btn-ghost sample" (click)="sample()" [disabled]="busy()"><app-icon name="file" [size]="18" /> Probar con un CV de ejemplo</button>
            @if (!store.isPro()) { <p class="xs muted center mb-0">El plan gratis incluye 1 escaneo. Pro: escaneos ilimitados.</p> }
          } @else {
            <div class="locked-box">
              <span class="lk" aria-hidden="true"><app-icon name="lock" [size]="24" /></span>
              <div>
                <h3>Ya usaste tu escaneo gratis</h3>
                <p class="small muted">Hazte Pro para escanear sin límite y ver el reporte completo, o pide a nuestro equipo que optimice tu CV.</p>
                <div class="row">
                  @if (store.user()) { <a routerLink="/planes" class="btn btn-pro btn-sm"><app-icon name="zap" [size]="16" /> Ver Plan Pro · \${{ proPrice() }}</a> }
                  @else { <a routerLink="/registro" class="btn btn-primary btn-sm">Crear cuenta</a> }
                  <a [href]="whatsapp(store.user()?.ats?.total)" target="_blank" rel="noopener" class="btn btn-cta btn-sm"><app-icon name="message" [size]="16" /> Optimizar mi CV</a>
                </div>
              </div>
            </div>
            @if (store.lastAts(); as last) { <button class="btn btn-outline" (click)="result.set(last)"><app-icon name="eye" [size]="18" /> Ver mi último resultado</button> }
          }
        </div>

        <ul class="trust">
          <li class="rise" style="--i:4"><span class="t-ic"><app-icon name="lock" [size]="18" /></span><span><b>Privado</b><span class="xs muted block">Se lee en tu navegador</span></span></li>
          <li class="rise" style="--i:5"><span class="t-ic"><app-icon name="sliders" [size]="18" /></span><span><b>8 criterios</b><span class="xs muted block">La rúbrica de los ATS</span></span></li>
          <li class="rise" style="--i:6"><span class="t-ic"><app-icon name="zap" [size]="18" /></span><span><b>En segundos</b><span class="xs muted block">Con qué corregir</span></span></li>
        </ul>
      } @else {
        @let r = result()!;
        <div class="card summary rise" [class]="'t-' + tone(r.total)">
          <app-score [score]="r.total" [max]="r.max" />
          <div class="sum-text">
            <span [class]="toneChip[tone(r.total)]">{{ toneLabel[tone(r.total)] }}</span>
            <h2>{{ r.total }} de {{ r.max }} puntos</h2>
            <p class="muted small mb-0"><app-icon name="file" [size]="14" /> {{ r.fileName }} · {{ r.pages }} pág. · {{ r.words }} palabras · {{ r.area }}</p>
            <button class="btn btn-outline btn-sm share" (click)="share(r)" [disabled]="sharing()"><app-icon name="send" [size]="16" /> Compartir mi puntaje</button>
          </div>
        </div>

        @if (r.total < threshold) {
          <div class="card upsell rise" style="--i:1">
            <span class="up-ic" aria-hidden="true"><app-icon name="alert" [size]="24" /></span>
            <div>
              <h3>Tu CV tiene bajo impacto para los filtros de las empresas</h3>
              <p class="mb-0">Mejora tus posibilidades antes de postularte. Nuestro equipo lo reescribe y diseña para superar <b>80/90</b> en el escáner.</p>
            </div>
            <div class="up-acts">
            <a [href]="whatsapp(r.total)" target="_blank" rel="noopener" class="btn btn-cta">
              <app-icon name="message" [size]="18" /> Optimizar mi CV con Curriculum Digitales Ve
            </a>
            <a [href]="cvUrl" target="_blank" rel="noopener" class="btn btn-outline">
              <app-icon name="filePlus" [size]="18" /> O créalo tú en nuestro editor
            </a>
            </div>
          </div>
        }

        <h2 class="sec-t">Desglose por criterio</h2>
        <div class="criteria">
          @for (c of shown(); track c.key; let i = $index) {
            <div class="card crit rise" [style.--i]="i + 2">
              <div class="row between nowrap">
                <h3 class="mb-0">{{ c.label }}</h3>
                <b [class]="'score tone-' + tone(c.score, c.max)">{{ c.score }}<small>/{{ c.max }}</small></b>
              </div>
              <div class="bar"><span [style.width.%]="(c.score / c.max) * 100" [style.--i]="i" [class]="tone(c.score, c.max)"></span></div>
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
        @if (!store.user()) {
          <div class="card gate rise">
            <span class="lk" aria-hidden="true"><app-icon name="lock" [size]="24" /></span>
            <div>
              <h3>Te mostramos tus {{ shown().length }} criterios más flojos. Faltan {{ r.criteria.length - shown().length }}.</h3>
              <p class="small muted mb-0">Crea tu cuenta gratis para ver los {{ r.criteria.length }} criterios y guardar tu puntaje: las empresas lo ven cuando te postulas.</p>
            </div>
            <a routerLink="/registro" class="btn btn-primary">Ver los {{ r.criteria.length }} criterios gratis <app-icon name="arrowRight" [size]="18" /></a>
          </div>
        }

        @if (!store.isPro()) {
          <div class="pro-cta reveal">
            <div>
              <h3>Desbloquea el reporte completo</h3>
              <p class="small mb-0">Sugerencias palabra por palabra, escaneos ilimitados e insignia "Destacado" ante las empresas.</p>
            </div>
            <a [routerLink]="store.user() ? '/planes' : '/registro'" class="btn btn-light">Hazte Pro · \${{ proPrice() }}/mes <app-icon name="arrowRight" [size]="18" /></a>
          </div>
        }

        <div class="row actions">
          @if (store.canScan()) { <button class="btn btn-outline" (click)="result.set(null)"><app-icon name="refresh" [size]="18" /> Evaluar otro CV</button> }
          <a routerLink="/empleos" class="btn btn-primary">Buscar empleos <app-icon name="arrowRight" [size]="18" /></a>
        </div>
      }
    </div>
  `,
  styles: `
    .narrow { max-width: 880px; }
    .page-head .chip { margin-bottom: 14px; }
    .mx { margin-inline: auto; }
    .upload-card { display: flex; flex-direction: column; gap: 18px; padding: 24px; box-shadow: var(--shadow-md); }
    @media (min-width: 768px) { .upload-card { padding: 32px; } }
    .drop { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; min-height: 240px; padding: 28px 20px;
      border: 2px dashed var(--border-strong); border-radius: 20px; cursor: pointer;
      background: radial-gradient(70% 90% at 50% 0%, var(--tint), transparent 70%), var(--surface-2);
      transition: border-color .2s, background-color .2s, transform .3s var(--ease-out), box-shadow .3s; }
    .drop:hover, .drop.over, .drop:focus-within { border-color: var(--link); box-shadow: var(--ring); }
    .drop.over { transform: scale(1.015); }
    .drop.busy { cursor: progress; border-style: solid; border-color: var(--tint-border); }
    .drop b { font-size: 1.0625rem; color: var(--heading); }
    .drop u { color: var(--link); text-underline-offset: 3px; }
    .ic { width: 64px; height: 64px; border-radius: 20px; background: var(--surface); color: var(--link); display: grid; place-items: center;
      border: 1px solid var(--tint-border); box-shadow: var(--shadow-md); margin-bottom: 6px; transition: transform .4s var(--ease-spring); }
    .drop:hover .ic, .drop.over .ic { transform: translateY(-4px) rotate(-4deg); }
    .fmt { display: flex; gap: 6px; margin-top: 4px; }
    .fmt span { font-size: .6875rem; font-weight: 800; letter-spacing: .06em; padding: 3px 8px; border-radius: 6px; background: var(--surface); border: 1px solid var(--border); color: var(--muted); }
    .scan { position: relative; width: 72px; height: 84px; border-radius: 14px; display: grid; place-items: center; color: var(--link); overflow: hidden;
      background: var(--surface); border: 1px solid var(--tint-border); box-shadow: var(--shadow-md); margin-bottom: 8px; }
    .beam { position: absolute; left: 0; right: 0; top: 0; height: 30%; background: linear-gradient(180deg, transparent, rgb(14 165 233 / .35)); border-bottom: 2px solid var(--secondary);
      animation: beam 1.3s ease-in-out infinite alternate; }
    @keyframes beam { from { translate: 0 -100%; } to { translate: 0 330%; } }
    .sample { align-self: center; }
    .locked-box { display: flex; gap: 16px; align-items: flex-start; padding: 18px; border-radius: 16px; background: var(--pro-tint); border: 1px solid var(--pro-border); }
    .locked-box h3 { margin: 0 0 4px; color: var(--pro-ink); }
    .lk { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; background: var(--surface); color: var(--pro-ink); flex-shrink: 0; box-shadow: var(--shadow-sm); }
    .trust { list-style: none; padding: 0; margin: 20px 0 0; display: grid; gap: 10px; grid-template-columns: 1fr; }
    @media (min-width: 640px) { .trust { grid-template-columns: repeat(3, 1fr); } }
    .trust li { display: flex; gap: 12px; align-items: center; padding: 12px 14px; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); }
    .trust b { font-size: .9375rem; }
    .t-ic { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: var(--tint); color: var(--link); flex-shrink: 0; }

    .summary { display: flex; flex-wrap: wrap; align-items: center; gap: 24px; padding: 28px; box-shadow: var(--shadow-md);
      background: radial-gradient(80% 140% at 0% 0%, var(--tone-bg, var(--tint)), transparent 60%), var(--surface); }
    .summary.t-good { --tone-bg: var(--cta-tint); } .summary.t-mid { --tone-bg: var(--warn-tint); } .summary.t-low { --tone-bg: var(--danger-tint); }
    .sum-text { flex: 1; min-width: 200px; }
    .sum-text h2 { margin: 10px 0 4px; }
    .sum-text app-icon { vertical-align: -2px; }
    .upsell { margin-top: 16px; display: flex; flex-direction: column; gap: 14px; background: var(--warn-tint); border-color: var(--warn-border); color: var(--warn-tint-ink); }
    .upsell h3 { color: inherit; margin-bottom: 4px; }
    .up-ic { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; background: var(--surface); color: var(--warn-ink); flex-shrink: 0; }
    .up-acts { display: flex; flex-direction: column; gap: 8px; }
    @media (min-width: 900px) { .upsell { flex-direction: row; align-items: center; } .up-acts { flex: 0 0 290px; } }
    .upsell .btn { white-space: normal; text-align: center; }
    .sec-t { font-size: 1.25rem; margin: 32px 0 14px; }
    .criteria { display: grid; gap: 12px; }
    @media (min-width: 768px) { .criteria { grid-template-columns: 1fr 1fr; } }
    .crit { display: flex; flex-direction: column; gap: 12px; }
    .crit h3 { font-size: 1rem; }
    .nowrap { flex-wrap: nowrap; }
    .score { font-size: 1.125rem; white-space: nowrap; } .score small { font-size: .8125rem; color: var(--muted); }
    .finds { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; font-size: .875rem; }
    .finds li { display: flex; gap: 8px; align-items: flex-start; }
    .finds app-icon { margin-top: 2px; }
    .ok app-icon { color: var(--cta-ink); }
    .bad app-icon { color: var(--warn-ink); }
    .locked { color: var(--pro-ink); font-weight: 700; padding: 8px 10px; border-radius: 10px; background: var(--pro-tint); }
    .pro-cta { margin-top: 20px; display: flex; flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between; padding: 24px;
      border-radius: var(--radius-lg); color: #ede9fe; background: radial-gradient(70% 140% at 100% 0%, rgb(14 165 233 / .35), transparent 60%), linear-gradient(135deg, #6d28d9, #4c1d95);
      box-shadow: 0 20px 40px -16px rgb(76 29 149 / .6); }
    .pro-cta h3 { color: #fff; margin-bottom: 4px; }
    .pro-cta .btn-light { --btn-ink: #5b21b6; }
    .actions { margin: 28px 0; justify-content: center; }
    .share { margin-top: 10px; }
    .gate { margin-top: 12px; display: flex; flex-direction: column; gap: 14px; border-style: dashed; }
    .gate h3 { font-size: 1.0625rem; margin-bottom: 4px; }
    .gate .lk { color: var(--primary); }
    @media (min-width: 768px) { .gate { flex-direction: row; align-items: center; } .gate .btn { flex: none; } }
  `,
})
export class AtsPage {
  store = inject(Store);
  private ats = inject(AtsService);
  areas = AREA_NAMES;
  area = this.store.user()?.profile?.area ?? AREA_NAMES[1];
  threshold = CONFIG.atsThreshold;
  cvUrl = CONFIG.cvBuilderUrl;
  busy = signal(false);
  over = signal(false);
  error = signal('');
  result = signal<AtsResult | null>(null);
  tone = scoreTone;
  toneChip = TONE_CHIP;
  toneLabel = TONE_LABEL;
  proPrice = this.store.proPrice;
  sharing = signal(false);

  constructor() {
    // El resultado reemplaza al formulario: se sube para que se vea el puntaje animándose.
    effect(() => {
      if (!this.result()) return;
      smoothScroll(0);
    });
  }

  whatsapp(score?: number) {
    const msg = score != null
      ? `Hola, vengo de la App de Empleos Talento Local, saqué ${score}/90 en mi evaluación ATS y quiero mejorar mi currículum.`
      : 'Hola, vengo de la App de Empleos Talento Local y quiero mejorar mi currículum.';
    return waLink(msg, this.store.settings().whatsapp);
  }

  /** Sin cuenta se ven solo los criterios más flojos: el resto es el gancho para registrarse. */
  shown = computed(() => {
    const all = this.result()?.criteria ?? [];
    return this.store.user() ? all : [...all].sort((a, b) => a.score / a.max - b.score / b.max).slice(0, GUEST_CRITERIA);
  });

  /** Comparte la imagen del puntaje (estados de WhatsApp, historias). Sin soporte, la descarga. */
  async share(r: AtsResult) {
    this.sharing.set(true);
    try {
      const file = new File([await scoreCard(r, location.host)], 'mi-puntaje-ats.jpg', { type: 'image/jpeg' });
      const text = `Saqué ${r.total}/${r.max} en el auditor ATS de Talento Local. ¿Y tú? ${new URL('ats', document.baseURI)}`;
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text }).catch(() => {});
      } else {
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        this.store.notify('Imagen descargada. Súbela a tu estado de WhatsApp.');
      }
    } finally {
      this.sharing.set(false);
    }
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
      const r = this.ats.evaluate(text, pages, this.area, file.name);
      this.result.set(r);
      await this.store.saveAts(r, file);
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
}
