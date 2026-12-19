import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { STATUS_LABEL, STATUS_ORDER } from '../core/config';
import { Store } from '../core/store';
import { Chat } from '../shared/chat';
import { Icon } from '../shared/icon';
import { Avatar, EmptyState, scoreTone, timeAgo } from '../shared/ui';

type Sort = 'ats' | 'years' | 'recent';

@Component({
  selector: 'app-applicants',
  imports: [FormsModule, RouterLink, Icon, Chat, Avatar, EmptyState],
  template: `
    <div class="container">
      <a routerLink="/empresa" class="back"><app-icon name="chevronLeft" [size]="18" /> Mis vacantes</a>
      @if (store.loading()) {
        <div aria-busy="true" aria-label="Cargando postulantes">
          <span class="sk sk-title" style="width:min(380px,80%);height:32px;margin:8px 0 12px"></span>
          <span class="sk sk-line" style="width:160px"></span>
          <div class="list">
            @for (s of [0, 1, 2]; track s) {
              <div class="card sk-row"><span class="sk sk-circle" style="width:44px;height:44px"></span><div class="grow"><span class="sk sk-line" style="width:40%"></span><span class="sk sk-line" style="width:60%;margin-top:8px"></span></div><span class="sk" style="width:56px;height:44px;border-radius:12px"></span></div>
            }
          </div>
        </div>
      } @else if (vac(); as v) {
        <div class="head">
          <div>
            <h1>{{ v.title }}</h1>
            <p class="muted mb-0 sub"><span><app-icon name="pin" [size]="15" /> {{ v.city }}</span><span><app-icon name="users" [size]="15" /> {{ all().length }} postulante{{ all().length === 1 ? '' : 's' }}</span></p>
          </div>
          <label class="sort">
            <span class="label">Ordenar por</span>
            <select class="select" [ngModel]="sort()" (ngModelChange)="sort.set($event)" [disabled]="!advanced()">
              <option value="ats">Mayor puntaje ATS</option>
              <option value="years">Años de experiencia</option>
              <option value="recent">Más recientes</option>
            </select>
          </label>
        </div>
        @if (!advanced()) {
          <p class="xs muted"><app-icon name="lock" [size]="13" /> Orden por puntaje ATS. Ordenar por experiencia o fecha es parte del <a routerLink="/planes" [queryParams]="{ para: 'empresas' }">Plan Pyme</a>.</p>
        }

        <div class="list">
          @for (row of visible(); track row.app.id; let k = $index) {
            @let a = row.app; @let c = row.user;
            <div class="card person rise" [style.--i]="k" [class.open]="openId() === a.id" [class.new]="a.status === 'enviado'">
              <button class="summary" (click)="toggle(a.id)" [attr.aria-expanded]="openId() === a.id" [attr.aria-controls]="'det-' + a.id">
                <app-avatar class="round" [name]="c.name" [src]="c.avatarUrl" />
                <span class="who">
                  <b>{{ c.name }}</b>
                  @if (c.plan === 'pro') { <span class="chip chip-pro"><app-icon name="star" [size]="12" /> Destacado</span> }
                  @if (a.status === 'enviado') { <span class="new-dot" title="Sin ver"></span> }
                  <span class="xs muted block">{{ c.profile?.city }} · {{ c.profile?.years }} {{ c.profile?.years === 1 ? 'año' : 'años' }} · {{ timeAgo(a.createdAt) }}</span>
                </span>
                <span [class]="'score-pill ' + tone(c.ats?.total)">
                  <b>{{ c.ats?.total ?? '—' }}</b><span class="xs">ATS</span>
                </span>
                <span class="chip st" [class.chip-gray]="a.status === 'enviado'" [class.chip-green]="a.status === 'entrevista'">{{ label[a.status] }}</span>
                <app-icon name="chevronRight" class="chev" />
              </button>

              @if (openId() === a.id) {
                <div class="detail" [id]="'det-' + a.id">
                  <div class="grid-2">
                    <div class="stack">
                      <div>
                        <p class="label">Respuestas a preguntas filtro</p>
                        @for (q of v.questions; track q; let i = $index) {
                          <p class="small qa">{{ q }} <b [class.no]="a.answers[i] === 'No'" [class.yes]="a.answers[i] === 'Sí'">{{ a.answers[i] }}</b></p>
                        } @empty { <p class="small muted mb-0">Esta vacante no tiene preguntas filtro.</p> }
                      </div>
                      <div>
                        <p class="label">Contacto</p>
                        @if (a.chatOpen) { <p class="small mb-0 contact"><span>{{ c.email }}</span><span>{{ c.phone }}</span></p> }
                        @else { <p class="small muted mb-0"><app-icon name="lock" [size]="14" /> Se muestra al abrir el chat (protege al candidato).</p> }
                      </div>
                      @if (c.ats?.cvPath; as path) {
                        <button class="btn btn-outline btn-sm cv" (click)="store.openCv(path)"><app-icon name="file" [size]="16" /> Ver CV</button>
                      }
                      <div>
                        <p class="label">Mover a</p>
                        <div class="statuses" role="group" aria-label="Estado del postulante">
                          @for (s of order; track s) {
                            <button class="stb" [class.on]="a.status === s" [attr.aria-pressed]="a.status === s" (click)="store.setStatus(a.id, s, 'Estado cambiado a ' + label[s] + '. Notificamos al candidato.')">{{ label[s] }}</button>
                          }
                        </div>
                        <p class="xs muted mb-0">El candidato recibe una notificación con cada cambio.</p>
                      </div>
                      <div class="field">
                        <label class="label" [for]="'fb' + a.id">Feedback para el candidato</label>
                        <div class="fb">
                          <input class="input" [id]="'fb' + a.id" #fb [value]="a.feedback ?? ''" placeholder="Ej. Buen perfil, nos falta experiencia en CRM" />
                          <button class="btn btn-outline btn-sm" (click)="store.setFeedback(a.id, fb.value.trim())">Guardar</button>
                        </div>
                      </div>
                    </div>
                    <div class="stack">
                      @if (a.chatOpen) {
                        <p class="label mb-0">Chat</p>
                        <app-chat [appId]="a.id" />
                      } @else {
                        <app-empty icon="message" title="Chat cerrado" text='Abre el chat para coordinar la entrevista. Se activa también al moverlo a "Entrevista".'>
                          <button class="btn btn-primary btn-sm" (click)="store.openChat(a.id)"><app-icon name="message" [size]="16" /> Abrir chat</button>
                        </app-empty>
                      }
                    </div>
                  </div>
                </div>
              }
            </div>
          } @empty {
            <app-empty icon="users" title="Aún no hay postulantes" text="Te avisaremos cuando llegue el primero. Las vacantes con salario visible reciben más postulaciones." />
          }
        </div>

        @if (hidden() > 0) {
          <div class="card upsell reveal">
            <span class="u-ic"><app-icon name="lock" /></span>
            <span class="grow"><b>{{ hidden() }} postulante{{ hidden() > 1 ? 's' : '' }} más</b> no se muestra{{ hidden() > 1 ? 'n' : '' }}. El Plan Emprendedor muestra hasta {{ plan().visible }} por vacante.</span>
            <a routerLink="/planes" [queryParams]="{ para: 'empresas' }" class="btn btn-primary btn-sm">Ver todos con Pyme</a>
          </div>
        }
      } @else {
        <app-empty class="gone" icon="briefcase" title="Vacante no encontrada" text="Puede que esté cerrada o que no pertenezca a tu empresa.">
          <a routerLink="/empresa" class="btn btn-primary">Volver a mis vacantes</a>
        </app-empty>
      }
    </div>
  `,
  styles: `
    .head { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-end; justify-content: space-between; margin: 8px 0 8px; }
    h1 { font-size: clamp(1.625rem, 3.6vw, 2.25rem); margin: 0 0 6px; }
    .sub { display: flex; flex-wrap: wrap; gap: 4px 16px; }
    .sub span { display: inline-flex; align-items: center; gap: 5px; }
    .sort { display: flex; flex-direction: column; gap: 6px; min-width: 220px; }
    @media (max-width: 559px) { .sort { width: 100%; } }
    .xs app-icon { vertical-align: -2px; }
    .list { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
    .sk-row { display: flex; gap: 12px; align-items: center; }
    .person { padding: 0; overflow: hidden; transition: border-color .2s, box-shadow .3s var(--ease-out); }
    .person.open { border-color: var(--tint-border); box-shadow: var(--shadow-md); }
    .person.new { border-left: 3px solid var(--secondary); }
    .summary { width: 100%; display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; padding: 14px 16px; min-height: 72px;
      background: none; border: 0; font: inherit; text-align: left; cursor: pointer; color: inherit; transition: background-color .2s; }
    .summary:hover { background: var(--surface-2); }
    .summary > .st, .chev { display: none; }
    @media (min-width: 640px) { .summary { grid-template-columns: auto 1fr auto auto auto; } .summary > .st, .chev { display: inline-flex; } }
    .chev { color: var(--subtle); transition: transform .3s var(--ease-out); }
    .open .chev { transform: rotate(90deg); }
    .who { min-width: 0; }
    .who b { margin-right: 6px; }
    .new-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--secondary); vertical-align: 2px; margin-left: 2px; box-shadow: 0 0 0 3px var(--tint); }
    .detail { padding: 20px 16px; border-top: 1px solid var(--border); background: var(--surface-2); transition: opacity .3s ease, transform .35s var(--ease-out); }
    @starting-style { .detail { opacity: 0; transform: translateY(-6px); } }
    @media (min-width: 768px) { .detail { padding: 24px; } }
    .label { margin: 0 0 8px; }
    .qa { margin: 0 0 6px; display: flex; justify-content: space-between; gap: 12px; padding: 8px 12px; border-radius: 10px; background: var(--surface); border: 1px solid var(--border); }
    .yes { color: var(--cta-ink); } .no { color: var(--danger-ink); }
    .contact { display: flex; flex-direction: column; gap: 2px; font-weight: 600; overflow-wrap: anywhere; }
    .cv { align-self: flex-start; }
    .statuses { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
    .stb { min-height: 38px; padding: 0 14px; border-radius: 999px; border: 1.5px solid var(--border-strong); background: var(--surface); color: var(--muted);
      font: inherit; font-size: .875rem; font-weight: 700; cursor: pointer; transition: background-color .2s, color .2s, border-color .2s, transform .15s; }
    .stb:hover { border-color: var(--link); color: var(--link); }
    .stb:active { transform: scale(.95); }
    .stb.on { background: var(--primary); border-color: var(--primary); color: #fff; box-shadow: 0 4px 12px -4px rgb(3 105 161 / .6); }
    @media (pointer: coarse) { .stb { min-height: 44px; } }
    .fb { display: flex; gap: 8px; }
    .fb .input { flex: 1; min-width: 0; }
    .upsell { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; margin-top: 14px; background: var(--tint); border-color: var(--tint-border); }
    .u-ic { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: var(--surface); color: var(--link); }
    .gone { margin-top: 16px; }
  `,
})
export class Applicants {
  store = inject(Store);
  id = input.required<string>();
  label = STATUS_LABEL;
  order = STATUS_ORDER;
  timeAgo = timeAgo;
  sort = signal<Sort>('ats');
  openId = signal<string | null>(null);

  vac = computed(() => {
    const v = this.store.vacancy(this.id());
    return v?.companyId === this.store.user()?.id ? v : undefined;
  });
  plan = this.store.companyPlan;
  advanced = computed(() => this.plan().advancedSort);

  /** Pro primero (perfil destacado), luego el criterio elegido. */
  all = computed(() => {
    const key = this.sort();
    const by = (r: ReturnType<Store['applicantsFor']>[number]) =>
      key === 'ats' ? r.user.ats?.total ?? 0 : key === 'years' ? r.user.profile?.years ?? 0 : Date.parse(r.app.createdAt);
    return this.store
      .applicantsFor(this.id())
      .sort((a, b) => Number(b.user.plan === 'pro') - Number(a.user.plan === 'pro') || by(b) - by(a));
  });
  /** La base ya entrega solo las que el plan deja ver; el total incluye las ocultas. */
  visible = this.all;
  hidden = computed(() => Math.max(0, (this.store.applicationCounts().get(this.id())?.total ?? 0) - this.all().length));

  tone = scoreTone;

  toggle(id: string) {
    const open = this.openId() === id ? null : id;
    this.openId.set(open);
    if (open) this.store.markSeen(open);
  }
}
