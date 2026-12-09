import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { BookOpenText, LoaderCircle, PenLine, BrainCircuit, Check, X } from 'lucide-react';
import type { Chapter, CodexEntry, Relationship, StoryBibleRule } from '@/src/types';
import { cancelAI, processChapterDraft } from '@/src/services/ai';
import { createAutoSnapshot } from '@/src/services/snapshotService';
import { extractChapterNarrativeMemory, saveNarrativeMemoryProposal, type NarrativeMemoryProposal } from '@/src/services/narrativeMemoryExtraction';

interface ChapterDraftWriterProps {
  editor: Editor;
  chapter: Chapter;
  previousChapter?: Chapter;
  previousChapterSummaries: { order: number; title: string; summary: string }[];
  contextReady: boolean;
  points: string[];
  bibleRules: StoryBibleRule[];
  codexEntries: CodexEntry[];
  relationships: Relationship[];
}

function toPlainText(value: string): string {
  const element = document.createElement('div');
  element.innerHTML = value.replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n').replace(/<br\s*\/?\s*>/gi, '\n');
  return (element.textContent || '').replace(/\s+/g, ' ').trim();
}

function toParagraphHtml(value: string): string {
  return value.trim().split(/\n\s*\n/).map(paragraph =>
    `<p>${paragraph.split('\n').map(line => line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')).join('<br>')}</p>`
  ).join('');
}

