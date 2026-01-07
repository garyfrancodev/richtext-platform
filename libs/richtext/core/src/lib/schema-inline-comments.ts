import { Schema, NodeSpec } from 'prosemirror-model';

export function createSchemaWithInlineComments(base: Schema): Schema {
  // Un hilo (thread) que vive debajo de un bloque y contiene items
  const inlineCommentThread: NodeSpec = {
    group: 'block',
    content: 'inline_comment_item+',
    defining: true,
    isolating: true,
    attrs: {
      threadId: { default: '' }, // opcional (si luego quieres agrupar por id)
    },
    parseDOM: [
      {
        tag: 'div[data-rt-ic-thread]',
        getAttrs(dom: any) {
          const el = dom as HTMLElement;
          return { threadId: el.getAttribute('data-thread-id') ?? '' };
        },
      },
    ],
    toDOM(node) {
      const a = node.attrs as any;
      return [
        'div',
        {
          class: 'rt-ic-thread',
          'data-rt-ic-thread': '1',
          'data-thread-id': a.threadId ?? '',
          contenteditable: 'false',
        },
        0,
      ];
    },
  };

  // Un comentario (item)
  const inlineCommentItem: NodeSpec = {
    group: 'inline_comment_item',
    atom: true,
    selectable: false,
    attrs: {
      id: { default: '' },
      author: { default: '' },
      avatar: { default: '' },
      text: { default: '' },
      createdAt: { default: '' },
    },
    parseDOM: [
      {
        tag: 'div[data-rt-ic-item]',
        getAttrs(dom: any) {
          const el = dom as HTMLElement;
          return {
            id: el.getAttribute('data-id') ?? '',
            author: el.getAttribute('data-author') ?? '',
            avatar: el.getAttribute('data-avatar') ?? '',
            text: el.getAttribute('data-text') ?? '',
            createdAt: el.getAttribute('data-created-at') ?? '',
          };
        },
      },
    ],
    toDOM(node) {
      const a = node.attrs as any;
      const avatar =
        a.avatar ||
        `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(a.author || 'user')}`;

      return [
        'div',
        {
          class: 'rt-ic-item',
          'data-rt-ic-item': '1',
          'data-id': a.id ?? '',
          'data-author': a.author ?? '',
          'data-avatar': a.avatar ?? '',
          'data-text': a.text ?? '',
          'data-created-at': a.createdAt ?? '',
          contenteditable: 'false',
        },
        [
          'div',
          { class: 'rt-ic-item__row' },
          ['div', { class: 'rt-ic-item__num' }, ''], // número via CSS counter
          ['img', { class: 'rt-ic-item__avatar', src: avatar, alt: '' }],
          ['div', { class: 'rt-ic-item__bubble' }, a.text || ''],
        ],
      ];
    },
  };

  let nodes = base.spec.nodes;

  if (!nodes.get('inline_comment_item')) {
    nodes = nodes.addToEnd('inline_comment_item', inlineCommentItem);
  }
  if (!nodes.get('inline_comment_thread')) {
    nodes = nodes.addToEnd('inline_comment_thread', inlineCommentThread);
  }

  return new Schema({ nodes, marks: base.spec.marks });
}
