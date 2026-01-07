import {
  Directive,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';

import type { CreateEditorOptions, EditorInstance } from '@richtext/core';
import { createEditor } from '@richtext/core';

@Directive({
  selector: '[richTextEditor]',
  standalone: true,
})
export class RichTextEditorDirective implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) richTextEditor!: Omit<CreateEditorOptions, 'host'>;
  @Output() rtReady = new EventEmitter<EditorInstance>();

  private inst: EditorInstance | null = null;
  private lastSchemaRef: any = null;
  private lastPluginsRef: any = null;

  constructor(private el: ElementRef<HTMLElement>) {}

  ngOnInit(): void {
    this.mount();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.inst) return;

    const cfg = this.richTextEditor;

    // Si cambia schema/plugins por referencia: recrear (lo más seguro)
    const schemaChanged = cfg.schema && cfg.schema !== this.lastSchemaRef;
    const pluginsChanged = cfg.plugins && cfg.plugins !== this.lastPluginsRef;

    if (schemaChanged || pluginsChanged) {
      this.remount();
      return;
    }

    // Si cambia content: setJSON
    if ('richTextEditor' in changes) {
      const nextContent = cfg.content;
      if (nextContent) {
        this.inst.setJSON(nextContent);
      }
      if (typeof cfg.editable === 'boolean') {
        this.inst.setEditable(cfg.editable);
      }
    }
  }

  private mount() {
    const cfg = this.richTextEditor;

    this.lastSchemaRef = cfg.schema ?? null;
    this.lastPluginsRef = cfg.plugins ?? null;

    this.inst = createEditor({
      host: this.el.nativeElement,
      ...cfg,
    });

    this.rtReady.emit(this.inst);
  }

  private remount() {
    this.inst?.destroy();
    this.inst = null;
    this.mount();
  }

  ngOnDestroy(): void {
    this.inst?.destroy();
    this.inst = null;
  }
}