export function ChapterDraftWriter({ editor, chapter, previousChapter, previousChapterSummaries, contextReady, points, bibleRules, codexEntries, relationships }: ChapterDraftWriterProps) {
  const abortKey = useId();
  const [selectedPoint, setSelectedPoint] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [memoryBusy, setMemoryBusy] = useState(false);
  const [memoryProposals, setMemoryProposals] = useState<NarrativeMemoryProposal[]>([]);
  const [memoryMessage, setMemoryMessage] = useState('');
  const [savingProposal, setSavingProposal] = useState<number | null>(null);
  const mounted = useRef(true);
  const activePlan = useRef<string[] | null>(null);
  const latestPlan = useRef(points);
  const planChanged = useRef(false);
  const isActivePlanCurrent = () => {
    const active = activePlan.current;
    const latest = latestPlan.current;
    return active !== null && active.length === latest.length && active.every((point, index) => point === latest[index]);
  };
  useLayoutEffect(() => {
    latestPlan.current = points;
    setSelectedPoint(current => Math.min(current, Math.max(0, points.length - 1)));
    if (activePlan.current && (
      activePlan.current.length !== points.length ||
      activePlan.current.some((point, index) => point !== points[index])
    )) {
      planChanged.current = true;
      cancelAI(abortKey);
    }
  }, [points, abortKey]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; cancelAI(abortKey); };
  }, [abortKey]);
  const buildChapterContext = () => {
    const summaries = previousChapterSummaries.slice(-8).map(item => `${item.title}: ${item.summary.trim()}`).join('\n');
    const ending = previousChapter ? toPlainText(previousChapter.content || '').slice(-1400) : '';
    return [summaries ? `RINGKASAN BAB TERDAHULU:\n${summaries}` : '', ending ? `AKHIR BAB SEBELUMNYA:\n${ending}` : ''].filter(Boolean).join('\n\n');
  };

  const appendGenerated = (text: string) => {
    const html = toParagraphHtml(text);
    if (!html) throw new Error('AI tidak menghasilkan teks yang bisa dimasukkan.');
    if (editor.isDestroyed) throw new Error('Editor sudah ditutup. Draf tidak dimasukkan.');
    const inserted = editor.chain().focus().setTextSelection(editor.state.doc.content.size - 1).insertContent(html).run();
    if (!inserted) throw new Error('Editor menolak hasil draf. Periksa kembali naskah sebelum mencoba lagi.');
  };

  const writePoints = async (indices: number[]) => {
    if (busy || !editor || editor.isDestroyed || indices.length === 0) return;
    setBusy(true); setError(''); setPreview('');
    activePlan.current = [...points];
    planChanged.current = false;
    try {
      const existingText = editor.getText().trim();
      if (existingText) {
        const snapshotId = await createAutoSnapshot(chapter.id!, editor.getHTML(), 'Sebelum menulis draf AI');
        if (!mounted.current || editor.isDestroyed) return;
        if (!isActivePlanCurrent()) {
          planChanged.current = true;
          throw new Error('Rencana bab berubah saat AI menulis.');
        }
        if (snapshotId == null) throw new Error('Snapshot pengaman gagal dibuat. Draf tidak diubah.');
      }
      let truncatedAt: number | null = null;
      for (let position = 0; position < indices.length; position++) {
        const index = indices[position];
        const point = points[index];
        if (!point) continue;
        setProgress(`Menulis poin ${index + 1} dari ${points.length}…`);
        setPreview('');
        const draftBeforeRequest = editor.getHTML();
        const currentDraft = editor.getText().trim();
        const result = await processChapterDraft({
          abortKey, chapterId: chapter.id!, projectId: chapter.projectId, chapterTitle: chapter.title, point, planPoints: [...points], activePointIndex: index, chapterContext: buildChapterContext(),
          draftOpening: currentDraft.length > 5000 ? currentDraft.slice(0, 1800) : '', draftTextForMatching: currentDraft, previousDraft: currentDraft.slice(-5000), bibleRules, codexEntries, relationships,
          onChunk: chunk => { if (mounted.current) setPreview(previous => previous + chunk); },
        });
        if (!mounted.current || editor.isDestroyed) return;
        if (!isActivePlanCurrent()) {
          planChanged.current = true;
          throw new Error('Rencana bab berubah saat AI menulis.');
        }
        if (editor.getHTML() !== draftBeforeRequest) throw new Error('Naskah berubah saat AI sedang menulis. Hasil AI tidak dimasukkan agar perubahanmu tetap aman. Jalankan kembali poin ini.');
        if (!result.text) throw new Error(`Poin ${index + 1} tidak menghasilkan teks.`);
        appendGenerated(result.text);
        if (result.status === 'length') {
          truncatedAt = index + 1;
          setSelectedPoint(index);
          break;
        }
        setSelectedPoint(Math.min(index + 1, points.length - 1));
      }
      if (truncatedAt === null && indices.length === points.length && indices[0] === 0) await extractMemory(true);
      if (!mounted.current) return;
      setProgress(truncatedAt === null
        ? 'Selesai. Draf sudah ditambahkan ke editor.'
        : `Poin ${truncatedAt} mencapai batas keluaran AI. Bagian yang dihasilkan sudah ditambahkan; pilih Tulis Poin Ini untuk melanjutkan poin tersebut.`);
      setPreview('');
    } catch (cause) {
      if (mounted.current) {
        setError(planChanged.current
          ? 'Rencana bab berubah saat AI menulis. Proses dihentikan agar poin lama tidak masuk ke naskah.'
          : cause instanceof Error ? cause.message : 'Penulisan draf gagal.');
        setProgress('Proses berhenti. Bagian yang sudah berhasil ditulis tetap tersimpan di editor.');
      }
    } finally {
      activePlan.current = null;
      planChanged.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const extractMemory = async (afterFullDraft = false) => {
    if (memoryBusy || (busy && !afterFullDraft) || editor.isDestroyed) return;
    const chapterText = editor.getText().trim();
    if (chapterText.length < 300) { setMemoryMessage('Naskah minimal 300 karakter untuk dianalisis.'); return; }
    setMemoryBusy(true); setMemoryMessage(''); setMemoryProposals([]);
    try {
      const result = await extractChapterNarrativeMemory({
        projectId: chapter.projectId, chapterId: chapter.id!, chapterTitle: chapter.title,
        chapterText, bibleRules, codexEntries, relationships,
      });
      if (!mounted.current || editor.isDestroyed) return;
      if (editor.getText().trim() !== chapterText) throw new Error('Naskah berubah selama analisis. Jalankan ekstraksi ulang agar kutipan tetap akurat.');
      setMemoryProposals(result.proposals);
      setMemoryMessage(result.proposals.length
        ? `${result.proposals.length} usulan ditemukan. Periksa bukti sebelum menyimpan.${result.rejectedCount ? ` ${result.rejectedCount} usulan tanpa bukti valid diabaikan.` : ''}`
        : 'Tidak ditemukan peristiwa yang cukup kuat dengan kutipan bukti valid.');
    } catch (cause) {
      if (mounted.current) setMemoryMessage(cause instanceof Error ? cause.message : 'Ekstraksi memori gagal.');
    } finally { if (mounted.current) setMemoryBusy(false); }
  };
  const saveProposal = async (proposal: NarrativeMemoryProposal, index: number) => {
    if (savingProposal !== null || editor.isDestroyed) return;
    const currentText = editor.getText();
    const normalize = (value:string) => value.toLocaleLowerCase().replace(new RegExp(String.fromCharCode(92) + 's+', 'g'), ' ').trim();
    if (!normalize(currentText).includes(normalize(proposal.sourceExcerpt))) {
      setMemoryMessage('Kutipan bukti tidak lagi ditemukan di naskah. Ekstrak ulang setelah memeriksa perubahan bab.');
      return;
    }
    setSavingProposal(index);
    try {
      const result = await saveNarrativeMemoryProposal(chapter.projectId, chapter.id!, proposal);
      setMemoryProposals(current => current.filter((_, itemIndex) => itemIndex !== index));
      setMemoryMessage(result === 'saved' ? 'Memori disimpan ke Timeline.' : 'Usulan ini sudah pernah disimpan, duplikat diabaikan.');
    } catch (cause) {
      setMemoryMessage(cause instanceof Error ? cause.message : 'Gagal menyimpan memori.');
    } finally { setSavingProposal(null); }
  };
  if (points.length === 0 && editor.getText().trim().length === 0) return null;
  return (
    <section className="mx-3 my-2 rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-sm dark:border-indigo-900 dark:bg-indigo-950/20" aria-label="Penulisan Draf dengan AI">
      <div className="mb-2 flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100"><BookOpenText size={16} /> Tulis Bab dengan AI</div>
      {!contextReady && <p role="status" className="mb-2 text-xs text-slate-500">Menyiapkan konteks bab sebelumnya…</p>}
      {points.length > 0 && <label className="mb-2 block text-xs text-slate-600 dark:text-slate-300">Poin rencana
        <select value={selectedPoint} disabled={busy || !contextReady} onChange={event => setSelectedPoint(Number(event.target.value))} className="mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-sm dark:border-slate-700 dark:bg-slate-900">
          {points.map((point, index) => <option key={`${index}-${point}`} value={index}>{index + 1}. {point}</option>)}
        </select>
      </label>}
      {points.length > 0 && <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !contextReady} onClick={() => void writePoints([selectedPoint])} className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-2 text-white disabled:opacity-50"><PenLine size={14} /> Tulis Poin Ini</button>
        <button type="button" disabled={busy || !contextReady} onClick={() => void writePoints(points.slice(selectedPoint).map((_, offset) => selectedPoint + offset))} className="rounded-md border border-indigo-300 px-3 py-2 text-indigo-700 disabled:opacity-50 dark:border-indigo-800 dark:text-indigo-300">Tulis Semua Poin</button>
      </div>}
      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Tulis Semua Poin dimulai dari poin yang dipilih hingga poin terakhir.</p>
      {busy && <p role="status" className="mt-2 flex items-center gap-2 text-xs text-indigo-700 dark:text-indigo-300"><LoaderCircle size={14} className="animate-spin" /> {progress}</p>}
      {!busy && progress && <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{progress}</p>}
      {busy && preview && <p className="mt-2 max-h-28 overflow-y-auto whitespace-pre-wrap rounded bg-white/70 p-2 text-xs text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">{preview.slice(-1200)}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-rose-600">{error}</p>}
      <div className="mt-3 border-t border-indigo-200 pt-3 dark:border-indigo-900">
        <button type="button" disabled={busy || memoryBusy} onClick={() => void extractMemory()}
          className="inline-flex items-center gap-1.5 rounded-md border border-indigo-300 px-3 py-2 text-indigo-700 disabled:opacity-50 dark:border-indigo-800 dark:text-indigo-300">
          {memoryBusy ? <LoaderCircle size={14} className="animate-spin" /> : <BrainCircuit size={14} />}
          {memoryBusy ? 'Menganalisis naskah…' : 'Ekstrak Memori Bab'}
        </button>
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Setelah Tulis Semua Poin menyelesaikan seluruh bab, AI akan menyiapkan usulan otomatis. Kamu tetap harus memeriksa dan menyetujuinya sebelum disimpan.</p>
        {memoryMessage && <p role="status" className="mt-2 text-xs text-slate-600 dark:text-slate-300">{memoryMessage}</p>}
        {memoryProposals.length > 0 && <div className="mt-2 space-y-2">
          {memoryProposals.map((proposal, index) => <article key={`${proposal.sourceExcerpt}-${index}`} className="rounded-md border border-indigo-200 bg-white p-3 dark:border-indigo-900 dark:bg-slate-900">
            <div className="font-semibold text-slate-800 dark:text-slate-100">{proposal.title}</div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{proposal.description}</p>
            {!!proposal.stateChanges.length && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Perubahan: {proposal.stateChanges.map(change => `${change.subject}: ${change.before ? `${change.before} → ` : ''}${change.after}`).join('; ')}</p>}
            {!!proposal.knowledgeChanges.length && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Pengetahuan: {proposal.knowledgeChanges.map(change => `${codexEntries.find(entry => entry.id === change.characterId)?.name ?? 'Tokoh'} · ${change.status} · ${change.detail}`).join('; ')}</p>}
            <blockquote className="mt-2 border-l-2 border-indigo-300 pl-2 text-[11px] italic text-slate-500">“{proposal.sourceExcerpt}”</blockquote>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={savingProposal !== null} onClick={() => void saveProposal(proposal,index)} className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-1.5 text-xs text-white disabled:opacity-50"><Check size={13}/>{savingProposal === index ? 'Menyimpan…' : 'Setujui & Simpan'}</button>
              <button type="button" disabled={savingProposal !== null} onClick={() => setMemoryProposals(current => current.filter((_, itemIndex) => itemIndex !== index))} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-600 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"><X size={13}/>Abaikan</button>
            </div>
          </article>)}
        </div>}
      </div>
    </section>
  );
}