import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CONFIG, STATUS_LABEL, STATUS_ORDER } from '../core/config';
import { Application } from '../core/models';
import { Store } from '../core/store';
import { Chat } from '../shared/chat';
import { AvatarUpload } from '../shared/avatar-upload';
import { PushToggle } from '../shared/push-toggle';
import { Icon } from '../shared/icon';
import { Avatar, CV_LINK, EmptyState, Score, TONE_LABEL, dateTime, scoreTone, timeAgo } from '../shared/ui';

type Tab = 'postulaciones' | 'mensajes' | 'alertas' | 'perfil';

@Component({
  selector: 'app-candidate-panel',
  imports: [RouterLink, Icon, Score, Chat, Avatar, AvatarUpload, EmptyState, PushToggle],
  template: `
    @let u = store.user()!;
    <div class="container">
      <div class="page-head hello">
        <div class="who">
          <app-avatar-upload [name]="u.name" [round]="true" label="Cambiar foto de perfil" />
          <div>
            <h1>Hola, {{ u.name.split(' ')[0] }}</h1>
            <p class="mb-0">
              @if (u.profile; as p) { <app-icon name="pin" [size]="16" /> Buscando en <b>{{ p.city }}</b> · {{ p.area }} }
              @else { <a routerLink="/perfil">Completa tu perfil</a> para recibir alertas de tu zona. }
            </p>
          </div>
        </div>
        @if (store.isPro()) { <span class="chip chip-pro pro-badge"><app-icon name="star" [size]="14" /> Candidato Pro</span> }
        @else { <a routerLink="/planes" class="btn btn-pro btn-sm"><app-icon name="zap" [size]="16" /> Hazte Pro · \${{ proPrice() }}</a> }
      </div>

      @if (store.myPendingPayment()) {
        <div class="alert alert-info small rise"><app-icon name="clock" [size]="18" /> Tu pago está en verificación. Activaremos tu plan apenas se confirme.</div>
      }

      <app-push-toggle />

      @if (!u.ats) {
        <div class="card cta-card rise">
          <span class="cta-ic"><app-icon name="filePlus" [size]="20" /></span>
          <div><b>¿Aún no tienes CV?</b><p class="small muted mb-0">Escríbenos por WhatsApp y te lo hacemos con un formato que pasa los filtros ATS.</p></div>
          <a [href]="cvUrl" target="_blank" rel="noopener" class="btn btn-primary btn-sm"><app-icon name="filePlus" [size]="16" /> Crear mi CV</a>
        </div>
      }

      <div class="kpis">
        <div class="card kpi rise">
          <span class="k-ic"><app-icon name="send" [size]="18" /></span>
          <span class="muted small">Postulaciones este mes</span>
          <b>{{ store.applicationsThisMonth() }}<small>{{ store.isPro() ? '' : ' / ' + store.applicationLimit() }}</small></b>
          @if (!store.isPro()) { <div class="bar"><span [style.width.%]="usedPct()"></span></div> }
          @else { <span class="xs muted">Ilimitadas con Pro</span> }
        </div>
        <div class="card kpi rise" style="--i:1">
          <span class="k-ic green"><app-icon name="trending" [size]="18" /></span>
          <span class="muted small">En proceso</span>
          <b>{{ active() }}</b>
          <span class="xs muted">{{ interviews() }} en entrevista</span>
        </div>
        <a class="card kpi card-link rise" style="--i:2" routerLink="/ats">
          <span class="k-ic pro"><app-icon name="sparkles" [size]="18" /></span>
          <span class="muted small">Puntaje ATS</span>
          @if (u.ats) {
            <b [class]="'tone-' + tone(u.ats.total)">{{ u.ats.total }}<small> / 90</small></b>
            <span class="xs muted">{{ u.ats.total < threshold ? 'Mejóralo para destacar →' : toneLabel[tone(u.ats.total)] }}</span>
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
            @if (t.id === 'mensajes' && chats().length) { <span class="chip chip-gray cnt">{{ chats().length }}</span> }
          </button>
        }
      </div>

      <div class="panel" role="tabpanel">
        @if (store.loading()) {
          @for (s of [0, 1]; track s) {
            <div class="card app" aria-hidden="true">
              <div class="row between"><div class="grow"><span class="sk sk-title" style="width:55%"></span><span class="sk sk-line" style="width:40%;margin-top:10px"></span></div><span class="sk sk-pill"></span></div>
              <span class="sk" style="height:44px;border-radius:12px"></span>
            </div>
          }
        } @else {
          @switch (tab()) {
            @case ('postulaciones') {
              @for (a of apps(); track a.app.id; let i = $index) {
                <div class="card app rise" [style.--i]="i">
                  <div class="app-head">
                    @if (a.vac) { <app-avatar [name]="a.vac.companyName" [src]="a.vac.companyAvatar" /> }
                    <div class="grow">
                      <a class="app-t" [routerLink]="['/empleos', a.app.vacancyId]">{{ a.vac?.title }}</a>
                      <p class="small muted mb-0">{{ a.vac?.companyName }} · {{ a.vac?.city }} · enviada {{ timeAgo(a.app.createdAt) }}</p>
                    </div>
                    <span class="chip st" [class.chip-green]="a.app.status === 'entrevista'" [class.chip-gray]="a.app.status === 'finalizado'">{{ label[a.app.status] }}</span>
                  </div>

                  <ol class="funnel" [attr.aria-label]="'Estado: ' + label[a.app.status]">
                    @for (s of order; track s; let j = $index) {
                      <li [class.done]="j <= idx(a.app)" [class.current]="j === idx(a.app)" [style.--j]="j">
                        <span class="dot">@if (j <= idx(a.app)) { <app-icon name="check" [size]="13" /> }</span>
                        <span class="xs">{{ label[s] }}</span>
                      </li>
                    }
                  </ol>

                  @if (a.app.seenAt) {
                    @if (store.isPro()) {
                      <p class="xs read mb-0"><app-icon name="eye" [size]="14" /> La empresa abrió tu CV el {{ dateTime(a.app.seenAt) }}</p>
                    } @else {
                      <p class="xs pro-hint mb-0"><app-icon name="lock" [size]="14" /> Pro: mira el día y la hora exacta en que abrieron tu CV y el feedback del reclutador.</p>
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
                <app-empty icon="briefcase" title="Aún no te has postulado" [text]="'Hay ' + store.activeVacancies().length + ' vacantes activas esperándote.'">
                  <a routerLink="/empleos" class="btn btn-primary">Buscar empleos <app-icon name="arrowRight" [size]="18" /></a>
                </app-empty>
              }
            }
            @case ('mensajes') {
              @if (chats().length) {
                <div class="chats fade">
                  <div class="list">
                    @for (c of chats(); track c.app.id) {
                      <button class="conv" [class.on]="chatId() === c.app.id" (click)="chatId.set(c.app.id)" [attr.aria-pressed]="chatId() === c.app.id">
                        @if (c.vac) { <app-avatar class="sm" [name]="c.vac.companyName" [src]="c.vac.companyAvatar" /> }
                        <span class="conv-t"><b>{{ c.vac?.companyName }}</b><span class="xs muted">{{ c.vac?.title }}</span></span>
                      </button>
                    }
                  </div>
                  @if (chatId()) { <app-chat [appId]="chatId()!" /> }
                </div>
              } @else {
                <app-empty icon="message" title="Sin conversaciones todavía"
                  text="El chat se activa cuando una empresa muestra interés en tu perfil. Así no compartes tu número antes de tiempo." />
              }
            }
            @case ('alertas') {
              @for (n of store.myNotifications(); track n.id; let i = $index) {
                <a class="card card-link notif rise" [style.--i]="i" [class.unread]="!n.read" [routerLink]="n.link">
                  <span class="n-ic"><app-icon name="bell" [size]="18" /></span>
                  <span class="grow">{{ n.text }}<span class="xs muted block">{{ timeAgo(n.at) }}</span></span>
                  <app-icon name="chevronRight" [size]="18" class="chev" />
                </a>
              } @empty {
                <app-empty icon="bell" title="No tienes alertas todavía" text="Te avisaremos aquí cuando publiquen vacantes en tu zona o cambie el estado de tus postulaciones." />
              }
              @if (!store.isPro()) {
                <p class="xs muted center"><app-icon name="clock" [size]="14" /> Plan gratis: las alertas de vacantes nuevas llegan 24 h después. Con Pro, al instante.</p>
              }
            }
            @case ('perfil') {
              <div class="grid-2 fade">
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
                    <div class="cv-row">
                      <app-score [score]="u.ats.total" />
                      <p class="small muted mb-0"><app-icon name="file" [size]="14" /> {{ u.ats.fileName }}<br />evaluado {{ timeAgo(u.ats.at) }}</p>
                    </div>
                  } @else {
                    <p class="muted mb-0">Aún no evalúas tu CV. Las empresas ordenan a los postulantes por puntaje ATS.</p>
                  }
                  <a routerLink="/ats" class="btn btn-primary">Ir al Auditor ATS</a>
                </div>
              </div>
            }
          }
        }
      </div>
    </div>
  `,
  styles: `
    .hello { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between; }
    .who { display: flex; gap: 16px; align-items: center; min-width: 0; }
    .hello h1 { font-size: clamp(1.625rem, 4vw, 2.25rem); margin: 0 0 2px; }
    .hello p app-icon { vertical-align: -3px; color: var(--link); }
    .pro-badge { padding: 6px 12px; }
    .alert { margin-bottom: 16px; }
    .kpis { margin: 12px 0 28px; }
    .link { color: var(--link); font-weight: 700; }
    .cnt { padding: 0 8px; }
    .panel { display: flex; flex-direction: column; gap: 12px; padding-top: 20px; min-height: 240px; }
    .app { display: flex; flex-direction: column; gap: 16px; }
    .app .btn { align-self: flex-start; }
    .app-head { display: flex; gap: 12px; align-items: flex-start; }
    .app-t { display: block; font-weight: 800; font-size: 1.0625rem; color: var(--heading); line-height: 1.3; }
    .st { flex-shrink: 0; }
    /* En móvil el embudo ya muestra el estado: se oculta el chip y se achican las etiquetas. */
    @media (max-width: 480px) { .st { display: none; } .funnel .xs { font-size: .6875rem; } }
    .funnel { list-style: none; padding: 12px 4px 0; margin: 0; display: grid; grid-template-columns: repeat(5, 1fr); column-gap: 4px; border-top: 1px dashed var(--border); }
    .funnel li { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; color: var(--subtle); line-height: 1.25; }
    .funnel li::before { content: ''; position: absolute; top: 11px; left: -50%; right: 50%; height: 3px; background: var(--track); z-index: 0; }
    .funnel li::after { content: ''; position: absolute; top: 11px; left: -50%; right: 50%; height: 3px; background: var(--primary); z-index: 0; transform: scaleX(0); transform-origin: left; }
    .funnel li.done::after { transform: scaleX(1); animation: grow .45s var(--ease-out) both; animation-delay: calc(var(--j) * 120ms + 200ms); }
    .funnel li:first-child::before, .funnel li:first-child::after { display: none; }
    .dot { position: relative; z-index: 1; width: 24px; height: 24px; border-radius: 50%; background: var(--surface); border: 2px solid var(--border-strong); display: grid; place-items: center; color: #fff; }
    .done .dot { background: var(--primary); border-color: var(--primary); animation: pop .4s var(--ease-spring) both; animation-delay: calc(var(--j) * 120ms + 200ms); }
    .funnel li.current { color: var(--link); font-weight: 800; }
    .current .dot { box-shadow: 0 0 0 5px var(--tint); }
    .read { color: var(--cta-ink); display: flex; gap: 6px; align-items: center; font-weight: 600; }
    .pro-hint { color: var(--pro-ink); display: flex; gap: 6px; align-items: flex-start; padding: 8px 10px; border-radius: 10px; background: var(--pro-tint); }
    .pro-hint app-icon { margin-top: 2px; }
    .xs app-icon { vertical-align: -2px; }
    .chats { display: grid; gap: 12px; }
    @media (min-width: 768px) { .chats { grid-template-columns: 280px 1fr; align-items: start; } }
    .list { display: flex; flex-direction: column; gap: 6px; }
    .conv { text-align: left; display: flex; gap: 10px; align-items: center; padding: 10px 12px; min-height: 56px; border: 1px solid var(--border); border-radius: 14px;
      background: var(--surface); font: inherit; color: inherit; cursor: pointer; transition: border-color .2s, background-color .2s, box-shadow .2s; }
    .conv:hover { border-color: var(--tint-border); }
    .conv.on { border-color: var(--link); background: var(--tint); box-shadow: var(--shadow-sm); }
    .conv-t { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
    .conv-t span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .notif { display: flex; gap: 12px; align-items: center; padding: 14px 16px; }
    .n-ic { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: var(--surface-2); color: var(--muted); flex-shrink: 0; }
    .notif.unread { border-color: var(--tint-border); background: linear-gradient(90deg, var(--tint), var(--surface) 60%); }
    .notif.unread .n-ic { background: var(--primary); color: #fff; }
    .chev { color: var(--subtle); }
    .cv-row { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
    .cv-row app-score { --s: 112px; }
    .ats { align-items: flex-start; }
  `,
})
export class CandidatePanel {
  store = inject(Store);
  private router = inject(Router);
  label = STATUS_LABEL;
  order = STATUS_ORDER;
  threshold = CONFIG.atsThreshold;
  cvUrl = CV_LINK;
  proPrice = this.store.proPrice;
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
