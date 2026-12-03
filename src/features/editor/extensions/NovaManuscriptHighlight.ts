import { Extension, type Range } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export const novaManuscriptHighlightKey = new PluginKey<DecorationSet>('novaManuscriptHighlight');
export const NOVA_MANUSCRIPT_HIGHLIGHT = 'data-nova-manuscript-highlight';

export const NovaManuscriptHighlight = Extension.create({
  name: 'novaManuscriptHighlight',
  addProseMirrorPlugins() {
    return [new Plugin<DecorationSet>({
      key: novaManuscriptHighlightKey,
      state: {
        init: () => DecorationSet.empty,
        apply(tr, previous) {
          const ranges = tr.getMeta(novaManuscriptHighlightKey) as Range[] | undefined;
          if (ranges) {
            return DecorationSet.create(tr.doc, ranges.map(({ from, to }) =>
              Decoration.inline(from, to, {
                [NOVA_MANUSCRIPT_HIGHLIGHT]: '',
                class: 'bg-amber-200 text-slate-900 dark:bg-amber-300',
              }),
            ));
          }
          return tr.docChanged ? DecorationSet.empty : previous;
        },
      },
      props: {
        decorations: state => novaManuscriptHighlightKey.getState(state),
      },
    })];
  },
});
