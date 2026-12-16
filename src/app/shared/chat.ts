import { Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Store } from '../core/store';
import { Icon } from './icon';
import { dateTime } from './ui';

@Component({
  selector: 'app-chat',
  imports: [FormsModule, Icon],
  template: `
    <div class="chat">
      <div class="msgs" #box aria-live="polite">
        @for (m of messages(); track m.id) {
          <div class="msg" [class.me]="m.fromId === me()">
            <p class="mb-0">{{ m.text }}</p>
            <span class="xs">{{ dateTime(m.at) }}</span>
          </div>
        } @empty {
          <div class="empty">
            <span class="e-ic" aria-hidden="true"><app-icon name="message" [size]="22" /></span>
            <p class="small muted mb-0">Aún no hay mensajes. Escribe para coordinar la entrevista.</p>
          </div>
        }
      </div>
      <form class="send" (ngSubmit)="send()">
        <label class="sr-only" for="msg-{{ appId() }}">Mensaje</label>
        <input id="msg-{{ appId() }}" class="input" name="text" [(ngModel)]="text" placeholder="Escribe un mensaje…" autocomplete="off" enterkeyhint="send" />
        <button class="btn btn-primary send-btn" type="submit" [disabled]="!text.trim()" aria-label="Enviar"><app-icon name="send" [size]="18" /></button>
      </form>
    </div>
  `,
  styles: `
    .chat { display: flex; flex-direction: column; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); overflow: hidden; box-shadow: var(--shadow-sm); }
    .msgs { display: flex; flex-direction: column; gap: 8px; padding: 16px; max-height: 360px; min-height: 180px; overflow-y: auto; overscroll-behavior: contain;
      background: radial-gradient(circle at 1px 1px, var(--border) 1px, transparent 0) 0 0 / 16px 16px, var(--surface-2); }
    .msg { align-self: flex-start; max-width: 85%; background: var(--surface); border: 1px solid var(--border); padding: 8px 12px; border-radius: 16px 16px 16px 6px;
      box-shadow: var(--shadow-xs); overflow-wrap: anywhere; transform-origin: bottom left; animation: bubble .35s var(--ease-spring) both; }
    .msg.me { align-self: flex-end; background: linear-gradient(135deg, #0284c7, var(--primary)); color: #fff; border-color: transparent; border-radius: 16px 16px 6px 16px; transform-origin: bottom right; }
    .msg span { display: block; margin-top: 2px; opacity: .75; font-size: .75rem; }
    .msg.me span { text-align: right; }
    @keyframes bubble { from { opacity: 0; transform: scale(.85) translateY(6px); } }
    .empty { margin: auto; display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; max-width: 32ch; }
    .e-ic { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: var(--tint); color: var(--link); }
    .send { display: flex; gap: 8px; padding: 10px; border-top: 1px solid var(--border); background: var(--surface); }
    .send .input { border-radius: 999px; padding-inline: 18px; }
    .send-btn { width: 46px; min-height: 46px; padding: 0; border-radius: 50%; flex-shrink: 0; }
  `,
})
export class Chat {
  private store = inject(Store);
  appId = input.required<string>();
  me = computed(() => this.store.user()?.id);
  messages = computed(() => this.store.messagesFor(this.appId()));
  text = '';
  dateTime = dateTime;
  private box = viewChild<ElementRef<HTMLElement>>('box');

  constructor() {
    effect(() => {
      this.messages();
      queueMicrotask(() => {
        const el = this.box()?.nativeElement;
        if (el) el.scrollTop = el.scrollHeight;
      });
    });
  }

  send() {
    const t = this.text.trim();
    if (!t) return;
    this.store.sendMessage(this.appId(), t);
    this.text = '';
  }
}
