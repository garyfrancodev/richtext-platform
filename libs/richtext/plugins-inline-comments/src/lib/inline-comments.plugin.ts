import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { EditorCtx } from '@richtext/plugin-sdk';

export const inlineCommentsKey = new PluginKey('inlineComments');

type Draft = {
  from: number;
  to: number;
  text: string;
};

type State = { draft: Draft | null };

function uid() {
  return Math.random().toString(16).slice(2) + '-' + Date.now().toString(16);
}

function stopAll(e: Event) {
  e.preventDefault();
  e.stopPropagation();
}

function createPopupDom(args: {
  initial: string;
  onTyping: (t: string) => void;
  onCancel: () => void;
  onConfirm: (t: string) => void;
}) {
  const wrap = document.createElement('div');
  wrap.className = 'rt-ic-popup';
  wrap.setAttribute('contenteditable', 'false');

  const input = document.createElement('textarea');
  input.className = 'rt-ic-input';
  input.placeholder = 'Escribe tu comentario…';
  input.value = args.initial;

  input.addEventListener('pointerdown', stopAll);
  input.addEventListener('mousedown', stopAll);

  input.addEventListener('input', () => args.onTyping(input.value));

  const actions = document.createElement('div');
  actions.className = 'rt-ic-actions';

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'rt-ic-btn rt-ic-cancel';
  cancel.textContent = '✕';

  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'rt-ic-btn rt-ic-ok';
  ok.textContent = '✓';

  cancel.addEventListener('pointerdown', stopAll);
  ok.addEventListener('pointerdown', stopAll);

  cancel.addEventListener('click', (e) => { stopAll(e); args.onCancel(); });
  ok.addEventListener('click', (e) => { stopAll(e); args.onConfirm(input.value); });

  actions.appendChild(cancel);
  actions.appendChild(ok);

  wrap.appendChild(input);
  wrap.appendChild(actions);

  requestAnimationFrame(() => input.focus());

  return wrap;
}

/** Abre composer para un rango (usado por hover button plugin) */
export function openInlineCommentComposerForRange(view: any, from: number, to: number) {
  if (from >= to) return false;
  view.dispatch(view.state.tr.setMeta(inlineCommentsKey, { type: 'open', from, to }));
  return true;
}

export function inlineCommentsPlugin(_ctx: EditorCtx) {
  return new Plugin<State>({
    key: inlineCommentsKey,

    state: {
      init() {
        return { draft: null };
      },
      apply(tr, prev) {
        const meta = tr.getMeta(inlineCommentsKey);
        let draft = prev.draft;

        if (meta?.type === 'open') {
          draft = { from: meta.from, to: meta.to, text: '' };
        } else if (meta?.type === 'setText' && draft) {
          draft = { ...draft, text: meta.text ?? '' };
        } else if (meta?.type === 'cancel') {
          draft = null;
        } else if (meta?.type === 'confirm') {
          draft = null;
        }

        // remap si doc cambió
        if (draft && tr.docChanged) {
          const from = tr.mapping.map(draft.from);
          const to = tr.mapping.map(draft.to);
          draft = { ...draft, from, to };
        }

        return { draft };
      },
    },

    props: {
      decorations(state) {
        const st = inlineCommentsKey.getState(state) as State;
        const draft = st?.draft;
        if (!draft) return null;

        const decos: Decoration[] = [];

        // ✅ popup widget (sin resaltar nada)
        decos.push(
          Decoration.widget(
            draft.to,
            (view) => {
              const dom = createPopupDom({
                initial: draft.text,
                onTyping: (t) => {
                  view.dispatch(view.state.tr.setMeta(inlineCommentsKey, { type: 'setText', text: t }));
                },
                onCancel: () => {
                  view.dispatch(view.state.tr.setMeta(inlineCommentsKey, { type: 'cancel' }));
                  view.focus();
                },
                onConfirm: (txt) => {
                  const threadType = view.state.schema.nodes['inline_comment_thread'];
                  const itemType = view.state.schema.nodes['inline_comment_item'];

                  if (!threadType || !itemType) {
                    console.warn('[inlineComments] falta inline_comment_thread o inline_comment_item en schema');
                    view.dispatch(view.state.tr.setMeta(inlineCommentsKey, { type: 'cancel' }));
                    view.focus();
                    return;
                  }

                  const id = uid();
                  const createdAt = new Date().toISOString();
                  const author = 'Gary';
                  const avatar = '';

                  const item = itemType.create({
                    id,
                    author,
                    avatar,
                    text: txt,
                    createdAt,
                  });

                  // 1) ubicar el bloque (textblock) que contiene draft.to
                  let tr = view.state.tr;
                  const $to = tr.doc.resolve(tr.mapping.map(draft.to));

                  let insertAfter: number | null = null;

                  for (let d = $to.depth; d >= 1; d--) {
                    const n = $to.node(d);
                    if (n.isTextblock) {
                      insertAfter = $to.after(d); // posición "debajo" del bloque dentro del contenedor
                      break;
                    }
                  }

                  if (insertAfter == null) {
                    // fallback: debajo del doc (raro)
                    insertAfter = tr.doc.content.size;
                  }

                  // 2) Si YA existe un thread justo debajo, append al final.
                  //    Si hay varios nodos debajo, nos saltamos threads consecutivos (por seguridad)
                  const threadAt = tr.doc.nodeAt(insertAfter);

                  if (threadAt && threadAt.type === threadType) {
                    // append item al final del thread
                    const endPos = insertAfter + threadAt.nodeSize - 1;
                    tr = tr.insert(endPos, item);
                  } else {
                    // crea nuevo thread con el item
                    const thread = threadType.create({ threadId: '' }, [item]);
                    tr = tr.insert(insertAfter, thread);
                  }

                  tr = tr.setMeta(inlineCommentsKey, { type: 'confirm' });

                  view.dispatch(tr.scrollIntoView());
                  view.focus();
                },
              });

              dom.addEventListener('pointerdown', (e) => e.stopPropagation());
              dom.addEventListener('mousedown', (e) => e.stopPropagation());

              return dom;
            },
            { side: 1 }
          )
        );

        return DecorationSet.create(state.doc, decos);
      },
    },
  });
}
