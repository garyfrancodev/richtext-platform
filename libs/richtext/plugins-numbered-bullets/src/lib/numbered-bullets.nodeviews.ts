import { Plugin } from 'prosemirror-state';
import type { EditorCtx } from '@richtext/plugin-sdk';
import type { Node as PMNode } from 'prosemirror-model';

type MarkerStyle =
  | 'classic'
  | 'bubble'
  | 'chip'
  | 'outline'
  | 'emojiSpark'
  | 'emojiFire'
  | 'svgStar';

const STYLES: MarkerStyle[] = ['classic', 'bubble', 'chip', 'outline', 'emojiSpark', 'emojiFire', 'svgStar'];

function svgStar() {
  // inline svg simple
  return `
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2l2.9 6.6L22 9.3l-5 4.4 1.6 7.1L12 17.8 5.4 20.8 7 13.7 2 9.3l7.1-0.7L12 2z"></path>
    </svg>
  `;
}

function renderMarker(style: MarkerStyle, n: number): { text?: string; html?: string } {
  switch (style) {
    case 'classic':
      return { text: `${n}.` };
    case 'emojiSpark':
      return { text: `✨${n}` };
    case 'emojiFire':
      return { text: `🔥${n}` };
    case 'svgStar':
      return { html: `${svgStar()}<span class="rt-marker-num">${n}</span>` };
    default:
      // bubble / chip / outline usan el número y CSS para “forma”
      return { text: String(n) };
  }
}

function findOrderedListAt(view: any, getPos: () => number) {
  const pos = getPos();
  const $pos = view.state.doc.resolve(pos);
  // list_item está en nodeAfter en esa posición
  const parent = $pos.parent; // suele ser ordered_list
  const olType = view.state.schema.nodes['ordered_list'];
  if (!olType || parent.type !== olType) return null;

  const index = $pos.index(); // índice del list_item en su parent
  const order = (parent.attrs?.order ?? 1) as number;
  const markerStyle = (parent.attrs?.markerStyle ?? 'bubble') as MarkerStyle;

  // posición absoluta del ordered_list node (para setNodeMarkup)
  const olPos = pos - $pos.parentOffset - 1;

  return { olPos, order, index, markerStyle, olType };
}

export function numberedBulletsNodeViewsFactory(_ctx: EditorCtx): Plugin {
  return new Plugin({
    props: {
      nodeViews: {
        list_item(node: PMNode, view, getPos) {
          // DOM base
          const li = document.createElement('li');
          li.className = 'rt-li';

          const marker = document.createElement('span');
          marker.className = 'rt-li-marker';
          marker.setAttribute('contenteditable', 'false');

          const arrows = document.createElement('span');
          arrows.className = 'rt-marker-arrows';

          const prevBtn = document.createElement('button');
          prevBtn.type = 'button';
          prevBtn.className = 'rt-marker-arrow';
          prevBtn.textContent = '◀';

          const nextBtn = document.createElement('button');
          nextBtn.type = 'button';
          nextBtn.className = 'rt-marker-arrow';
          nextBtn.textContent = '▶';

          arrows.appendChild(prevBtn);
          arrows.appendChild(nextBtn);
          marker.appendChild(arrows);

          const content = document.createElement('div');
          content.className = 'rt-li-content';

          li.appendChild(marker);
          li.appendChild(content);

          const applyMarker = () => {
            const info = findOrderedListAt(view, getPos as any);
            if (!info) return;

            const n = info.order + info.index;
            li.setAttribute('data-marker-style', info.markerStyle);

            const rendered = renderMarker(info.markerStyle, n);

            // limpia marker visual (manteniendo arrows)
            // (ponemos visual en un span aparte)
            let visual = marker.querySelector('.rt-marker-visual') as HTMLElement | null;
            if (!visual) {
              visual = document.createElement('span');
              visual.className = 'rt-marker-visual';
              marker.insertBefore(visual, arrows);
            }

            if (rendered.html) {
              visual.innerHTML = rendered.html;
            } else {
              visual.textContent = rendered.text ?? '';
            }
          };

          const setStyle = (dir: 1 | -1) => {
            const info = findOrderedListAt(view, getPos as any);
            if (!info) return;

            const cur = info.markerStyle ?? 'bubble';
            const idx = STYLES.indexOf(cur);
            const next = STYLES[(idx + dir + STYLES.length) % STYLES.length];

            const tr = view.state.tr.setNodeMarkup(info.olPos, info.olType, {
              ...(info.olType.attrs ? info.olType.attrs : {}),
              ...info, // no meter esto, solo attrs del node actual
            });

            // arriba hicimos mal: setNodeMarkup necesita attrs del node, no "info"
            // así que lo hacemos bien:
            const olNode = view.state.doc.nodeAt(info.olPos);
            const attrs = { ...(olNode?.attrs ?? {}), markerStyle: next };
            view.dispatch(view.state.tr.setNodeMarkup(info.olPos, info.olType, attrs).scrollIntoView());
            applyMarker();
          };

          // Desktop: flechas (hover)
          prevBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            setStyle(-1);
          });

          nextBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            setStyle(1);
          });

          // Mobile: tap al marker rota next
          marker.addEventListener('pointerup', (e: any) => {
            if (e.pointerType === 'touch') {
              e.preventDefault();
              e.stopPropagation();
              setStyle(1);
            }
          });

          // Inicial
          applyMarker();

          return {
            dom: li,
            contentDOM: content,
            update(updatedNode) {
              if (updatedNode.type !== node.type) return false;
              node = updatedNode;
              applyMarker();
              return true;
            },
          };
        },
      },
    },
  });
}
