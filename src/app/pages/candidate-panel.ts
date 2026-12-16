import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CONFIG, PRO_PRICE, STATUS_LABEL, STATUS_ORDER } from '../core/config';
import { Application } from '../core/models';
import { Store } from '../core/store';
import { Chat } from '../shared/chat';
import { Icon } from '../shared/icon';
import { Score, TONE_LABEL, dateTime, scoreTone, timeAgo } from '../shared/ui';

type Tab = 'postulaciones' | 'mensajes' | 'alertas' | 'perfil';

@Component({
  selector: 'app-candidate-panel',
  imports: [RouterLink, Icon, Score, Chat],
  template: `
    @let u = store.user()!;
    <div class="container">
      <div class="page-head row between">
        <div>
          <h1>Hola, {{ u.name.split(' ')[0] }}</h1>
          <p class="mb-0">
            @if (u.profile; as p) { Buscando en <b>{{ p.city }}</b> · {{ p.area }} }
            @else { <a routerLink="/perfil">Completa tu perfil</a> para recibir alertas de tu zona. }
          </p>
        </div>
        @if (store.isPro()) { <span class="chip chip-pro"><app-icon name="star" [size]="14" /> Candidato Pro</span> }
        @else { <a routerLink="/planes" class="btn btn-pro btn-sm"><app-icon name="zap" [size]="16" /> Hazte Pro · \${{ proPrice }}</a> }
      </div>

      @if (store.myPendingPayment()) {
        <div class="alert alert-info small"><app-icon name="clock" [size]="18" /> Tu Pago Móvil está en verificación. Activaremos tu plan apenas se confirme.</div>
      }

      <div class="kpis">
        <div class="card kpi">
          <span class="muted small">Postulaciones este mes</span>
          <b>{{ store.applicationsThisMonth() }}<small>{{ store.isPro() ? '' : ' / ' + store.applicationLimit() }}</small></b>
          @if (!store.isPro()) { <div class="bar"><span [style.width.%]="usedPct()"></span></div> }
        </div>
        <div class="card kpi">
          <span class="muted small">En proceso</span>
          <b>{{ active() }}</b>
          <span class="xs muted">{{ interviews() }} en entrevista</span>
        </div>
        <a class="card kpi card-link" routerLink="/ats">
          <span class="muted small">Puntaje ATS</span>
          @if (u.ats) {
            <b [class]="'tone-' + tone(u.ats.total)">{{ u.ats.total }}<small> / 90</small></b>
            <span class="xs muted">{{ u.ats.total < threshold ? 'Mejóralo para destacar' : toneLabel[tone(u.ats.total)] }}</span>
          } @else {
            <b>—</b><span class="xs link">Evaluar mi CV →</span>
          }
        </a>
      </div>

      <div class="tabs" role="tablist">
        @for (t of tabs; track t.id) {
          <button class="tab" role="tab" [class.active]="tab() === t.id" [attr.aria-selected]="tab() === t.id" (click)="select(t.id)">
            <app-icon [name]="t.icon" [size]="18" /> {{ t.label }}
            @if (t.id === 'alertas' && store.unread()) { <span class="badge-count">{{ store.unread() }}</span> }
            @if (t.id === 'mensajes' && chats().length) { <span class="chip chip-gray">{{ chats().length }}</span> }
          </button>
        }
      </div>

      <div class="panel">
        @switch (tab()) {
          @case ('postulaciones') {
            @for (a of apps(); track a.app.id) {
              <div class="card app">
                <div class="row between">
                  <div>
                    <a [routerLink]="['/empleos', a.app.vacancyId]"><h3 class="mb-0">{{ a.vac?.title }}</h3></a>
                    <p class="small muted mb-0">{{ a.vac?.companyName }} · {{ a.vac?.city }} · enviada {{ timeAgo(a.app.createdAt) }}</p>
                  </div>
                  <span class="chip" [class.chip-green]="a.app.status === 'entrevista'">{{ label[a.app.status] }}</span>
                </div>

                <ol class="funnel" [attr.aria-label]="'Estado: ' + label[a.app.status]">
                  @for (s of order; track s; let i = $index) {
                    <li [class.done]="i <= idx(a.app)" [class.current]="i === idx(a.app)">
                      <span class="dot">@if (i <= idx(a.app)) { <app-icon name="check" [size]="14" /> }</span>
                      <span class="xs">{{ label[s] }}</span>
                    </li>
                  }
                </ol>

                @if (a.app.seenAt) {
                  @if (store.isPro()) {
                    <p class="xs read mb-0"><app-icon name="eye" [size]="14" /> La empresa abrió tu CV el {{ dateTime(a.app.seenAt) }}</p>
                  } @else {
                    <p class="xs muted mb-0"><app-icon name="lock" [size]="14" /> Pro: mira el día y la hora exacta en que abrieron tu CV y el feedback del reclutador.</p>
                  }
                }
                @if (a.app.feedback && store.isPro()) {
                  <div class="alert alert-info small"><app-icon name="message" [size]="18" /> <span><b>Feedback del reclutador:</b> {{ a.app.feedback }}</span></div>
                }
                @if (a.app.chatOpen) {
                  <button class="btn btn-outline btn-sm" (click)="openChat(a.app.id)"><app-icon name="message" [size]="16" /> Abrir chat con la empresa</button>
                }
              </div>
            } @empty {
              <div class="card empty">
                <app-icon name="briefcase" [size]="40" />
                <p><b>Aún no te has postulado.</b><br />Hay {{ store.activeVacancies().length }} vacantes activas esperándote.</p>
                <a routerLink="/empleos" class="btn btn-primary">Buscar empleos</a>
              </div>
            }
          }
          @case ('mensajes') {
            @if (chats().length) {
              <div class="chats">
                <div class="list">
                  @for (c of chats(); track c.app.id) {
                    <button class="conv" [class.on]="chatId() === c.app.id" (click)="chatId.set(c.app.id)">
                      <b>{{ c.vac?.companyName }}</b><span class="xs muted">{{ c.vac?.title }}</span>
                    </button>
                  }
                </div>
                @if (chatId()) { <app-chat [appId]="chatId()!" /> }
              </div>
            } @else {
              <div class="card empty">
                <app-icon name="message" [size]="40" />
                <p><b>Sin conversaciones todavía.</b><br />El chat se activa cuando una empresa muestra interés en tu perfil. Así no compartes tu número antes de tiempo.</p>
              </div>
            }
          }
          @case ('alertas') {
            @for (n of store.myNotifications(); track n.id) {
              <a class="card card-link notif" [class.unread]="!n.read" [routerLink]="n.link">
                <app-icon name="bell" [size]="18" />
                <span>{{ n.text }}<span class="xs muted block">{{ timeAgo(n.at) }}</span></span>
              </a>
            } @empty {
              <div class="card empty"><app-icon name="bell" [size]="40" /><p>No tienes alertas todavía.</p></div>
            }
            @if (!store.isPro()) {
              <p class="xs muted center">Plan gratis: las alertas de vacantes nuevas llegan 24 h después. Con Pro, al instante.</p>
            }
          }
          @case ('perfil') {
            <div class="grid-2">
              <div class="card stack">
                <h3 class="mb-0">Datos</h3>
                <dl class="data">
                  <dt>Correo</dt><dd>{{ u.email }}</dd>
                  <dt>Teléfono</dt><dd>{{ u.phone }}</dd>
                  @if (u.profile; as p) {
                    <dt>Ciudad</dt><dd>{{ p.city }}</dd>
                    <dt>Área</dt><dd>{{ p.area }}</dd>
                    <dt>Experiencia</dt><dd>{{ p.years }} años</dd>
                    <dt>Modalidad</dt><dd>{{ p.modality }}</dd>
                    <dt>Disponibilidad</dt><dd>{{ p.availability }}</dd>
                  }
                </dl>
                <a routerLink="/perfil" class="btn btn-outline">Editar perfil</a>
              </div>
              <div class="card stack ats">
                <h3 class="mb-0">Mi CV</h3>
                @if (u.ats) {
                  <app-score [score]="u.ats.total" />
                  <p class="small muted mb-0">{{ u.ats.fileName }} · evaluado {{ timeAgo(u.ats.at) }}</p>
                } @else {
                  <p class="muted">Aún no evalúas tu CV.</p>
                }
                <a routerLink="/ats" class="btn btn-primary">Ir al Auditor ATS</a>
              </div>
            </div>
          }
        }
      </div>
    </div>
  `,
  styles: `
    .page-head { align-items: flex-end; }
    .page-head h1 { font-size: clamp(1.75rem, 4vw, 2.25rem); }
    .alert { margin-bottom: 16px; }
    .kpis { margin: 16px 0 24px; }
    .kpi small { font-size: .9375rem; color: var(--muted); font-weight: 500; }
    .link { color: var(--primary); font-weight: 600; }
    .panel { display: flex; flex-direction: column; gap: 12px; padding-top: 20px; }
    .app { display: flex; flex-direction: column; gap: 14px; }
    .app .btn { align-self: flex-start; }
    .funnel { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(5, 1fr); }
    .funnel li { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; color: var(--muted); }
    .funnel li::before { content: ''; position: absolute; top: 11px; left: -50%; right: 50%; height: 3px; background: var(--border); z-index: 0; }
    .funnel li:first-child::before { display: none; }
    .funnel li.done::before { background: var(--primary); }
    .dot { position: relative; z-index: 1; width: 24px; height: 24px; border-radius: 50%; background: #fff; border: 2px solid var(--border); display: grid; place-items: center; color: #fff; }
    .done .dot { background: var(--primary); border-color: var(--primary); }
    .current { color: var(--primary) !important; font-weight: 700; }
    .current .dot { outline: 4px solid var(--primary-50); }
    .read { color: var(--cta-700); display: flex; gap: 6px; align-items: center; }
    .xs app-icon { vertical-align: -2px; }
    .chats { display: grid; gap: 12px; }
    @media (min-width: 768px) { .chats { grid-template-columns: 260px 1fr; align-items: start; } }
    .list { display: flex; flex-direction: column; gap: 6px; }
    .conv { text-align: left; display: flex; flex-direction: column; padding: 12px; min-height: 44px; border: 1px solid var(--border); border-radius: 10px; background: #fff; font: inherit; cursor: pointer; transition: border-color .18s; }
    .conv:hover, .conv.on { border-color: var(--primary); }
    .notif { display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; }
    .notif app-icon { color: var(--muted); margin-top: 2px; }
    .notif.unread { border-left: 4px solid var(--primary); }
    .notif.unread app-icon { color: var(--primary); }
    .ats { align-items: flex-start; }
  `,
})
export class CandidatePanel {
  store = inject(Store);
  private router = inject(Router);
  label = STATUS_LABEL;
  order = STATUS_ORDER;
  threshold = CONFIG.atsThreshold;
  proPrice = PRO_PRICE;
  tone = scoreTone;
  toneLabel = TONE_LABEL;
  timeAgo = timeAgo;
  dateTime = dateTime;
  tab = signal<Tab>('postulaciones');
  chatId = signal<string | null>(null);
  tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'postulaciones', label: 'Postulaciones', icon: 'send' },
    { id: 'mensajes', label: 'Mensajes', icon: 'message' },
    { id: 'alertas', label: 'Alertas', icon: 'bell' },
    { id: 'perfil', label: 'Mi perfil', icon: 'user' },
  ];

  apps = computed(() => this.store.myApplications().map((app) => ({ app, vac: this.store.vacancy(app.vacancyId) })));
  chats = computed(() => this.apps().filter((a) => a.app.chatOpen));
  active = computed(() => this.apps().filter((a) => a.app.status !== 'finalizado').length);
  interviews = computed(() => this.apps().filter((a) => a.app.status === 'entrevista').length);
  usedPct = computed(() => Math.min(100, (this.store.applicationsThisMonth() / this.store.applicationLimit()) * 100));

  constructor() {
    if (!this.store.user()?.profile) this.router.navigateByUrl('/perfil');
  }

  idx(a: Application) {
    return STATUS_ORDER.indexOf(a.status);
  }

  select(t: Tab) {
    this.tab.set(t);
    if (t === 'alertas') this.store.markNotificationsRead();
    if (t === 'mensajes' && !this.chatId()) this.chatId.set(this.chats()[0]?.app.id ?? null);
  }

  openChat(id: string) {
    this.chatId.set(id);
    this.tab.set('mensajes');
  }
}
