import { Schema } from 'prosemirror-model';
import { EditorState, Plugin } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { schema as basicSchema } from 'prosemirror-schema-basic';
import { history } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { baseKeymap } from 'prosemirror-commands';
import { gapCursor } from 'prosemirror-gapcursor';
import { dropCursor } from 'prosemirror-dropcursor';

import type { EditorConfig, EditorCtx, JsonDoc, RichTextPluginFactory } from '@richtext/plugin-sdk';

export type CreateEditorOptions = {
  host: HTMLElement;
  schema?: Schema;
  content?: JsonDoc;
  plugins?: RichTextPluginFactory[];
  config?: EditorConfig;
  editable?: boolean; // default true
  className?: string;
};

export type EditorInstance = {
  view: EditorView;
  destroy(): void;
  focus(): void;
  getJSON(): JsonDoc;
  setJSON(doc: JsonDoc): void;
  setEditable(editable: boolean): void;
};

function extractPlainText(doc: any): string {
  let out = '';
  doc.descendants((node: any) => {
    if (node.isText) out += node.text;
    else if (node.isBlock) out += '\n';
  });
  return out.trim();
}

export function createEditor(opts: CreateEditorOptions): EditorInstance {
  const schema = opts.schema ?? basicSchema;
  const config: EditorConfig = opts.config ?? {};
  const editableFlag = opts.editable !== false;

  let viewRef: EditorView | null = null;

  const ctx: EditorCtx = {
    schema,
    view: () => viewRef,
    getConfig: () => config,
  };

  // Plugin para onChange
  const onChangePlugin = new Plugin({
    view: () => ({
      update: (view) => {
        if (!config.onChange) return;
        const json = view.state.doc.toJSON() as JsonDoc;
        const text = extractPlainText(view.state.doc);
        config.onChange({ json, text });
      },
    }),
  });

  // Base plugins (sin baseKeymap todavía)
  const basePlugins: Plugin[] = [
    history(),
    dropCursor(),
    gapCursor(),
    onChangePlugin,
  ];

  const customPlugins: Plugin[] = (opts.plugins ?? []).map((f) => f(ctx));

  // ✅ MUY IMPORTANTE: baseKeymap al final (para no pisar Enter/Tab de listas)
  const plugins: Plugin[] = [
    ...basePlugins,
    ...customPlugins,
    keymap(baseKeymap),
  ];

  const pmDoc =
    opts.content
      ? schema.nodeFromJSON(opts.content as any)
      : schema.topNodeType.createAndFill()!;

  let state = EditorState.create({ schema, doc: pmDoc, plugins });

  const view = new EditorView(opts.host, {
    state,
    attributes: {
      class: opts.className ?? 'rt-editor',
      spellcheck: 'true',
    },
    editable: () => editableFlag,
  });

  viewRef = view;

  const inst: EditorInstance = {
    view,
    destroy() {
      viewRef = null;
      view.destroy();
    },
    focus() {
      view.focus();
    },
    getJSON() {
      return view.state.doc.toJSON() as JsonDoc;
    },
    setJSON(doc: JsonDoc) {
      const nextDoc = schema.nodeFromJSON(doc as any);
      state = EditorState.create({ schema, doc: nextDoc, plugins });
      view.updateState(state);
    },
    setEditable(editable: boolean) {
      view.setProps({ editable: () => editable });
    },
  };

  return inst;
}
