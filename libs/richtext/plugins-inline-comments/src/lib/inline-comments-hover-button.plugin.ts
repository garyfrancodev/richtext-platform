import { Plugin, PluginKey } from 'prosemirror-state';
import type { EditorCtx } from '@richtext/plugin-sdk';
import { inlineCommentsKey, openInlineCommentComposerForRange } from './inline-comments.plugin';

export const inlineCommentsHoverKey = new PluginKey('inlineCommentsHoverButton');

type HoverState = {
  enabled: boolean;
  from: number | null;
  to: number | null;
  top: number;
  left: number;
  visible: boolean;
};

function stopAll(e: Event) {
  e.preventDefault();
  e.stopPropagation();
}

function getCommentRangeAtPos(state: any, pos: number): { from: number; to: number } | null {
  const doc = state.doc;
  const $pos = doc.resolve(Math.max(0, Math.min(pos, doc.content.size)));

  for (let d = $pos.depth; d >= 1; d--) {
    const node = $pos.node(d);
    const start = $pos.start(d);
    const end = $pos.end(d);

    // textblock: comenta su contenido interno
    if (node.isTextblock && end - start >= 2) return { from: start + 1, to: end - 1 };
  }

  return null;
}

export function setInlineCommentsHoverEnabled(view: any, enabled: boolean) {
  view.dispatch(view.state.tr.setMeta(inlineCommentsHoverKey, { type: 'setEnabled', enabled }));
}

export function inlineCommentsHoverButtonPlugin(_ctx: EditorCtx, opts?: { initiallyEnabled?: boolean }) {
  const initiallyEnabled = opts?.initiallyEnabled ?? false;

  return new Plugin<HoverState>({
    key: inlineCommentsHoverKey,

    state: {
      init() {
        return { enabled: initiallyEnabled, from: null, to: null, top: 0, left: 0, visible: false };
      },
      apply(tr, prev) {
        const meta = tr.getMeta(inlineCommentsHoverKey);
        if (meta?.type === 'setEnabled') {
          const enabled = !!meta.enabled;
          return { ...prev, enabled, visible: enabled ? prev.visible : false, from: enabled ? prev.from : null, to: enabled ? prev.to : null };
        }
        if (meta?.type === 'setHover') return { ...prev, ...meta.payload };
        if (meta?.type === 'hide') return { ...prev, visible: false, from: null, to: null };
        return prev;
      },
    },

    view(editorView) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rt-ic-hover-btn';
      btn.textContent = '💬';
      btn.style.display = 'none';

      // referencia para mouseleave fix
      (editorView as any).__icHoverBtn = btn;

      const host = editorView.dom.parentElement ?? editorView.dom;
      (host as HTMLElement).style.position = (host as HTMLElement).style.position || 'relative';
      host.appendChild(btn);

      btn.addEventListener('pointerdown', stopAll);
      btn.addEventListener('click', (e) => {
        stopAll(e);

        const st = inlineCommentsHoverKey.getState(editorView.state) as HoverState;
        if (!st?.enabled || !st.visible || st.from == null || st.to == null) return;

        openInlineCommentComposerForRange(editorView, st.from, st.to);

        // esconder el botón al abrir el popup
        editorView.dispatch(editorView.state.tr.setMeta(inlineCommentsHoverKey, { type: 'hide' }));
      });

      const updateBtn = () => {
        const st = inlineCommentsHoverKey.getState(editorView.state) as HoverState;

        // ✅ si popup abierto, nunca mostrar
        const ic = inlineCommentsKey.getState(editorView.state) as any;
        if (ic?.draft) {
          btn.style.display = 'none';
          return;
        }

        if (!st?.enabled || !st.visible) {
          btn.style.display = 'none';
          return;
        }

        btn.style.display = 'inline-flex';
        btn.style.position = 'absolute';
        btn.style.top = `${Math.round(st.top)}px`;
        btn.style.left = `${Math.round(st.left)}px`;
      };

      updateBtn();

      return {
        update() {
          updateBtn();
        },
        destroy() {
          delete (editorView as any).__icHoverBtn;
          btn.remove();
        },
      };
    },

    props: {
      handleDOMEvents: {
        mousemove(view, event: MouseEvent) {
          const st = inlineCommentsHoverKey.getState(view.state) as HoverState;
          if (!st?.enabled) return false;

          // ✅ si popup abierto, no hover
          const ic = inlineCommentsKey.getState(view.state) as any;
          if (ic?.draft) {
            if (st.visible) view.dispatch(view.state.tr.setMeta(inlineCommentsHoverKey, { type: 'hide' }));
            return false;
          }

          const posInfo = view.posAtCoords({ left: event.clientX, top: event.clientY });
          if (!posInfo) {
            view.dispatch(view.state.tr.setMeta(inlineCommentsHoverKey, { type: 'hide' }));
            return false;
          }

          const range = getCommentRangeAtPos(view.state, posInfo.pos);
          if (!range) {
            view.dispatch(view.state.tr.setMeta(inlineCommentsHoverKey, { type: 'hide' }));
            return false;
          }

          const endCoords = view.coordsAtPos(range.to);
          const hostRect = (view.dom.parentElement ?? view.dom).getBoundingClientRect();
          const top = endCoords.top - hostRect.top - 2;
          const left = endCoords.right - hostRect.left + 8;

          if (st.from === range.from && st.to === range.to && st.visible) return false;

          view.dispatch(
            view.state.tr.setMeta(inlineCommentsHoverKey, {
              type: 'setHover',
              payload: { from: range.from, to: range.to, top, left, visible: true },
            })
          );

          return false;
        },

        mouseleave(view, event: MouseEvent) {
          const st = inlineCommentsHoverKey.getState(view.state) as any;
          if (!st?.enabled) return false;

          // ✅ si popup abierto, no ocultes/ni hagas nada
          const ic = inlineCommentsKey.getState(view.state) as any;
          if (ic?.draft) return false;

          // ✅ no ocultar si el mouse va al botón
          const btn = (view as any).__icHoverBtn as HTMLElement | undefined;
          const rel = event.relatedTarget as Node | null;
          if (btn && rel && (btn === rel || btn.contains(rel))) return false;

          view.dispatch(view.state.tr.setMeta(inlineCommentsHoverKey, { type: 'hide' }));
          return false;
        },
      },
    },
  });
}
