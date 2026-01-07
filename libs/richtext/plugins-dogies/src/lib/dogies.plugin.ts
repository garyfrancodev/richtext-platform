import { Plugin } from 'prosemirror-state';
import { TextSelection } from 'prosemirror-state';
import type { EditorCtx } from '@richtext/plugin-sdk';

export type DogieRule = {
  word: string; // e.g. "mobile"
  icon: string; // e.g. "📱"
};

export type DogiesOptions = {
  rules: DogieRule[];
  caseInsensitive?: boolean;
};

function getLastToken(text: string): string | null {
  // último token antes del cursor (separado por whitespace)
  const m = text.match(/(?:^|[\s\u00A0])([^\s\u00A0]+)$/);
  return m?.[1] ?? null;
}

function normalizeToken(token: string) {
  // quita puntuación final (mobile., mobile! etc)
  return token.replace(/[.,!?;:]+$/g, '');
}

export function dogiesPlugin(ctx: EditorCtx, opts: DogiesOptions) {
  const caseInsensitive = opts.caseInsensitive ?? true;
  const rules = (opts.rules ?? []).map((r) => ({
    word: caseInsensitive ? r.word.toLowerCase() : r.word,
    icon: r.icon,
  }));

  return new Plugin({
    props: {
      handleTextInput(view, from, to, text) {
        // ✅ En mobile el teclado puede mandar NBSP
        if (text !== ' ' && text !== '\u00A0') return false;
        if (!view.state.selection.empty) return false;

        const { state } = view;
        const $from = state.selection.$from;
        const parent = $from.parent;
        if (!parent.isTextblock) return false;

        const before = parent.textBetween(0, $from.parentOffset, '\n', '\n');
        const tokenRaw = getLastToken(before);
        if (!tokenRaw) return false;

        const token = normalizeToken(tokenRaw);
        const tokenCmp = caseInsensitive ? token.toLowerCase() : token;

        const rule = rules.find((r) => r.word === tokenCmp);
        if (!rule) return false;

        const dogieType = state.schema.nodes['dogie'];
        if (!dogieType) {
          console.warn('[dogiesPlugin] node "dogie" no está en el schema. Usa createSchemaWithDogies()');
          return false;
        }

        const insertPos = from; // cursor actual antes del space
        const dogieNode = dogieType.create({ key: rule.word, icon: rule.icon });

        let tr = state.tr;

        // Inserta el icono pegado a la palabra
        tr = tr.insert(insertPos, dogieNode);

        // Inserta el mismo "space" que el user escribió ( ' ' o NBSP )
        const space = text;
        const afterDogie = insertPos + dogieNode.nodeSize;
        tr = tr.insertText(space, afterDogie);

        // Cursor después del space
        const cursorPos = afterDogie + space.length;
        tr = tr.setSelection(TextSelection.create(tr.doc, cursorPos));

        view.dispatch(tr.scrollIntoView());
        return true;
      },
    },
  });
}
