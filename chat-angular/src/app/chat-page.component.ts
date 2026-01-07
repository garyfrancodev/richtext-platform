import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ChatStore } from './chat.store';
import { MessageComposerComponent } from './message-composer.component';
import { MessageItemComponent } from './message-item.component';

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [CommonModule, MessageComposerComponent, MessageItemComponent],
  templateUrl: './chat-page.component.html',
  styleUrl: './chat-page.component.css',
})
export class ChatPageComponent {
  editingId = signal<string | null>(null);

  editingDoc = computed(() => {
    const id = this.editingId();
    return id ? this.store.get(id)?.doc ?? null : null;
  });

  constructor(public store: ChatStore) {}

  onSend(doc: any) {
    try {
      this.store.add('Gary', doc);
    } catch (e: any) {
      console.error(e);
    }
  }

  startEdit(id: string) {
    this.editingId.set(id);
  }

  cancelEdit() {
    this.editingId.set(null);
  }

  saveEdit(payload: { id: string; doc: any }) {
    this.store.update(payload.id, payload.doc);
    this.editingId.set(null);
  }

  onReact(e: { id: string; key: any }) {
    this.store.toggleReaction(e.id, e.key);
  }

  onMore(id: string) {
    console.log('more menu for', id);
    // luego lo convertimos en menu real (CDK overlay)
  }

}
