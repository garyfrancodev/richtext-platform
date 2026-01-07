import { Component, Input } from '@angular/core';
import { RichTextEditorDirective } from '@richtext/adapter-angular';
import { schema as basicSchema } from 'prosemirror-schema-basic';

@Component({
  selector: 'app-message-viewer',
  standalone: true,
  imports: [RichTextEditorDirective],
  template: `
    <div class="viewer" [richTextEditor]="cfg"></div>
  `,
})
export class MessageViewerComponent {
  @Input({ required: true }) doc!: any;

  get cfg() {
    return {
      schema: basicSchema,
      content: this.doc,
      editable: false,
      plugins: [],
      config: {},
      className: 'rt-viewer',
    };
  }
}
