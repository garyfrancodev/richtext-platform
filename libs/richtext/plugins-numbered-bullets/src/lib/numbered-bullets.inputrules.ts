import { inputRules, wrappingInputRule } from 'prosemirror-inputrules';
import { Plugin } from 'prosemirror-state';
import type { EditorCtx } from '@richtext/plugin-sdk';

export function numberedBulletsInputRulesFactory(ctx: EditorCtx): Plugin {
  const { schema } = ctx;
  const ol = schema.nodes['ordered_list'];
  if (!ol) return new Plugin({});

  // 1. + space => ordered_list(order=1)
  const rule = wrappingInputRule(
    /^(\d+)\.\s$/,
    ol,
    (m) => ({ order: +m[1], markerStyle: 'bubble' }),
    (match, node) => node.type === ol
  );

  return inputRules({ rules: [rule] });
}
