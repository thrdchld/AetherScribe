import { useChapterList } from '@/src/hooks/useChapterQueries';
import { readManuscriptExport } from '@/src/services/manuscriptExport';
import { ModalDialog } from '@/src/components/common/ModalDialog';
/**
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useId, useRef } from 'react';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';
import { FileDown, FileText, Globe, Loader2, CheckCircle2, X, FileEdit, BookOpen, CheckSquare, Square } from 'lucide-react';
import { motion } from 'motion/react';
import { Project, Chapter } from '@/src/types';
import { htmlToMarkdown, stripRevisionComments } from '@/src/lib/editorUtils';

interface ExportManagerProps {
  projectId: number;
  onClose: () => void;
}

type ExportFormat = 'md' | 'pdf' | 'docx' | 'epub';
type ExportStatus = 'idle' | 'processing' | 'success';

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Kembalikan kendali ke event loop agar React sempat mengecat (spinner) & UI tak beku. */
const yieldToUI = () => new Promise<void>((r) => setTimeout(r, 0));

export function ExportManager({ projectId, onClose }: ExportManagerProps) {
  const [status, setStatus] = useState<ExportStatus>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [format, setFormat] = useState<ExportFormat>('md');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [initialized, setInitialized] = useState(false);

  const chapters = useChapterList(projectId);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const busy = status === 'processing';

  useEffect(() => {
    if (status !== 'success') return;
    const timeout = setTimeout(onClose, 2000);
    return () => clearTimeout(timeout);
  }, [status, onClose]);

  // Default: pilih semua bab saat daftar pertama kali termuat.
  useEffect(() => {
    if (chapters && !initialized) {
      setSelectedIds(new Set(chapters.map(c => c.id!)));
      setInitialized(true);
    }
  }, [chapters, initialized]);

  const selectedChapters = useMemo(
    () => (chapters || []).filter(c => selectedIds.has(c.id!)),
    [chapters, selectedIds],
  );

  const selectedWords = useMemo(
    () => selectedChapters.reduce((sum, c) => sum + c._computedWordCount, 0),
    [selectedChapters],
  );

  const allSelected = !!chapters && chapters.length > 0 && selectedChapters.length === chapters.length;

  const toggleChapter = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (!chapters) return;
    setSelectedIds(allSelected ? new Set() : new Set(chapters.map(c => c.id!)));
  };

  // ── Eksportir ────────────────────────────────────────────────────────────────

  const exportMarkdown = (list: Chapter[], exportProject: Project) => {
    let content = `# ${exportProject?.name || 'Untitled Project'}\n\n`;
    list.forEach(ch => {
      content += `## ${ch.title}\n\n${htmlToMarkdown(ch.content)}\n\n`;
    });
    saveAs(new Blob([content], { type: 'text/markdown' }), `${exportProject?.name || 'Manuscript'}.md`);
  };

  const exportPDF = async (list: Chapter[], exportProject: Project) => {
    const { buildManuscriptPdf } = await import('@/src/lib/manuscriptPdf');
    const title = exportProject?.name || 'Manuscript';
    const doc = await buildManuscriptPdf(title, list);
    doc.save(`${title}.pdf`);
  };

  const htmlToDocxElements = (html: string): Paragraph[] => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const elements: Paragraph[] = [];

    const processNode = (node: Node, styles: { bold?: boolean; italics?: boolean } = {}): TextRun[] => {
      let runs: TextRun[] = [];
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.textContent) {
          runs.push(new TextRun({ text: node.textContent, bold: styles.bold, italics: styles.italics, size: 24, font: 'Times New Roman' }));
        }
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement;
        const nextStyles = { ...styles };
        if (el.tagName === 'STRONG' || el.tagName === 'B') nextStyles.bold = true;
        if (el.tagName === 'EM' || el.tagName === 'I') nextStyles.italics = true;
        el.childNodes.forEach(child => { runs = runs.concat(processNode(child, nextStyles)); });
      }
      return runs;
    };

    const runsOfChildren = (el: HTMLElement, styles: { bold?: boolean; italics?: boolean } = {}): TextRun[] => {
      const runs: TextRun[] = [];
      el.childNodes.forEach(child => { runs.push(...processNode(child, styles)); });
      return runs;
    };

    // Konversi satu elemen BLOK → daftar Paragraph. Rekursif agar `<ul>/<ol>/<blockquote>`
    // TIDAK diratakan jadi satu paragraf (bug lama: semua `<li>` menyatu). TipTap
    // membungkus isi item di `<p>`, jadi `<li>` bisa memuat `<p>` dan/atau sub-list.
    const blockToParagraphs = (el: HTMLElement, depth = 0): Paragraph[] => {
      const tag = el.tagName;

      if (tag === 'P') {
        const children = runsOfChildren(el);
        return children.length ? [new Paragraph({ children, spacing: { after: 200, line: 360 }, alignment: AlignmentType.JUSTIFIED })] : [];
      }

      if (/^H[1-6]$/.test(tag)) {
        const level = parseInt(tag.substring(1));
        const headingMap: Record<number, any> = { 1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3 };
        return [new Paragraph({ children: runsOfChildren(el), heading: headingMap[level] || HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } })];
      }

      if (tag === 'UL' || tag === 'OL') {
        const paras: Paragraph[] = [];
        let n = 1;
        Array.from(el.children).forEach((li) => {
          if (li.tagName !== 'LI') return;
          // Pisahkan run inline item dari sub-list (yang diproses rekursif berindent).
          const inline: TextRun[] = [];
          const nested: HTMLElement[] = [];
          li.childNodes.forEach((child) => {
            const c = child as HTMLElement;
            if (child.nodeType === Node.ELEMENT_NODE && (c.tagName === 'UL' || c.tagName === 'OL')) nested.push(c);
            else inline.push(...processNode(child));
          });
          if (inline.length) {
            if (tag === 'OL') {
              // Nomor manual (hindari konfigurasi numbering docx); indent per kedalaman.
              paras.push(new Paragraph({ children: [new TextRun({ text: `${n}. `, size: 24, font: 'Times New Roman' }), ...inline], indent: { left: 720 * (depth + 1) }, spacing: { after: 120 } }));
            } else {
              paras.push(new Paragraph({ children: inline, bullet: { level: depth }, spacing: { after: 120 } }));
            }
          }
          n++;
          nested.forEach((nl) => paras.push(...blockToParagraphs(nl, depth + 1)));
        });
        return paras;
      }

      if (tag === 'BLOCKQUOTE') {
        // Satu paragraf per blok-anak (atau seluruh isi), indentasi + miring.
        const blocks = Array.from(el.children).filter((c) => c.nodeType === Node.ELEMENT_NODE) as HTMLElement[];
        const targets = blocks.length ? blocks : [el];
        const paras: Paragraph[] = [];
        targets.forEach((t) => {
          const runs = runsOfChildren(t, { italics: true });
          if (runs.length) paras.push(new Paragraph({ children: runs, indent: { left: 720 }, spacing: { after: 200 } }));
        });
        return paras;
      }

      // Blok lain dengan isi teks → satu paragraf biasa.
      const children = runsOfChildren(el);
      return children.length ? [new Paragraph({ children, spacing: { after: 200 } })] : [];
    };

    doc.body.childNodes.forEach(node => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        elements.push(...blockToParagraphs(node as HTMLElement));
      } else if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
        elements.push(new Paragraph({ children: [new TextRun({ text: node.textContent, size: 24, font: 'Times New Roman' })], spacing: { after: 200 } }));
      }
    });

    return elements;
  };

  const exportDocx = async (list: Chapter[], exportProject: Project) => {
    const sections: Paragraph[] = [];
    for (let i = 0; i < list.length; i++) {
      const ch = list[i];
      sections.push(new Paragraph({ text: ch.title, heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, spacing: { before: 400, after: 400 } }));
      sections.push(...htmlToDocxElements(ch.content || ''));
      if ((i & 7) === 7) await yieldToUI(); // DOMParser per bab → yield agar UI tak beku
    }

    const doc = new Document({
      title: exportProject?.name,
      sections: [{ properties: { page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } }, children: sections }],
    });

    const buffer = await Packer.toBlob(doc);
    saveAs(buffer, `${exportProject?.name || 'Manuscript'}.docx`);
  };

  const exportEpub = async (list: Chapter[], exportProject: Project) => {
    const { buildEpub } = await import('@/src/lib/epub');
    const bytes = buildEpub({
      title: exportProject?.name || 'Manuscript',
      identifier: makeUuid(),
      language: 'id',
      chapters: list.map((ch, i) => ({
        title: ch.title || `Bab ${i + 1}`,
        html: ch.content || '',
      })),
    });
    saveAs(new Blob([bytes], { type: 'application/epub+zip' }), `${exportProject?.name || 'Manuscript'}.epub`);
  };

  const handleExport = async () => {
    if (status !== 'idle' || selectedChapters.length === 0) return;
    setErrorMessage('');
    setStatus('processing');
    try {
      // Beri React satu tick untuk mengecat overlay "processing" SEBELUM kerja berat
      // sinkron (jsPDF/DOMParser) memblokir main thread — kalau tidak, spinner tak
      // pernah tampil & UI beku pada naskah besar.
      await yieldToUI();
      const { chapters: freshChapters, project } = await readManuscriptExport(projectId, selectedChapters.map(chapter => chapter.id));
      // PDF dan EPUB menangani HTML sumber sendiri lewat parser prosa non-DOM.
      const cleaned = format === 'md' || format === 'docx'
        ? freshChapters.map(c => ({ ...c, content: stripRevisionComments(c.content || '') }))
        : freshChapters;
      switch (format) {
        case 'md': exportMarkdown(cleaned, project); break;
        case 'pdf': await exportPDF(cleaned, project); break;
        case 'docx': await exportDocx(cleaned, project); break;
        case 'epub': await exportEpub(cleaned, project); break;
      }
      setStatus('success');
    } catch (error) {
      console.error(error);
      setErrorMessage(error instanceof Error ? error.message : 'Ekspor gagal.');
      setStatus('idle');
    }
  };

  const formatOptions: { id: ExportFormat; label: string; icon: typeof FileText; color: string }[] = [
    { id: 'md', label: 'Markdown', icon: FileEdit, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' },
    { id: 'pdf', label: 'PDF', icon: FileText, color: 'text-red-600 bg-red-50 dark:bg-red-900/20' },
    { id: 'docx', label: 'Word', icon: Globe, color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20' },
    { id: 'epub', label: 'EPUB', icon: BookOpen, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
  ];

  return (
    <ModalDialog className="max-w-md rounded-2xl" titleId={titleId} initialFocus={closeRef} onClose={onClose} busy={busy}>
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 w-full rounded-2xl shadow-3xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90dvh]"
      >
        <header className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-none">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-slate-800 dark:text-slate-200">Ekspor Naskah</h2>
            <p className="text-xs text-slate-400 dark:text-slate-500">Siapkan cerita Anda untuk dunia.</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} disabled={busy} className="p-2 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-800 rounded-full text-slate-400 dark:text-slate-500" title="Tutup">
            <X size={18} />
          </button>
        </header>

        <fieldset disabled={busy} className="min-w-0 p-6 space-y-6 overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {formatOptions.map((f) => (
              <button
                type="button"
                key={f.id}
                aria-pressed={format === f.id}
                onClick={() => setFormat(f.id)}
                className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all ${
                  format === f.id
                    ? 'border-indigo-500 ring-4 ring-indigo-50 dark:ring-indigo-900/10 bg-white dark:bg-slate-800'
                    : 'border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 opacity-60'
                }`}
              >
                <div className={`p-2 rounded-lg ${f.color}`}>
                  <f.icon size={18} />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider dark:text-slate-300">{f.label}</span>
              </button>
            ))}
          </div>

          {/* Pemilihan bab */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Bab yang Diekspor</h3>
              <button type="button" onClick={toggleAll} className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1">
                {allSelected ? <Square size={12} /> : <CheckSquare size={12} />}
                {allSelected ? 'Kosongkan' : 'Pilih Semua'}
              </button>
            </div>
            <div className="max-h-44 overflow-y-auto custom-scrollbar rounded-xl border border-slate-100 dark:border-slate-800 divide-y divide-slate-50 dark:divide-slate-800/50">
              {!chapters && (
                <div className="p-4 text-center text-xs text-slate-400"><Loader2 size={16} className="animate-spin mx-auto" /></div>
              )}
              {chapters && chapters.length === 0 && (
                <div className="p-4 text-center text-xs text-slate-400 italic">Belum ada bab.</div>
              )}
              {chapters?.map((ch) => {
                const checked = selectedIds.has(ch.id!);
                return (
                  <button
                    type="button"
                    key={ch.id}
                    aria-pressed={checked}
                    onClick={() => toggleChapter(ch.id!)}
                    className="w-full flex items-center gap-3 p-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {checked
                      ? <CheckSquare size={16} className="text-indigo-600 shrink-0" />
                      : <Square size={16} className="text-slate-300 dark:text-slate-600 shrink-0" />}
                    <span className={`text-sm truncate flex-1 ${checked ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400 dark:text-slate-500'}`}>
                      {ch.title || 'Tanpa Judul'}
                    </span>
                    <span className="text-[10px] text-slate-400 shrink-0">{ch._computedWordCount.toLocaleString()}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-100 dark:border-slate-800">
            <h3 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">Ringkasan Ekspor</h3>
            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Bab Dipilih:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{selectedChapters.length} / {chapters?.length ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span>Total Kata:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{selectedWords.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </fieldset>

        <div className="p-6 pt-0 flex-none">
          {errorMessage && <p role="alert" className="mb-3 text-sm text-red-700 dark:text-red-300">{errorMessage}</p>}
          <button
            type="button"
            disabled={status !== 'idle' || selectedChapters.length === 0}
            onClick={handleExport}
            className={`w-full py-4 rounded-xl flex items-center justify-center gap-3 text-sm font-bold transition-all shadow-lg ${
              status === 'success' ? 'bg-emerald-500 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 disabled:pointer-events-none'
            }`}
          >
            {status === 'idle' && (<><FileDown size={18} />Buat Ekspor {format.toUpperCase()}</>)}
            {status === 'processing' && (<><Loader2 size={18} className="animate-spin" />Diseduh naskahnya...</>)}
            {status === 'success' && (<><CheckCircle2 size={18} />Ekspor Selesai!</>)}
          </button>
        </div>
      </motion.div>
    </ModalDialog>
  );
}
