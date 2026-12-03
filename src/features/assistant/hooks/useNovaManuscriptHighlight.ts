import { useEffect, useRef } from 'react';
import { getTextSerializersFromSchema, type Editor, type Range } from '@tiptap/core';
import { NOVA_MANUSCRIPT_HIGHLIGHT, novaManuscriptHighlightKey } from '@/src/features/editor/extensions/NovaManuscriptHighlight';
import { useToast } from '@/src/hooks/useToast';

function locateManuscript(editor: Editor, manuscript: string): Range[] | undefined {
  const { doc } = editor.state;
  const serializers = getTextSerializersFromSchema(editor.schema);
  const range = { from: 0, to: doc.content.size };
  const segments: Array<{ start: number; end: number; position: number; size: number; isText: boolean }> = [];
  let text = '';
  // Follow TipTap's getText serialization so the stored excerpt maps back to document positions.
  doc.nodesBetween(range.from, range.to, (node, position, parent, index) => {
    if (node.isBlock && position > 0) text += '\n\n';
    const serialize = serializers[node.type.name];
    const part = serialize && parent
      ? serialize({ node, pos: position, parent, index, range })
      : node.text ?? '';
    if (part) {
      segments.push({ start: text.length, end: text.length + part.length, position, size: node.nodeSize, isText: node.isText });
      text += part;
    }
    if (serialize) return false;
  });

  const excerpt = /^\[CHAPTER EXCERPT\]\n([\s\S]*)\n\[END EXCERPT\]$/.exec(manuscript);
  const parts = excerpt && !text.includes(manuscript) ? excerpt[1].split('\n\n[...]\n\n') : [manuscript];
  const ranges: Range[] = [];
  for (const excerptPart of parts) {
    // The editor adds ellipses when the active window omits surrounding text.
    const part = text.includes(excerptPart)
      ? excerptPart
      : excerptPart.replace(/^\.\.\. | \.\.\.$/g, '');
    const start = text.indexOf(part);
    if (!part.trim() || start < 0 || text.indexOf(part, start + 1) >= 0) return;
    const end = start + part.length;
    const first = segments.find(segment => segment.end > start);
    const last = segments.findLast(segment => segment.start < end);
    if (!first || !last) return;
    const from = first.position + (first.isText ? Math.max(0, start - first.start) : 0);
    const to = last.position + (last.isText ? Math.min(last.size, end - last.start) : last.size);
    if (from >= to) return;
    ranges.push({ from, to });
  }
  return ranges;
}

export function useNovaManuscriptHighlight(editor: Editor | null | undefined, chapterId?: number) {
  const { toast } = useToast();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    if (editor && !editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(novaManuscriptHighlightKey, []));
  }, [editor, chapterId]);

  return (manuscript: string) => {
    if (!editor || editor.isDestroyed || chapterId === undefined) return;
    const ranges = locateManuscript(editor, manuscript);
    if (!ranges) {
      toast.info('Cuplikan ini sudah berubah atau lokasinya tidak bisa dipastikan di bab aktif.');
      return;
    }

    clearTimeout(timer.current);
    editor.view.dispatch(editor.state.tr.setMeta(novaManuscriptHighlightKey, ranges));
    editor.view.dom.querySelector(`[${NOVA_MANUSCRIPT_HIGHLIGHT}]`)
      ?.scrollIntoView({ block: 'center', inline: 'nearest' });
    timer.current = setTimeout(() => {
      timer.current = undefined;
      if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(novaManuscriptHighlightKey, []));
    }, 5000);
  };
}
