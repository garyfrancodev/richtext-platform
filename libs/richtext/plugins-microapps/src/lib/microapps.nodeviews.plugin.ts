import { Plugin, TextSelection } from 'prosemirror-state';
import type { EditorCtx } from '@richtext/plugin-sdk';
import type { Node as PMNode } from 'prosemirror-model';

export type MicroappUser = { id: string; name: string; avatarUrl?: string };

type MicroappsUIOptions = { users: MicroappUser[] };

function stopAll(e: Event) {
  e.preventDefault();
  e.stopPropagation();
}

function createTaskNode(schema: any, assignee?: MicroappUser) {
  const taskType = schema.nodes['microapp_task'];
  const p = schema.nodes['paragraph'];
  if (!taskType || !p) return null;

  return taskType.create(
    {
      assigneeId: assignee?.id ?? '',
      assigneeName: assignee?.name ?? '',
      assigneeAvatar: assignee?.avatarUrl ?? '',
      completed: false,
    },
    [p.createAndFill()!]
  );
}

function createPollNode(schema: any) {
  const pollType = schema.nodes['microapp_poll'];
  const p = schema.nodes['paragraph'];
  if (!pollType || !p) return null;

  return pollType.create(
    { options: ['Yes', 'No', 'Maybe'], style: 'default' },
    p.create(null, schema.text('poll.'))
  );
}

