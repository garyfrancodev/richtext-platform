import type { Schema } from 'prosemirror-model';
import type { Plugin } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';

export type JsonDoc = any;

export type EditorConfig = {
  onChange?: (payload: { json: JsonDoc; text: string }) => void;
  [k: string]: any;
};

export type EditorCtx = {
  schema: Schema;
  view: () => EditorView | null;
  getConfig: () => EditorConfig;
};

export type RichTextPluginFactory = (ctx: EditorCtx) => Plugin;
