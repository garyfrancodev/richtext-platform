import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RichTextEditorDirective } from '@richtext/adapter-angular';
import {
  createPlatformSchema,
  createSchemaWithDogies,
  createSchemaWithHeaderTemplate,
  createSchemaWithMicroapps,
  createSchemaWithNumberedBullets,
  EditorInstance
} from '@richtext/core';
import { dogiesPlugin } from '@richtext/plugins-dogies';
import { headerTemplatePlugin } from '@richtext/plugins-header-template';
import { inlineCommentsHoverButtonPlugin, inlineCommentsPlugin } from '@richtext/plugins-inline-comments';
import { microappsNodeViewsPlugin, microappsTriggerPlugin } from '@richtext/plugins-microapps';
import {
  numberedBulletsInputRulesFactory,
  numberedBulletsKeymapFactory, numberedBulletsNodeViewsFactory,
  numberedBulletsStyleKeymapFactory
} from '@richtext/plugins-numbered-bullets';
import { schema as basicSchema } from 'prosemirror-schema-basic';

@Component({
  selector: 'app-message-composer',
  standalone: true,
  imports: [CommonModule, RichTextEditorDirective],
  templateUrl: './message-composer.component.html',
  styleUrl: './message-composer.component.css',
})
export class MessageComposerComponent {
  @Output() send = new EventEmitter<any>();

  private inst: EditorInstance | null = null;


  // ✅ config estable (no getter)
  editorCfg = {
    schema: createPlatformSchema(),
    editable: true,
    plugins: [
      (ctx: any) => dogiesPlugin(ctx, { rules: [
          { word: 'mobile', icon: '📱' },
          { word: 'bug', icon: '🐞' },
          { word: 'home', icon: '🏠' },
        ], caseInsensitive: true }),
      (ctx: any) => numberedBulletsInputRulesFactory(ctx),
      (ctx: any) => numberedBulletsKeymapFactory(ctx),
      (ctx:any) => numberedBulletsNodeViewsFactory(ctx), // Mod-Shift-M
      (ctx:any) => headerTemplatePlugin(ctx, { initialItems: 1, markerStyle: 'bubble' }),
      (ctx:any) => microappsTriggerPlugin(ctx, {
        triggers: {
          'task.': { kind: 'task', label: 'task.' },
          'tasks': { kind: 'task', label: 'tasks' },
          'poll.': { kind: 'poll', label: 'poll.' },
          'poll':  { kind: 'poll', label: 'poll' },
        },
        insertSpaceAfterTrigger: true,
      }),
      (ctx:any) => microappsNodeViewsPlugin(ctx, {
        users: [
          { id: '1', name: 'Yerko Manzel', avatarUrl: '' },
          { id: '2', name: 'Gary Franco', avatarUrl: '' },
        ]
      }),
      (ctx:any) => inlineCommentsPlugin(ctx),
      (ctx:any) => inlineCommentsHoverButtonPlugin(ctx, { initiallyEnabled: false }), // ✅ empieza apagado
    ],
    className: 'rt-editor composer-editor',
    config: {},
  };

  onReady(inst: EditorInstance) {
    this.inst = inst;
  }

  // Desktop
  onSendClick(ev: MouseEvent) {
    ev.preventDefault();
    ev.stopPropagation();
    this.sendNow();
  }

  // Mobile iOS/Android (más confiable que click)
  onSendTouch(ev: TouchEvent) {
    ev.preventDefault();
    ev.stopPropagation();
    this.sendNowMobileSafe();
  }

  onSendPointerDown(ev: PointerEvent) {
    if (ev.pointerType !== 'touch') return;
    ev.preventDefault();
    ev.stopPropagation();
    this.sendNowMobileSafe();
  }

  private sendNowMobileSafe() {
    if (!this.inst) return;

    // Espera 1 frame para que el IME confirme lo tipeado
    requestAnimationFrame(() => this.sendNow());
  }

  private sendNow() {
    if (!this.inst) return;

    const text = this.inst.view.state.doc.textContent.trim();
    if (!text) return;

    const json = this.inst.getJSON();
    this.send.emit(json);

    // ✅ limpiar editor sin remount
    const empty = this.emptyDocJSON();
    if (empty) this.inst.setJSON(empty);

    // focus para seguir escribiendo
    requestAnimationFrame(() => this.inst?.focus());
  }

  private emptyDocJSON(): any | null {
    try {
      if (!this.inst) return null;
      const schema = this.inst.view.state.schema;
      return schema.topNodeType.createAndFill()!.toJSON();
    } catch (e) {
      console.error(e);
      return null;
    }
  }
}
