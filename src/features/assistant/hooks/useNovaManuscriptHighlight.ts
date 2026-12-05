import { useCallback, useEffect, useRef } from 'react';
import { getTextSerializersFromSchema, type Editor, type Range } from '@tiptap/core';
import { NOVA_MANUSCRIPT_HIGHLIGHT, novaManuscriptHighlightKey } from '@/src/features/editor/extensions/NovaManuscriptHighlight';
import { useToast } from '@/src/hooks/useToast';

function readManuscriptWithPositions(editor: Editor, legacySpacing = false) {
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
      const previous = segments.at(-1);
      // Older snapshots can have a space at a formatting boundary between adjacent text nodes.
      if (legacySpacing && node.isText && previous?.isText && previous.end === text.length &&
        previous.position + previous.size === position) text += ' ';
      segments.push({ start: text.length, end: text.length + part.length, position, size: node.nodeSize, isText: node.isText });
      text += part;
    }
    if (serialize) return false;
  });
  return { text, segments };
}

function findManuscriptRanges(
  { text, segments }: ReturnType<typeof readManuscriptWithPositions>,
  parts: string[],
  chapterReference: boolean,
): Range[] | 'ambiguous' | undefined {
  const ranges: Range[] = [];
  for (const excerptPart of parts) {
    // The editor adds ellipses when the active window omits surrounding text.
    const part = chapterReference
      ? excerptPart.replace(/\n\[…\]$/, '').trim()
      : text.includes(excerptPart) ? excerptPart : excerptPart.replace(/^\.\.\. | \.\.\.$/g, '');
    if (!part.trim()) return;
    // The chapter worker and TipTap serialize paragraph whitespace differently.
    const escaped = part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(chapterReference ? escaped.replace(/\s+/g, '\\s+') : escaped, 'g');
    const match = pattern.exec(text);
    if (!match) return;
    const start = match.index;
    pattern.lastIndex = start + 1;
    if (pattern.test(text)) return 'ambiguous';
    const end = start + match[0].length;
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

function locateManuscript(editor: Editor, manuscript: string, chapterReference: boolean): Range[] | undefined {
  const document = readManuscriptWithPositions(editor);
  const source = chapterReference
    ? manuscript.replace(/^\[BAB RUJUKAN: [\s\S]*?\]\n(?=\[CHAPTER EXCERPT\]\n)/, '')
    : manuscript;
  const excerpt = /^\[CHAPTER EXCERPT\]\n([\s\S]*)\n\[END EXCERPT\]$/.exec(source);
  const parts = excerpt && !document.text.includes(source) ? excerpt[1].split('\n\n[...]\n\n') : [source];
  const ranges = findManuscriptRanges(document, parts, chapterReference) ??
    (chapterReference ? findManuscriptRanges(readManuscriptWithPositions(editor, true), parts, true) : undefined);
  return ranges === 'ambiguous' ? undefined : ranges;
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

  return useCallback((manuscript: string, chapterReference = false) => {
    if (!editor || editor.isDestroyed || chapterId === undefined) return;
    const ranges = locateManuscript(editor, manuscript, chapterReference);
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
  }, [editor, chapterId, toast]);
}
