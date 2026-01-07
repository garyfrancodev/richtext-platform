import type { EditorState, Transaction } from 'prosemirror-state';
import { Plugin } from 'prosemirror-state';
import { keymap } from 'prosemirror-keymap';
import type { EditorCtx } from '@richtext/plugin-sdk';

const ORDER: Array<'classic' | 'bubble' | 'chip' | 'outline'> = [
  'classic',
  'bubble',
  'chip',
  'outline',
];

export function cycleOrderedListMarkerStyle(state: EditorState, dispatch?: (tr: Transaction) => void) {
  const { selection, schema } = state;
  const ol = schema.nodes['ordered_list'];
  if (!ol) return false;

  for (let d = selection.$from.depth; d > 0; d--) {
    const node = selection.$from.node(d);
    if (node.type === ol) {
      const pos = selection.$from.before(d);

      const current = (node.attrs as any)['markerStyle'] ?? 'bubble';
      const idx = ORDER.indexOf(current);
      const next = ORDER[(idx + 1) % ORDER.length];

      if (!dispatch) return true;

      const tr = state.tr.setNodeMarkup(pos, ol, { ...(node.attrs as any), markerStyle: next });
      dispatch(tr.scrollIntoView());
      return true;
    }
  }

  return false;
}

// Atajo (Mac: Cmd+Shift+M)
export function numberedBulletsStyleKeymapFactory(_ctx: EditorCtx): Plugin {
  return keymap({
    'Mod-Shift-m': cycleOrderedListMarkerStyle,
  });
}
