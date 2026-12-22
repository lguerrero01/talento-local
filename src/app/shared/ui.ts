import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONFIG, DEFAULT_COUNTRY } from '../core/config';
import { Vacancy } from '../core/models';
import { Icon } from './icon';

export function timeAgo(iso: string): string {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ayer' : `hace ${d} días`;
}

const DATE_TIME = new Intl.DateTimeFormat('es-VE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const BS = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function dateTime(iso: string): string {
  return DATE_TIME.format(new Date(iso));
}

export function bsFmt(amount: number): string {
  return `Bs. ${BS.format(amount)}`;
}

export function timeLeft(iso: string): string {
  const d = Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000);
  return d <= 1 ? 'mañana' : `en ${d} días`;
}

export function salary(v: Vacancy): string {
  if (!v.salaryMin) return 'Salario a convenir';
  return `$${v.salaryMin}${v.salaryMax ? ' – $' + v.salaryMax : ''} / mes`;
}

/** Minúsculas y sin tildes, para comparar texto. */
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** "Puerto La Cruz" → "puerto-la-cruz". Mismo algoritmo que slug() en deploy/cpanel/index.php. */
export const slug = (s: string) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Busca en la lista el valor cuyo slug coincide; '' si no hay. */
export const fromSlug = (list: readonly string[], s: string | null) => list.find((x) => slug(x) === s) ?? '';

/** "Ciudad" en Venezuela, "Ciudad, País" fuera. */
export const placeLabel = (v: { city: string; country?: string }) =>
  v.country && v.country !== DEFAULT_COUNTRY ? `${v.city}, ${v.country}` : v.city;

/** Link de WhatsApp con el texto listo. Sin teléfono, abre el selector de contacto. */
export const waLink = (text: string, phone = '') => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

/** "Crear CV": el pedido lo atiende Curriculum Digitales Ve por WhatsApp. */
export const CV_LINK = waLink('Hola, vengo de Empleate Digital y quiero crear mi currículum.', CONFIG.whatsapp);

export function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

/** Colores de avatar con contraste AA para texto blanco; el mismo nombre siempre da el mismo color. */
const AVATAR_COLORS = ['#0369a1', '#15803d', '#7c3aed', '#b45309', '#be123c', '#0f766e', '#4338ca', '#a21caf'];
function avatarColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

export type Tone = 'good' | 'mid' | 'low' | '';

/** Tono por proporción: sirve para el total (x/90) y para cada criterio. */
export function scoreTone(score: number | undefined, max = 90): Tone {
  if (score == null) return '';
  const p = score / max;
  return p >= 70 / 90 ? 'good' : p >= CONFIG.atsThreshold / 90 ? 'mid' : 'low';
}

export const TONE_CHIP: Record<Tone, string> = { good: 'chip chip-green', mid: 'chip chip-warn', low: 'chip chip-danger', '': 'chip chip-gray' };
export const TONE_LABEL: Record<Tone, string> = { good: 'Alto impacto', mid: 'Impacto medio', low: 'Bajo impacto', '': '' };

/** Logo o foto si hay; si no, iniciales sobre un color estable por nombre. Tamaños: class="sm" | "lg", forma: class="round". */
@Component({
  selector: 'app-avatar',
  host: { class: 'avatar', 'aria-hidden': 'true', '[style.--av]': 'color()', '[class.has-img]': '!!src()' },
  template: `@if (src()) { <img [src]="src()" alt="" loading="lazy" decoding="async" /> } @else { {{ text() }} }`,
})
export class Avatar {
  name = input.required<string>();
  src = input<string>();
  text = computed(() => initials(this.name()));
  color = computed(() => avatarColor(this.name()));
}

/** Vacante cuya tarjeta se tocó: solo ese logo lleva nombre de View Transition. */
const morphId = signal<string | null>(null);

/** Scroll suave salvo con "menos movimiento". */
export function smoothScroll(to: Element | number) {
  const behavior: ScrollBehavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  if (typeof to === 'number') window.scrollTo({ top: to, behavior });
  else to.scrollIntoView({ behavior, block: 'start' });
}

/** Marco común de app-job-card y su skeleton, para que midan lo mismo. */
const CARD_FRAME = `
  :host { display: block; height: 100%; }
  .job { display: flex; flex-direction: column; height: 100%; padding: 18px 18px 16px; }
  .top { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: auto; padding-top: 12px; border-top: 1px dashed var(--border); }
  .go { width: 32px; height: 32px; border-radius: 50%; }
`;

@Component({
  selector: 'app-job-card',
  imports: [RouterLink, Icon, Avatar],
  template: `
    @let v = job();
    <a class="card card-link job" [class.featured]="v.featured" [routerLink]="['/empleos', v.id]" (click)="morphId.set(v.id)">
      <div class="top">
        <app-avatar [name]="v.companyName" [src]="v.companyAvatar" [style.view-transition-name]="morphId() === v.id ? 'logo' : null" />
        <div class="co">
          <span class="company">{{ v.companyName }}</span>
          <span class="xs muted">{{ timeAgo(v.createdAt) }}</span>
        </div>
        @if (v.featured) { <span class="chip chip-warn star" title="Vacante destacada"><app-icon name="star" [size]="13" /> Destacada</span> }
      </div>
      <h3>{{ v.title }}</h3>
      <div class="meta">
        <span><app-icon name="pin" [size]="15" /> {{ place(v) }}</span>
        <span><app-icon name="briefcase" [size]="15" /> {{ v.modality }}</span>
      </div>
      <div class="foot">
        <b class="salary">{{ salary(v) }}</b>
        <span class="go" aria-hidden="true"><app-icon name="arrowRight" [size]="18" /></span>
      </div>
    </a>
  `,
  styles: [CARD_FRAME, `
    .job { gap: 10px; }
    .job.featured { border-color: var(--warn-border); background: linear-gradient(180deg, var(--warn-tint), var(--surface) 46%); }
    .co { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.35; }
    .company { font-weight: 600; font-size: .875rem; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .star { align-self: flex-start; }
    h3 { margin: 4px 0 0; font-size: 1.0625rem; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.6em; }
    .meta { display: flex; flex-wrap: wrap; gap: 6px 14px; color: var(--muted); font-size: .875rem; }
    .meta span { display: inline-flex; align-items: center; gap: 5px; }
    .salary { color: var(--cta-ink); font-size: .9375rem; }
    .go { display: grid; place-items: center; color: var(--link); background: var(--tint);
      transition: transform .3s var(--ease-out), background-color .2s, color .2s; }
    .job:hover .go { transform: translateX(3px); background: var(--primary); color: #fff; }
  `],
})
export class JobCard {
  job = input.required<Vacancy>();
  place = placeLabel;
  morphId = morphId;
  salary = salary;
  timeAgo = timeAgo;
}

