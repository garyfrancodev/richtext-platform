import { Plugin, TextSelection } from 'prosemirror-state';
import type { EditorCtx } from '@richtext/plugin-sdk';

export type MicroappKind = 'task' | 'poll';

export type MicroappsOptions = {
  triggers: Record<string, { kind: MicroappKind; label?: string }>;
  insertSpaceAfterTrigger?: boolean; // default true
};

function getLastToken(text: string): string | null {
  const m = text.match(/(?:^|[\s\u00A0])([^\s\u00A0]+)$/);
  return m?.[1] ?? null;
}

export function microappsTriggerPlugin(_ctx: EditorCtx, opts: MicroappsOptions) {
  const triggers = opts.triggers ?? {};
  const insertSpaceAfterTrigger = opts.insertSpaceAfterTrigger ?? true;

  return new Plugin({
    props: {
      handleTextInput(view, from, to, text) {
        const isSpace = text === ' ' || text === '\u00A0';
        const isDot = text === '.';
        if (!isSpace && !isDot) return false;
        if (!view.state.selection.empty) return false;

        const { state } = view;
        const $from = state.selection.$from;
        const parent = $from.parent;
        if (!parent.isTextblock) return false;

        const before = parent.textBetween(0, $from.parentOffset, '\n', '\n');
        const tokenRaw = getLastToken(before);
        if (!tokenRaw) return false;

        // Si el user tipea '.', todavía no existe en doc, así que probamos con tokenRaw + '.'
        const candidate = isDot ? `${tokenRaw}.` : tokenRaw;

        const def = triggers[candidate];
        if (!def) return false;

        const triggerType = state.schema.nodes['microapp_trigger'];
        if (!triggerType) {
          console.warn('[microapps] falta node microapp_trigger en schema');
          return false;
        }

        const tokenFrom = from - tokenRaw.length;
        if (tokenFrom < 0) return false;

        const chip = triggerType.create({
          kind: def.kind,
          label: def.label ?? candidate,
        });

        let tr = state.tr.replaceWith(tokenFrom, from, chip);
        const afterChip = tokenFrom + chip.nodeSize;

        if (isSpace) {
          // respeta el espacio que el usuario tipeó
          tr = tr.insertText(text, afterChip);
          tr = tr.setSelection(TextSelection.create(tr.doc, afterChip + 1));
        } else {
          // isDot: no insertamos el punto, pero sí un espacio para continuar escribiendo
          if (insertSpaceAfterTrigger) {
            tr = tr.insertText(' ', afterChip);
            tr = tr.setSelection(TextSelection.create(tr.doc, afterChip + 1));
          } else {
            tr = tr.setSelection(TextSelection.create(tr.doc, afterChip));
          }
        }

        view.dispatch(tr.scrollIntoView());
        return true;
      },
    },
  });
}
