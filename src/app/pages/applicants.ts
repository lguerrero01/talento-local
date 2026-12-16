import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { STATUS_LABEL, STATUS_ORDER } from '../core/config';
import { Store } from '../core/store';
import { Chat } from '../shared/chat';
import { Icon } from '../shared/icon';
import { initials, scoreTone, timeAgo } from '../shared/ui';

type Sort = 'ats' | 'years' | 'recent';

@Component({
  selector: 'app-applicants',
  imports: [FormsModule, RouterLink, Icon, Chat],
  template: `
    <div class="container">
      @if (vac(); as v) {
        <a routerLink="/empresa" class="back row"><app-icon name="chevronLeft" [size]="18" /> Mis vacantes</a>
        <div class="row between head">
          <div>
            <h1>{{ v.title }}</h1>
            <p class="muted mb-0">{{ v.city }} · {{ all().length }} postulante{{ all().length === 1 ? '' : 's' }}</p>
          </div>
          <label class="row sort">
            <span class="label">Ordenar por</span>
            <select class="select" [ngModel]="sort()" (ngModelChange)="sort.set($event)" [disabled]="!advanced()">
              <option value="ats">Mayor puntaje ATS</option>
              <option value="years">Años de experiencia</option>
              <option value="recent">Más recientes</option>
            </select>
          </label>
        </div>
        @if (!advanced()) {
          <p class="xs muted">Orden por puntaje ATS. Ordenar por experiencia o fecha es parte del <a routerLink="/planes" [queryParams]="{ para: 'empresas' }">Plan Pyme</a>.</p>
        }

        <div class="list">
          @for (row of visible(); track row.app.id) {
            @let a = row.app; @let c = row.user;
            <div class="card person" [class.open]="openId() === a.id">
              <button class="summary" (click)="toggle(a.id)" [attr.aria-expanded]="openId() === a.id">
                <span class="avatar round">{{ initials(c.name) }}</span>
                <span class="who">
                  <b>{{ c.name }}</b>
                  @if (c.plan === 'pro') { <span class="chip chip-pro"><app-icon name="star" [size]="12" /> Destacado</span> }
                  <span class="xs muted block">{{ c.profile?.city }} · {{ c.profile?.years }} {{ c.profile?.years === 1 ? 'año' : 'años' }} · {{ timeAgo(a.createdAt) }}</span>
                </span>
                <span [class]="'ats ' + tone(c.ats?.total)">
                  <b>{{ c.ats?.total ?? '—' }}</b><span class="xs">ATS</span>
                </span>
                <span class="chip" [class.chip-gray]="a.status === 'enviado'">{{ label[a.status] }}</span>
                <app-icon [name]="openId() === a.id ? 'chevronLeft' : 'chevronRight'" class="chev" />
              </button>

              @if (openId() === a.id) {
                <div class="detail">
                  <div class="grid-2">
                    <div class="stack">
                      <div>
                        <p class="label">Respuestas a preguntas filtro</p>
                        @for (q of v.questions; track q; let i = $index) {
                          <p class="small mb-0">{{ q }} <b [class.no]="a.answers[i] === 'No'">{{ a.answers[i] }}</b></p>
                        }
                      </div>
                      <div>
                        <p class="label">Contacto</p>
                        @if (a.chatOpen) { <p class="small mb-0">{{ c.email }} · {{ c.phone }}</p> }
                        @else { <p class="small muted mb-0"><app-icon name="lock" [size]="14" /> Se muestra al abrir el chat (protege al candidato).</p> }
                      </div>
                      @if (c.ats?.cvPath; as path) {
                        <button class="btn btn-outline btn-sm cv" (click)="store.openCv(path)"><app-icon name="file" [size]="16" /> Ver CV</button>
                      }
                      <div>
                        <p class="label">Mover a</p>
                        <div class="row statuses">
                          @for (s of order; track s) {
                            <button class="btn btn-sm" [class.btn-primary]="a.status === s" [class.btn-outline]="a.status !== s" (click)="store.setStatus(a.id, s, 'Estado cambiado a ' + label[s] + '. Notificamos al candidato.')">{{ label[s] }}</button>
                          }
                        </div>
                        <p class="xs muted mb-0">El candidato recibe una notificación con cada cambio.</p>
                      </div>
                      <div class="field">
                        <label class="label" [for]="'fb' + a.id">Feedback para el candidato</label>
                        <div class="row nowrap">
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
                        <div class="card empty">
                          <app-icon name="message" [size]="32" />
                          <p class="small">Abre el chat para coordinar la entrevista. Se activa también al moverlo a "Entrevista".</p>
                          <button class="btn btn-primary btn-sm" (click)="store.openChat(a.id)">Abrir chat</button>
                        </div>
                      }
                    </div>
                  </div>
                </div>
              }
            </div>
          } @empty {
            <div class="card empty"><app-icon name="users" [size]="40" /><p><b>Aún no hay postulantes.</b><br />Te avisaremos cuando llegue el primero.</p></div>
          }
        </div>

        @if (hidden() > 0) {
          <div class="card upsell">
            <app-icon name="lock" />
            <span><b>{{ hidden() }} postulante{{ hidden() > 1 ? 's' : '' }} más</b> no se muestra{{ hidden() > 1 ? 'n' : '' }}. El Plan Emprendedor muestra hasta {{ plan().visible }} por vacante.</span>
            <a routerLink="/planes" [queryParams]="{ para: 'empresas' }" class="btn btn-primary btn-sm">Ver todos con Pyme</a>
          </div>
        }
      } @else {
        <div class="card empty" style="margin-top:32px"><p>Vacante no encontrada.</p><a routerLink="/empresa" class="btn btn-primary">Volver</a></div>
      }
    </div>
  `,
  styles: `
    .back { margin: 24px 0 12px; gap: 4px; font-weight: 600; display: inline-flex; }
    .head { align-items: flex-end; margin-bottom: 8px; }
    h1 { font-size: clamp(1.5rem, 3.5vw, 2rem); margin: 0 0 4px; }
    .sort .select { width: auto; }
    .list { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
    .person { padding: 0; overflow: hidden; }
    .person.open { border-color: var(--primary); }
    .summary { width: 100%; display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; padding: 14px 16px; background: none; border: 0; font: inherit; text-align: left; cursor: pointer; color: inherit; }
    .summary:hover { background: var(--bg); }
    .summary > .chip, .chev { display: none; }
    @media (min-width: 640px) { .summary { grid-template-columns: auto 1fr auto auto auto; } .summary > .chip, .chev { display: inline-flex; } }
    .who b { margin-right: 6px; }
    .ats { display: flex; flex-direction: column; align-items: center; min-width: 56px; padding: 4px 8px; border-radius: 10px; line-height: 1.1; background: #f1f5f9; color: var(--muted); }
    .ats b { font-size: 1.25rem; }
    .ats.good { background: var(--cta-50); color: var(--cta-700); }
    .ats.mid { background: var(--warn-50); color: var(--warn); }
    .ats.low { background: var(--danger-50); color: var(--danger); }
    .chev { color: var(--muted); }
    .detail { padding: 16px; border-top: 1px solid var(--border); background: #fcfeff; }
    .label { margin: 0 0 6px; }
    .no { color: var(--danger); }
    .cv { align-self: flex-start; }
    .statuses { gap: 6px; margin-bottom: 4px; }
    .nowrap { flex-wrap: nowrap; }
    .upsell { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-top: 12px; background: var(--primary-50); border-color: var(--border-strong); }
  `,
})
export class Applicants {
  store = inject(Store);
  id = input.required<string>();
  label = STATUS_LABEL;
  order = STATUS_ORDER;
  initials = initials;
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
  visible = computed(() => this.all().slice(0, this.plan().visible));
  hidden = computed(() => this.all().length - this.visible().length);

  tone = scoreTone;

  toggle(id: string) {
    const open = this.openId() === id ? null : id;
    this.openId.set(open);
    if (open) this.store.markSeen(open);
  }
}
