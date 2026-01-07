import { Schema } from 'prosemirror-model';
import { schema as basicSchema } from 'prosemirror-schema-basic';
import { addListNodes } from 'prosemirror-schema-list';

export type MarkerStyle =
  | 'classic'
  | 'bubble'
  | 'chip'
  | 'outline'
  | 'emojiSpark'
  | 'emojiFire'
  | 'svgStar';

export function createSchemaWithNumberedBullets(base: Schema = basicSchema): Schema {
  const nodesWithLists = addListNodes(base.spec.nodes, 'paragraph block*', 'block');

  const oldOrderedList = nodesWithLists.get('ordered_list');
  if (!oldOrderedList) throw new Error('ordered_list missing');

  const newOrderedList = {
    ...oldOrderedList,
    attrs: {
      ...(oldOrderedList.attrs ?? {}),
      markerStyle: { default: 'bubble' as MarkerStyle },
    },
    parseDOM: [
      {
        tag: 'ol',
        getAttrs(dom: any) {
          const el = dom as HTMLElement;
          const startAttr = el.getAttribute('start');
          const order = startAttr ? parseInt(startAttr, 10) : 1;
          const markerStyle = (el.getAttribute('data-marker-style') as MarkerStyle | null) ?? 'bubble';
          return { order: Number.isFinite(order) ? order : 1, markerStyle };
        },
      },
    ],
    toDOM(node: any) {
      const { order, markerStyle } = node.attrs as { order: number; markerStyle: MarkerStyle };

      const attrs: Record<string, string> = {
        class: `rt-ol`,
        'data-marker-style': markerStyle ?? 'bubble',
      };
      if (order && order !== 1) attrs['start'] = String(order);

      return ['ol', attrs, 0];
    },
  };

  const nodes = nodesWithLists.update('ordered_list', newOrderedList as any);
  return new Schema({ nodes, marks: base.spec.marks });
}
