import { Schema, NodeSpec } from 'prosemirror-model';

export function createSchemaWithMicroapps(base: Schema): Schema {
  // Chip/Trigger inline (botón)
  const microappTrigger: NodeSpec = {
    inline: true,
    group: 'inline',
    atom: true,
    selectable: true,
    attrs: {
      kind: { default: 'task' }, // 'task' | 'poll'
      label: { default: 'task.' },
    },
    parseDOM: [
      {
        tag: 'span[data-rt-microapp-trigger]',
        getAttrs(dom: any) {
          const el = dom as HTMLElement;
          return {
            kind: el.getAttribute('data-kind') ?? 'task',
            label: el.getAttribute('data-label') ?? (el.textContent ?? 'task.'),
          };
        },
      },
    ],
    toDOM(node) {
      const { kind, label } = node.attrs as any;
      return [
        'span',
        {
          class: 'rt-microapp-trigger',
          'data-rt-microapp-trigger': '1',
          'data-kind': kind ?? 'task',
          'data-label': label ?? 'task.',
        },
        label ?? 'task.',
      ];
    },
  };

  // Task block
  const microappTask: NodeSpec = {
    group: 'block',
    defining: true,
    isolating: true,
    content: 'paragraph+',
    attrs: {
      assigneeId: { default: '' },
      assigneeName: { default: '' },
      assigneeAvatar: { default: '' },
      completed: { default: false },
    },
    parseDOM: [
      {
        tag: 'section[data-rt-task]',
        getAttrs(dom: any) {
          const el = dom as HTMLElement;
          return {
            assigneeId: el.getAttribute('data-assignee-id') ?? '',
            assigneeName: el.getAttribute('data-assignee-name') ?? '',
            assigneeAvatar: el.getAttribute('data-assignee-avatar') ?? '',
            completed: el.getAttribute('data-completed') === 'true',
          };
        },
      },
    ],
    toDOM(node) {
      const a = node.attrs as any;
      return [
        'section',
        {
          class: 'rt-task',
          'data-rt-task': '1',
          'data-assignee-id': a.assigneeId ?? '',
          'data-assignee-name': a.assigneeName ?? '',
          'data-assignee-avatar': a.assigneeAvatar ?? '',
          'data-completed': String(!!a.completed),
        },
        0,
      ];
    },
  };

  // Poll block (pregunta editable + opciones por attrs)
  const microappPoll: NodeSpec = {
    group: 'block',
    defining: true,
    isolating: true,
    content: 'paragraph',
    attrs: {
      options: { default: ['Yes', 'No', 'Maybe'] },
      style: { default: 'default' },
    },
    parseDOM: [
      {
        tag: 'section[data-rt-poll]',
        getAttrs(dom: any) {
          const el = dom as HTMLElement;
          const raw = el.getAttribute('data-options');
          let options = ['Yes', 'No', 'Maybe'];
          try {
            if (raw) options = JSON.parse(raw);
          } catch {}
          return { options, style: el.getAttribute('data-style') ?? 'default' };
        },
      },
    ],
    toDOM(node) {
      const a = node.attrs as any;
      return [
        'section',
        {
          class: 'rt-poll',
          'data-rt-poll': '1',
          'data-style': a.style ?? 'default',
          'data-options': JSON.stringify(a.options ?? ['Yes', 'No', 'Maybe']),
        },
        0,
      ];
    },
  };

  let nodes = base.spec.nodes;
  if (!nodes.get('microapp_trigger')) nodes = nodes.addToEnd('microapp_trigger', microappTrigger);
  if (!nodes.get('microapp_task')) nodes = nodes.addToEnd('microapp_task', microappTask);
  if (!nodes.get('microapp_poll')) nodes = nodes.addToEnd('microapp_poll', microappPoll);

  return new Schema({ nodes, marks: base.spec.marks });
}