export function microappsNodeViewsPlugin(_ctx: EditorCtx, ui: MicroappsUIOptions) {
  const users = ui.users;

  return new Plugin({
    props: {
      nodeViews: {
        // =============== CHIP ===============
        microapp_trigger(node: PMNode, view, getPos) {
          const kind = (node.attrs as any).kind ?? 'task';
          const label = (node.attrs as any).label ?? 'task.';

          const wrap = document.createElement('span');
          wrap.className = 'rt-microapp-trigger-btn';
          wrap.setAttribute('contenteditable', 'false');

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'rt-chip';
          btn.textContent = label;

          wrap.appendChild(btn);

          const insertMicroapp = () => {
            const pos = (getPos as any)();
            const schema = view.state.schema;

            let blockNode: any = null;
            if (kind === 'task') blockNode = createTaskNode(schema, users[0]);
            if (kind === 'poll') blockNode = createPollNode(schema);
            if (!blockNode) return;

            let tr = view.state.tr.replaceWith(pos, pos + node.nodeSize, blockNode);

            // cursor al primer paragraph dentro del bloque
            const mapped = tr.mapping.map(pos);
            let target: number | null = null;
            tr.doc.nodesBetween(mapped, mapped + blockNode.nodeSize, (n, p) => {
              if (n.type === view.state.schema.nodes['paragraph']) {
                target = p + 1;
                return false;
              }
              return true;
            });

            if (target != null) tr = tr.setSelection(TextSelection.create(tr.doc, target));
            view.dispatch(tr.scrollIntoView());
            view.focus();
          };

          btn.addEventListener('pointerdown', stopAll);
          btn.addEventListener('click', (e) => { stopAll(e); insertMicroapp(); });

          return {
            dom: wrap,
            update(updated) {
              if (updated.type !== node.type) return false;
              node = updated;
              return true;
            },
            stopEvent() { return true; },
          };
        },

        // =============== TASK (portal dropdown) ===============
        microapp_task(node: PMNode, view, getPos) {
          const dom = document.createElement('section');
          dom.className = 'rt-task-ui';
          dom.setAttribute('data-rt-task-ui', '1');

          const header = document.createElement('div');
          header.className = 'rt-task-ui__header';

          const assigneeBtn = document.createElement('button');
          assigneeBtn.type = 'button';
          assigneeBtn.className = 'rt-task-ui__assignee';
          assigneeBtn.setAttribute('contenteditable', 'false');

          const avatar = document.createElement('img');
          avatar.className = 'rt-task-ui__avatar';
          avatar.alt = '';

          const nameSpan = document.createElement('span');
          nameSpan.className = 'rt-task-ui__assignee-name';

          assigneeBtn.appendChild(avatar);
          assigneeBtn.appendChild(nameSpan);

          const statusBtn = document.createElement('button');
          statusBtn.type = 'button';
          statusBtn.className = 'rt-task-ui__status';
          statusBtn.setAttribute('contenteditable', 'false');

          const dotsBtn = document.createElement('button');
          dotsBtn.type = 'button';
          dotsBtn.className = 'rt-task-ui__dots';
          dotsBtn.textContent = '⋯';
          dotsBtn.setAttribute('contenteditable', 'false');

          const closeBtn = document.createElement('button');
          closeBtn.type = 'button';
          closeBtn.className = 'rt-task-ui__close';
          closeBtn.textContent = '×';
          closeBtn.setAttribute('contenteditable', 'false');

          header.appendChild(assigneeBtn);
          header.appendChild(statusBtn);
          header.appendChild(dotsBtn);
          header.appendChild(closeBtn);

          const body = document.createElement('div');
          body.className = 'rt-task-ui__body';

          const contentDOM = document.createElement('div');
          contentDOM.className = 'rt-task-ui__content';
          body.appendChild(contentDOM);

          dom.appendChild(header);
          dom.appendChild(body);

          const safeGetPos = (): number | null => {
            try { return (getPos as any)(); } catch {
              try { return view.posAtDOM(dom, 0); } catch { return null; }
            }
          };

          const setAttrs = (patch: Record<string, any>) => {
            const pos = safeGetPos();
            if (pos == null) return;

            const taskType = view.state.schema.nodes['microapp_task'];
            const cur = view.state.doc.nodeAt(pos);
            if (!cur || cur.type !== taskType) return;

            const nextAttrs = { ...(cur.attrs as any), ...patch };
            view.dispatch(view.state.tr.setNodeMarkup(pos, taskType, nextAttrs).scrollIntoView());
            view.focus();
          };

          const apply = () => {
            const a = node.attrs as any;
            const src =
              a.assigneeAvatar ||
              (a.assigneeName
                ? 'https://api.dicebear.com/7.x/identicon/svg?seed=' + encodeURIComponent(a.assigneeName)
                : 'https://api.dicebear.com/7.x/identicon/svg?seed=unassigned');

            avatar.src = src;
            nameSpan.textContent = a.assigneeName || 'Unassigned';
            statusBtn.textContent = a.completed ? '✓ Complete' : '○ Incomplete';
          };

          // portal dropdown
          let portal: HTMLDivElement | null = null;
          let cleanups: Array<() => void> = [];

          const closePortal = () => {
            cleanups.forEach((fn) => fn());
            cleanups = [];
            portal?.remove();
            portal = null;
          };

          const positionPortal = () => {
            if (!portal) return;
            const r = assigneeBtn.getBoundingClientRect();
            portal.style.left = `${Math.round(r.left)}px`;
            portal.style.top = `${Math.round(r.bottom + 6)}px`;
            portal.style.width = `220px`;
          };

          const openPortal = () => {
            if (portal) { closePortal(); return; }

            portal = document.createElement('div');
            portal.className = 'rt-task-pop';

            const list = document.createElement('div');
            list.className = 'rt-task-pop__list';

            for (const u of users) {
              const item = document.createElement('button');
              item.type = 'button';
              item.className = 'rt-task-pop__item';

              const img = document.createElement('img');
              img.className = 'rt-task-pop__avatar';
              img.alt = '';
              img.src = u.avatarUrl || 'https://api.dicebear.com/7.x/identicon/svg?seed=' + encodeURIComponent(u.name);

              const txt = document.createElement('span');
              txt.textContent = u.name;

              item.appendChild(img);
              item.appendChild(txt);

              item.addEventListener('pointerdown', stopAll);
              item.addEventListener('click', (e) => {
                stopAll(e);
                setAttrs({ assigneeId: u.id, assigneeName: u.name, assigneeAvatar: u.avatarUrl ?? '' });
                closePortal();
              });

              list.appendChild(item);
            }

            portal.appendChild(list);
            document.body.appendChild(portal);
            positionPortal();

            const onOutside = (e: any) => {
              const t = e.target as Node;
              if (!portal) return;
              if (portal.contains(t) || assigneeBtn.contains(t as any)) return;
              closePortal();
            };
            const onScrollResize = () => positionPortal();

            document.addEventListener('pointerdown', onOutside, true);
            window.addEventListener('scroll', onScrollResize, true);
            window.addEventListener('resize', onScrollResize, true);

            cleanups.push(() => document.removeEventListener('pointerdown', onOutside, true));
            cleanups.push(() => window.removeEventListener('scroll', onScrollResize, true));
            cleanups.push(() => window.removeEventListener('resize', onScrollResize, true));
          };

          assigneeBtn.addEventListener('pointerdown', stopAll);
          assigneeBtn.addEventListener('click', (e) => { stopAll(e); openPortal(); });

          statusBtn.addEventListener('pointerdown', stopAll);
          statusBtn.addEventListener('click', (e) => { stopAll(e); setAttrs({ completed: !(node.attrs as any).completed }); });

          dotsBtn.addEventListener('pointerdown', stopAll);
          dotsBtn.addEventListener('click', (e) => { stopAll(e); alert('Más opciones (pendiente)'); });

          closeBtn.addEventListener('pointerdown', stopAll);
          closeBtn.addEventListener('click', (e) => {
            stopAll(e);
            closePortal();
            const pos = safeGetPos();
            if (pos == null) return;
            view.dispatch(view.state.tr.delete(pos, pos + node.nodeSize).scrollIntoView());
            view.focus();
          });

          apply();

          return {
            dom,
            contentDOM,
            update(updated) {
              if (updated.type !== node.type) return false;
              node = updated;
              apply();
              return true;
            },
            stopEvent(event) {
              const target = event.target as HTMLElement | null;
              if (!target) return false;
              if (contentDOM.contains(target)) return false; // escribir descripción
              if (target.closest('.rt-task-ui__header')) return true;
              return false;
            },
            destroy() {
              closePortal();
            },
          };
        },

        // =============== POLL ===============
        microapp_poll(node: PMNode, view, getPos) {
          const dom = document.createElement('section');
          dom.className = 'rt-poll-ui';

          const header = document.createElement('div');
          header.className = 'rt-poll-ui__header';

          const title = document.createElement('div');
          title.className = 'rt-poll-ui__title';
          title.textContent = 'Poll';

          const right = document.createElement('div');
          right.className = 'rt-poll-ui__header-right';

          const dots = document.createElement('button');
          dots.type = 'button';
          dots.className = 'rt-poll-ui__dots';
          dots.textContent = '⋯';
          dots.setAttribute('contenteditable', 'false');

          const close = document.createElement('button');
          close.type = 'button';
          close.className = 'rt-poll-ui__close';
          close.textContent = '×';
          close.setAttribute('contenteditable', 'false');

          right.appendChild(dots);
          right.appendChild(close);
          header.appendChild(title);
          header.appendChild(right);

          const body = document.createElement('div');
          body.className = 'rt-poll-ui__body';

          const questionWrap = document.createElement('div');
          questionWrap.className = 'rt-poll-ui__question';

          const contentDOM = document.createElement('div');
          contentDOM.className = 'rt-poll-ui__question-edit';
          questionWrap.appendChild(contentDOM);

          const optionsWrap = document.createElement('div');
          optionsWrap.className = 'rt-poll-ui__options';

          const renderOptions = () => {
            optionsWrap.innerHTML = '';
            const opts = ((node.attrs as any).options ?? ['Yes', 'No', 'Maybe']) as string[];
            opts.forEach((label: string, idx: number) => {
              const row = document.createElement('button');
              row.type = 'button';
              row.className = 'rt-poll-ui__opt';
              row.setAttribute('contenteditable', 'false');

              const icon = document.createElement('span');
              icon.className = 'rt-poll-ui__opt-icon';
              icon.textContent = idx === 0 ? '👍' : idx === 1 ? '👎' : '➖';

              const txt = document.createElement('span');
              txt.className = 'rt-poll-ui__opt-text';
              txt.textContent = label;

              row.appendChild(icon);
              row.appendChild(txt);

              row.addEventListener('pointerdown', stopAll);
              row.addEventListener('click', (e) => { stopAll(e); alert(`Voto: ${label} (pendiente)`); });

              optionsWrap.appendChild(row);
            });
          };

          renderOptions();

          body.appendChild(questionWrap);
          body.appendChild(optionsWrap);

          dom.appendChild(header);
          dom.appendChild(body);

          close.addEventListener('pointerdown', stopAll);
          close.addEventListener('click', (e) => {
            stopAll(e);
            const pos = (getPos as any)();
            view.dispatch(view.state.tr.delete(pos, pos + node.nodeSize).scrollIntoView());
            view.focus();
          });

          dots.addEventListener('pointerdown', stopAll);
          dots.addEventListener('click', (e) => { stopAll(e); alert('Más opciones (pendiente)'); });

          return {
            dom,
            contentDOM,
            update(updated) {
              if (updated.type !== node.type) return false;
              node = updated;
              renderOptions();
              return true;
            },
            stopEvent(event) {
              const target = event.target as HTMLElement | null;
              if (!target) return false;
              if (contentDOM.contains(target)) return false; // editar pregunta
              if (target.closest('.rt-poll-ui__header')) return true;
              if (target.closest('.rt-poll-ui__options')) return true;
              return false;
            },
          };
        },
      },
    },
  });
}
