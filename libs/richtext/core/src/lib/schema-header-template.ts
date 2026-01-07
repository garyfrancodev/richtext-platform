import { Schema, NodeSpec } from 'prosemirror-model';

export function createSchemaWithHeaderTemplate(base: Schema): Schema {
  const headerTitle: NodeSpec = {
    group: 'block',
    content: 'inline*',
    defining: true,
    parseDOM: [{ tag: 'h3[data-rt-header-title]' }],
    toDOM() {
      return ['h3', { class: 'rt-header-title', 'data-rt-header-title': '1' }, 0];
    },
  };

  const headerTemplate: NodeSpec = {
    group: 'block',
    content: 'header_title ordered_list',
    defining: true,
    isolating: true,
    attrs: {
      bgUrl: { default: '' },
      bgTint: { default: 'rgba(0,0,0,.35)' }, // overlay para que se lea el texto
    },
    parseDOM: [
      {
        tag: 'section[data-rt-header-template]',
        getAttrs(dom: any) {
          const el = dom as HTMLElement;
          return {
            bgUrl: el.getAttribute('data-bg-url') ?? '',
            bgTint: el.getAttribute('data-bg-tint') ?? 'rgba(0,0,0,.35)',
          };
        },
      },
    ],
    toDOM(node) {
      const { bgUrl, bgTint } = node.attrs as any;

      const style = bgUrl
        ? `background-image: linear-gradient(${bgTint}, ${bgTint}), url('${bgUrl}');
           background-size: cover;
           background-position: center;`
        : `background: rgba(255,255,255,.25);`;

      return [
        'section',
        {
          class: 'rt-header-template',
          'data-rt-header-template': '1',
          'data-bg-url': bgUrl ?? '',
          'data-bg-tint': bgTint ?? 'rgba(0,0,0,.35)',
          style,
        },
        0,
      ];
    },
  };

  let nodes = base.spec.nodes;
  if (!nodes.get('header_title')) nodes = nodes.addToEnd('header_title', headerTitle);
  if (!nodes.get('header_template')) nodes = nodes.addToEnd('header_template', headerTemplate);

  return new Schema({ nodes, marks: base.spec.marks });
}