/** Mismo tamaño que app-job-card para que no haya salto al cargar. */
@Component({
  selector: 'app-job-card-skeleton',
  host: { 'aria-hidden': 'true' },
  template: `
    <div class="card job">
      <div class="top"><span class="sk av"></span><div class="co"><span class="sk sk-line" style="width:60%"></span><span class="sk sk-line" style="width:30%"></span></div></div>
      <span class="sk sk-title" style="width:85%"></span>
      <span class="sk sk-title" style="width:50%"></span>
      <div class="top"><span class="sk sk-line" style="width:28%"></span><span class="sk sk-line" style="width:24%"></span></div>
      <div class="foot"><span class="sk sk-line" style="width:40%"></span><span class="sk sk-circle go"></span></div>
    </div>
  `,
  styles: [CARD_FRAME, `
    .job { gap: 12px; min-height: 216px; }
    .av { width: 44px; height: 44px; border-radius: 12px; flex-shrink: 0; }
    .co { flex: 1; display: grid; gap: 8px; }
  `],
})
export class JobCardSkeleton {}

/** Anillo de puntaje: se llena y cuenta desde 0 al aparecer (CSS @property, sin JS). */
@Component({
  selector: 'app-score',
  template: `
    <div class="ring" [class]="tone()" [style.--p]="pct()" [style.--n]="score()" role="img" [attr.aria-label]="'Puntaje ' + score() + ' de ' + max()">
      <div class="inner"><b></b><span>/{{ max() }}</span></div>
    </div>
  `,
  styles: `
    :host { display: inline-block; }
    .ring { --c: var(--danger-ink); position: relative; width: var(--s, 132px); aspect-ratio: 1; border-radius: 50%;
      background: conic-gradient(from -90deg, var(--c) calc(var(--p) * 1%), var(--track) 0);
      display: grid; place-items: center; animation: fill 1.3s var(--ease-out) .15s both;
      box-shadow: 0 6px 14px color-mix(in srgb, var(--c) 28%, transparent); }
    .ring.mid { --c: #f59e0b; } .ring.good { --c: #16a34a; }
    .inner { width: 80%; aspect-ratio: 1; border-radius: 50%; background: var(--surface); display: grid; place-content: center; text-align: center; line-height: 1;
      box-shadow: inset 0 2px 6px rgb(15 23 42 / .06); }
    b { font-size: calc(var(--s, 132px) * .3); color: var(--heading); font-weight: 800; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
    b::before { counter-reset: n var(--n); content: counter(n); }
    span { font-size: .8125rem; font-weight: 600; color: var(--muted); margin-top: 4px; }
    @keyframes fill { from { --p: 0; --n: 0; } }
  `,
})
export class Score {
  score = input.required<number>();
  max = input(90);
  pct = computed(() => Math.round((this.score() / this.max()) * 100));
  tone = computed(() => scoreTone(this.score()));
}

/** Estado vacío con ilustración (ícono en anillos), título, texto y acciones proyectadas. */
@Component({
  selector: 'app-empty',
  imports: [Icon],
  template: `
    <div class="art" aria-hidden="true"><span class="halo"></span><span class="disc"><app-icon [name]="icon()" [size]="30" /></span></div>
    <p class="t">{{ title() }}</p>
    @if (text()) { <p class="d">{{ text() }}</p> }
    <div class="acts"><ng-content /></div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 40px 20px; gap: 6px;
      background: var(--surface); border: 1px dashed var(--border-strong); border-radius: var(--radius); animation: rise .5s var(--ease-out) both; }
    .art { position: relative; width: 96px; height: 96px; display: grid; place-items: center; margin-bottom: 10px; }
    .halo { position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle, var(--tint) 0 55%, transparent 56%),
      repeating-radial-gradient(circle, transparent 0 9px, color-mix(in srgb, var(--tint-border) 55%, transparent) 9px 10px); opacity: .9; }
    .disc { position: relative; width: 60px; height: 60px; border-radius: 18px; display: grid; place-items: center; color: var(--link);
      background: var(--surface); border: 1px solid var(--tint-border); box-shadow: var(--shadow-md); rotate: -6deg; }
    .t { margin: 0; font-weight: 800; font-size: 1.0625rem; color: var(--heading); }
    .d { margin: 0; color: var(--muted); max-width: 46ch; font-size: .9375rem; }
    .acts { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 10px; }
    .acts:empty { display: none; }
  `,
})
export class EmptyState {
  icon = input('search');
  title = input.required<string>();
  text = input('');
}
