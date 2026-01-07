import { keymap } from 'prosemirror-keymap';
import { Plugin } from 'prosemirror-state';
import { sinkListItem, liftListItem, splitListItem } from 'prosemirror-schema-list';
import type { EditorCtx } from '@richtext/plugin-sdk';

export function numberedBulletsKeymapFactory(ctx: EditorCtx): Plugin {
  const li = ctx.schema.nodes['list_item'];
  if (!li) return keymap({});

  return keymap({
    Enter: splitListItem(li),
    Tab: sinkListItem(li),
    'Shift-Tab': liftListItem(li),
  });
}
