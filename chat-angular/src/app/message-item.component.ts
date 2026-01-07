import { Component, EventEmitter, Input, Output } from '@angular/core';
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
import { inlineCommentsHoverButtonPlugin, inlineCommentsPlugin, setInlineCommentsHoverEnabled } from '@richtext/plugins-inline-comments';
import { microappsNodeViewsPlugin, microappsTriggerPlugin } from '@richtext/plugins-microapps';
import {
  numberedBulletsInputRulesFactory,
  numberedBulletsKeymapFactory, numberedBulletsNodeViewsFactory,
  numberedBulletsStyleKeymapFactory
} from '@richtext/plugins-numbered-bullets';
import { schema as basicSchema } from 'prosemirror-schema-basic';
import { TextSelection } from 'prosemirror-state';
import { ChatMessage, ReactionKey } from './chat.store';

@Component({
  selector: 'app-message-item',
  standalone: true,
  imports: [CommonModule, RichTextEditorDirective],
  templateUrl: './message-item.component.html',
  styleUrl: './message-item.component.css',
})
export class MessageItemComponent {
  @Input({ required: true }) message!: ChatMessage;
  @Input() isEditing = false;

  @Output() edit = new EventEmitter<string>();
  @Output() cancel = new EventEmitter<void>();
  @Output() save = new EventEmitter<{ id: string; doc: any }>();
  @Output() react = new EventEmitter<{ id: string; key: ReactionKey }>();
  @Output() more = new EventEmitter<string>();

  private editInst: EditorInstance | null = null;
  private lastJson: any | null = null;
  viewerCfg: any;
  editCfg: any;

  ngOnInit() {
    this.rebuildCfgs();
  }

  ngOnChanges() {
    this.rebuildCfgs();

    // Si el padre apaga edición y el editor ya existe, apaga el hover
    if (!this.isEditing) {
      queueMicrotask(() => this.setInlineCommentsHover(false));
    }
  }


  private rebuildCfgs() {
    // VIEWER (read only)
    this.viewerCfg = {
      schema: createPlatformSchema(),
      content: this.message.doc,
      editable: false,
      plugins: [
        (ctx: any) =>
          dogiesPlugin(ctx, {
            rules: [
              { word: 'mobile', icon: '📱' },
              { word: 'bug', icon: '🐞' },
              { word: 'home', icon: '🏠' },
            ],
            caseInsensitive: true,
          }),
        (ctx: any) => numberedBulletsInputRulesFactory(ctx),
        (ctx: any) => numberedBulletsKeymapFactory(ctx),
        (ctx:any) => numberedBulletsNodeViewsFactory(ctx),
        (ctx:any) => headerTemplatePlugin(ctx, { initialItems: 1, markerStyle: 'bubble' }),
        (ctx:any) => microappsTriggerPlugin(ctx, {
          triggers: {
            'task.': { kind: 'task', label: 'task.' },
            tasks: { kind: 'task', label: 'tasks' },
            poll: { kind: 'poll', label: 'poll' },
            'poll.': { kind: 'poll', label: 'poll.' },
          }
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
      className: 'rt-viewer bubble-content',
      config: {},
    };

    // EDITOR (editable)
    this.editCfg = {
      schema: createPlatformSchema(),
      // ⚠️ OJO: aquí NO pongas content si ya estás editando,
      // porque eso hace que cada cambio lo re-setee.
      content: this.message.doc,
      editable: true,
      plugins: [
        (ctx: any) =>
          dogiesPlugin(ctx, {
            rules: [
              { word: 'mobile', icon: '📱' },
              { word: 'bug', icon: '🐞' },
              { word: 'home', icon: '🏠' },
            ],
            caseInsensitive: true,
          }),
        (ctx: any) => numberedBulletsInputRulesFactory(ctx),
        (ctx: any) => numberedBulletsKeymapFactory(ctx),
        (ctx:any) => numberedBulletsNodeViewsFactory(ctx),
        (ctx:any) => headerTemplatePlugin(ctx, { initialItems: 1, markerStyle: 'bubble' }),
        (ctx:any) => microappsTriggerPlugin(ctx, {
          triggers: {
            'task.': { kind: 'task', label: 'task.' },
            tasks: { kind: 'task', label: 'tasks' },
            poll: { kind: 'poll', label: 'poll' },
            'poll.': { kind: 'poll', label: 'poll.' },
          }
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
      className: 'rt-editor bubble-content',
      config: {
        onChange: ({ json }: any) => (this.lastJson = json),
      },
    };
  }


  onEditClick() {
    this.edit.emit(this.message.id);
  }

  onEditReady(inst: EditorInstance) {
    this.editInst = inst;

    queueMicrotask(() => {
      const { state } = inst.view;

      // ✅ cursor al final
      const sel = TextSelection.atEnd(state.doc);
      inst.view.dispatch(state.tr.setSelection(sel).scrollIntoView());
      inst.focus();

      setInlineCommentsHoverEnabled(inst.view, true);

      // ✅ AHÍ MISMO: habilita hover button en modo edición
      this.setInlineCommentsHover(true);
    });
  }

  onSave() {
    if (!this.editInst) return;

    const hasText = this.editInst.view.state.doc.textContent.trim().length > 0;
    if (!hasText) return;

    // ✅ apaga hover button al salir
    this.setInlineCommentsHover(false);

    const json = this.editInst.getJSON();
    this.save.emit({ id: this.message.id, doc: json });
  }

  onCancel() {
    // ✅ apaga hover button al salir
    this.setInlineCommentsHover(false);

    this.lastJson = null;
    this.cancel.emit();
  }

  toolbarVisible = false;
  private pressTimer: any = null;

  onMouseEnter() {
    this.toolbarVisible = true;
  }

  onMouseLeave() {
    this.toolbarVisible = false;
  }

  // Mobile: long-press para mostrar toolbar
  onPointerDown(ev: PointerEvent) {
    if (ev.pointerType !== 'touch') return;
    this.pressTimer = setTimeout(() => {
      this.toolbarVisible = true;
    }, 380);
  }

  onPointerUp() {
    if (this.pressTimer) clearTimeout(this.pressTimer);
    this.pressTimer = null;
  }

  doReact(key: ReactionKey) {
    this.react.emit({ id: this.message.id, key });
  }

  doMore() {
    this.more.emit(this.message.id);
  }

  private setInlineCommentsHover(enabled: boolean) {
    // solo tiene sentido en el editor editable (editInst)
    if (!this.editInst) return;
    setInlineCommentsHoverEnabled(this.editInst.view, enabled);
  }
}
