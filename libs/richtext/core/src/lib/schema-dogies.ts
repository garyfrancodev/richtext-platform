import { Schema } from 'prosemirror-model';
import type { NodeSpec } from 'prosemirror-model';
import { schema as basicSchema } from 'prosemirror-schema-basic';

export function createSchemaWithDogies(base: Schema = basicSchema): Schema {
  const dogieNode: NodeSpec = {
    inline: true,
    group: 'inline',
    atom: true,
    selectable: false,
    attrs: {
      key: { default: '' },
      icon: { default: '📌' },
    },
    parseDOM: [
      {
        tag: 'span[data-dogie]',
        getAttrs(dom) {
          const el = dom as HTMLElement;
          return {
            key: el.getAttribute('data-dogie') ?? '',
            icon: el.getAttribute('data-dogie-icon') ?? (el.textContent ?? '📌'),
          };
        },
      },
    ],
    toDOM(node) {
      const a = node.attrs as any;
      return [
        'span',
        {
          class: 'rt-dogie',
          'data-dogie': a.key ?? '',
          'data-dogie-icon': a.icon ?? '📌',
        },
        a.icon ?? '📌',
      ];
    },
  };

  // 👇 añadimos el node al schema existente
  const nodes = base.spec.nodes.addToEnd('dogie', dogieNode);
  return new Schema({ nodes, marks: base.spec.marks });
}
