import { Injectable, signal, computed } from '@angular/core';

export type ReactionKey = 'like' | 'love' | 'wow' | 'laugh';

export type ChatMessage = {
  id: string;
  author: string;
  doc: any;
  createdAt: number;
  updatedAt?: number;
  reactions?: Partial<Record<ReactionKey, number>>;
};

@Injectable({ providedIn: 'root' })
export class ChatStore {
  private _messages = signal<ChatMessage[]>([]);
  messages = computed(() => this._messages());

  add(author: string, doc: any) {
    this._messages.update((arr) => [
      ...arr,
      { id: this.safeId(), author, doc, createdAt: Date.now() },
    ]);
  }

  safeId(): string {
    const c: any = globalThis.crypto;
    if (c?.randomUUID) return c.randomUUID();
    return `m-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }


  update(id: string, doc: any) {
    this._messages.update((arr) =>
      arr.map((m) => (m.id === id ? { ...m, doc, updatedAt: Date.now() } : m))
    );
  }

  get(id: string) {
    return this._messages().find((m) => m.id === id) ?? null;
  }

  toggleReaction(id: string, key: ReactionKey) {
    this._messages.update(arr =>
      arr.map(m => {
        if (m.id !== id) return m;

        const r = { ...(m.reactions ?? {}) };
        const next = (r[key] ?? 0) + 1; // simple: suma (luego hacemos toggle por user)
        r[key] = next;

        return { ...m, reactions: r };
      })
    );
  }
}
