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
          <p class="small muted center">Aún no hay mensajes. Escribe para coordinar la entrevista.</p>
        }
      </div>
      <form class="send" (ngSubmit)="send()">
        <label class="sr-only" for="msg-{{ appId() }}">Mensaje</label>
        <input id="msg-{{ appId() }}" class="input" name="text" [(ngModel)]="text" placeholder="Escribe un mensaje…" autocomplete="off" />
        <button class="btn btn-primary" type="submit" [disabled]="!text.trim()" aria-label="Enviar"><app-icon name="send" [size]="18" /></button>
      </form>
    </div>
  `,
  styles: `
    .chat { display: flex; flex-direction: column; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg); }
    .msgs { display: flex; flex-direction: column; gap: 8px; padding: 14px; max-height: 320px; min-height: 140px; overflow-y: auto; }
    .msg { align-self: flex-start; max-width: 85%; background: #fff; border: 1px solid var(--border); padding: 8px 12px; border-radius: 12px 12px 12px 4px; }
    .msg.me { align-self: flex-end; background: var(--primary); color: #fff; border-color: var(--primary); border-radius: 12px 12px 4px 12px; }
    .msg span { opacity: .75; }
    .send { display: flex; gap: 8px; padding: 10px; border-top: 1px solid var(--border); background: #fff; border-radius: 0 0 var(--radius) var(--radius); }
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
