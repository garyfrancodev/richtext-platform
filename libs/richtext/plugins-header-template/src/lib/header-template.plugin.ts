import { InputRule, inputRules } from 'prosemirror-inputrules';
import { Plugin, TextSelection } from 'prosemirror-state';
import type { EditorCtx } from '@richtext/plugin-sdk';

export type HeaderTemplateOptions = {
  initialItems?: number;
  markerStyle?: any; // 'bubble' | 'chip' | etc
};

export function headerTemplatePlugin(ctx: EditorCtx, opts: HeaderTemplateOptions = {}): Plugin {
  const { schema } = ctx;

  const headerTemplate = schema.nodes['header_template'];
  const headerTitle = schema.nodes['header_title'];

  const ol = schema.nodes['ordered_list'];
  const li = schema.nodes['list_item'];
  const p = schema.nodes['paragraph'];

  if (!headerTemplate || !headerTitle || !ol || !li || !p) {
    console.warn(
      '[headerTemplatePlugin] Schema incompleto. Necesitas header_template/header_title + ordered_list/list_item/paragraph.'
    );
    return new Plugin({});
  }

  const initialItems = Math.max(1, opts.initialItems ?? 2);
  const markerStyle = opts.markerStyle ?? 'bubble';

  const rule = new InputRule(/^(.+):[\s\u00A0]$/, (state, match, start, end) => {
    const titleText = String(match[1] ?? '').trim();
    if (!titleText) return null;

    // ✅ Resuelve la posición donde ocurrió el match
    const $pos = state.doc.resolve(start);

    // ✅ Reemplazamos el NODO PÁRRAFO COMPLETO (no offsets manuales)
    // parent es el paragraph (textblock)
    const depth = $pos.depth; // profundidad actual
    const from = $pos.before(depth); // inicio del paragraph node en doc
    const to = $pos.after(depth);    // fin del paragraph node en doc

    // Construye title
    const titleNode = headerTitle.create(null, schema.text(titleText));

    // Construye lista con N items vacíos
    const items = Array.from({ length: initialItems }, () => li.create(null, p.createAndFill()!));
    const olNode = ol.create({ order: 1, markerStyle }, items);

    const bgUrl =
      'https://png.pngtree.com/background/20210710/original/pngtree-romantic-beautiful-rose-flower-background-design-picture-image_977440.jpg';
    const bgTint = 'rgba(0,0,0,.40)';

    const templateNode = headerTemplate.create(
      { bgUrl, bgTint },
      [titleNode, olNode]
    );

    // Reemplaza paragraph por template
    let tr = state.tr.replaceWith(from, to, templateNode);

    // ✅ Coloca el cursor en el primer paragraph dentro del template (primer bullet)
    const insertedFrom = tr.mapping.map(from);
    const insertedTo = insertedFrom + templateNode.nodeSize;

    let firstParaPos: number | null = null;
    tr.doc.nodesBetween(insertedFrom, insertedTo, (node, pos) => {
      if (node.type === p) {
        firstParaPos = pos;
        return false; // stop
      }
      return true;
    });

    if (firstParaPos != null) {
      tr = tr.setSelection(TextSelection.create(tr.doc, firstParaPos + 1)).scrollIntoView();
    } else {
      tr = tr.scrollIntoView();
    }

    return tr;
  });

  return inputRules({ rules: [rule] });
}
