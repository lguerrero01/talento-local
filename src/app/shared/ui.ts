import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONFIG } from '../core/config';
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

export function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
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

@Component({
  selector: 'app-job-card',
  imports: [RouterLink, Icon],
  template: `
    @let v = job();
    <a class="card card-link job" [routerLink]="['/empleos', v.id]">
      <div class="row between top">
        <span class="avatar" aria-hidden="true">{{ initials(v.companyName) }}</span>
        @if (v.featured) { <span class="chip chip-warn"><app-icon name="star" [size]="14" /> Destacada</span> }
      </div>
      <h3>{{ v.title }}</h3>
      <p class="muted small company">{{ v.companyName }}</p>
      <div class="row meta">
        <span><app-icon name="pin" [size]="16" /> {{ v.city }}</span>
        <span><app-icon name="briefcase" [size]="16" /> {{ v.modality }}</span>
      </div>
      <div class="row between foot">
        <b class="salary">{{ salary(v) }}</b>
        <span class="xs muted">{{ timeAgo(v.createdAt) }}</span>
      </div>
    </a>
  `,
  styles: `
    .job { display: flex; flex-direction: column; gap: 6px; height: 100%; }
    h3 { margin: 8px 0 0; }
    .company { margin: 0; }
    .meta { gap: 16px; color: var(--muted); font-size: .875rem; }
    .meta span { display: inline-flex; align-items: center; gap: 4px; }
    .foot { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--border); }
    .salary { color: var(--cta-700); font-size: .9375rem; }
  `,
})
export class JobCard {
  job = input.required<Vacancy>();
  initials = initials;
  salary = salary;
  timeAgo = timeAgo;
}

@Component({
  selector: 'app-score',
  template: `
    <div class="ring" [class]="tone()" [style.--p]="pct()" role="img" [attr.aria-label]="'Puntaje ' + score() + ' de ' + max()">
      <div class="inner"><b>{{ score() }}</b><span>/{{ max() }}</span></div>
    </div>
  `,
  styles: `
    .ring { --c: var(--danger); width: var(--s, 132px); aspect-ratio: 1; border-radius: 50%;
      background: conic-gradient(var(--c) calc(var(--p) * 1%), #e2e8f0 0); display: grid; place-items: center; }
    .ring.mid { --c: var(--warn); } .ring.good { --c: var(--cta); }
    .inner { width: 78%; aspect-ratio: 1; border-radius: 50%; background: #fff; display: grid; place-content: center; text-align: center; line-height: 1; }
    b { font-size: calc(var(--s, 132px) * .28); color: var(--heading); }
    span { font-size: .875rem; color: var(--muted); margin-top: 4px; }
  `,
})
export class Score {
  score = input.required<number>();
  max = input(90);
  pct = computed(() => Math.round((this.score() / this.max()) * 100));
  tone = computed(() => scoreTone(this.score()));
}
