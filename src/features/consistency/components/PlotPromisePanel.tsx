/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pelacak Janji Plot (Chekhov's Gun) — ledger yang dideklarasikan penulis.
 * Logika turunan di src/lib/plotPromises.ts; panel ini CRUD + menyajikan status.
 * Pelacakan deterministik & nol token (via PresenceIndex / kata kunci).
 */

import { useDeleteConfirmation } from '@/src/hooks/useDeleteConfirmation';
import React, { useMemo, useState } from 'react';
import { addPlotPromise, updatePlotPromise, deletePlotPromise, setPlotPromiseStatus } from '@/src/services/continuityOperations';
import { db } from '@/src/db';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Plus, Loader2, Target, Trash2, Pencil, ArrowUpRight, X, Check,
  AlertTriangle, EyeOff, CheckCircle2, Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { useProjectData } from '@/src/hooks/useProjectData';
import { usePlainChapters, type PlainChapter } from '@/src/hooks/usePlainChapters';
import { PlotPromise, PlotPromiseImportance, PlotPromiseStatus } from '@/src/types';
import { analyzePromises, analyzePayoffs, extractKeywordCandidates, PayoffState } from '@/src/lib/plotPromises';
import { usePresenceIndex } from '@/src/hooks/usePresenceIndex';
import { cn } from '@/src/lib/utils';

interface PlotPromisePanelProps {
  projectId: number;
  onOpenGuide: () => void;
}

const IMPORTANCE_META: Record<PlotPromiseImportance, { label: string; cls: string }> = {
  high: { label: 'Penting', cls: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-900/20 dark:text-rose-400 dark:border-rose-800/40' },
  medium: { label: 'Sedang', cls: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700' },
  low: { label: 'Ringan', cls: 'bg-slate-50 text-slate-400 border-slate-200 dark:bg-slate-800/50 dark:text-slate-500 dark:border-slate-700' },
};

export function PlotPromisePanel({ projectId, onOpenGuide }: PlotPromisePanelProps) {
  const { requestDelete, deleteDialog } = useDeleteConfirmation();
  const { setActiveChapterId, setViewMode } = useNavigation();
  const { codexEntries } = useProjectData(projectId);

  const chapters = usePlainChapters(projectId);
  const promises = useLiveQuery(() =>
    db.plotPromises.where('projectId').equals(projectId).toArray()
  , [projectId]);

  const [dormancyThreshold, setDormancyThreshold] = useState(4);
  const [editing, setEditing] = useState<PlotPromise | 'new' | null>(null);
  const [list, setList] = useState<'open' | 'closed' | 'quiet'>('open');

  // Teks bab polos di-memo (ref stabil selama data tak berubah) untuk feed worker.
  const plain = chapters || null;

  // Scan kehadiran (nama+alias) di WORKER agar main thread tak jank pada naskah besar.
  const presenceIndex = usePresenceIndex(plain, codexEntries);

  // Derivasi murni & cepat; menunggu index worker siap.
  const report = useMemo(() => {
    if (!plain || !promises || !presenceIndex) return null;
    return analyzePromises(promises, plain, codexEntries, { dormancyThreshold, index: presenceIndex });
  }, [plain, promises, codexEntries, dormancyThreshold, presenceIndex]);

  const openChapter = async (id: number) => {
    if (await setActiveChapterId(id)) await setViewMode('write');
  };

  const setStatus = (p: PlotPromise, status: PlotPromiseStatus) => {
    if (p.id != null) setPlotPromiseStatus(p.id, status);
  };
  const remove = (p: PlotPromise) => {
    const id = p.id;
    if (id == null) return;
    requestDelete({
      title: 'Hapus janji plot?',
      message: `"${p.title}" akan dihapus dari proyek ini.`,
      run: () => deletePlotPromise(id),
    });
  };

  const analyses = report?.analyses ?? [];

  // Lookup nama/rahasia entri Codex untuk menampilkan target payoff.
  const codexById = useMemo(() => {
    const m = new Map<number, { name: string; hidden?: boolean }>();
    for (const c of codexEntries) if (c.id != null) m.set(c.id, { name: c.name, hidden: c.hidden });
    return m;
  }, [codexEntries]);

  // Payoff/reveal (#2): kelompokkan kait per rahasia yang dibayarnya.
  const payoffs = useMemo(() => analyzePayoffs(analyses), [analyses]);

  const byId = new Map(analyses.map(a => [a.promise.id, a]));
  const tracked = (p: PlotPromise) => p.codexId != null || Boolean(p.keywords?.length);
  const notes = (promises ?? []).filter(p => {
    if (list === 'closed') return p.status !== 'open';
    if (list === 'open') return p.status === 'open';
    const state = byId.get(p.id)?.state;
    return tracked(p) && (state === 'unseen' || state === 'dormant');
  }).sort((a, b) => b.updatedAt - a.updatedAt);
  const hasNotes = Boolean(promises?.length);
  const chapterTitles = chapters?.map(c => c.title) ?? [];
  const chapterIds = chapters?.map(c => c.id!) ?? [];

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto space-y-8 pb-20 w-full">
      {deleteDialog}
      {/* Header */}
      <header className="space-y-3">
        <h1 className="text-3xl md:text-4xl font-serif text-slate-900 dark:text-slate-100 tracking-tight">
          Janji Plot
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm md:text-base max-w-2xl leading-relaxed">
          Simpan hal yang ingin kamu lanjutkan di bab lain. Kembali ke sini saat menyusun kelanjutan cerita.
        </p>
        <details className="text-sm">
          <summary className="w-fit cursor-pointer rounded py-1 font-semibold text-indigo-700 dark:text-indigo-300">Cara menggunakan</summary>
          <div className="mt-2 max-w-2xl space-y-3 rounded-xl border border-slate-200 p-4 leading-relaxed dark:border-slate-700">
            <p><strong>Kapan dipakai?</strong> Saat kamu ingin melanjutkan sesuatu di bab lain. Misalnya, Raka menemukan surat dari ibunya dan belum berani membukanya.</p>
            <p><strong>Apa yang perlu dicatat?</strong> Pilih <b>Catat janji plot</b> dan tulis “Apa isi surat ibu Raka?” Kamu bisa menyimpannya meski belum tahu jawabannya.</p>
            <p><strong>Kapan kembali?</strong> Saat merencanakan bab berikutnya, lihat <b>Yang masih terbuka</b>. Setelah pembaca mengetahui isi surat itu, pilih <b>Tandai selesai</b>.</p>
            <button onClick={onOpenGuide} className="font-semibold text-indigo-700 underline dark:text-indigo-300">Baca panduan lengkap Janji Plot</button>
          </div>
        </details>
      </header>

      {hasNotes && !editing && (
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
          <Plus size={16} /> Catat janji plot
        </button>
      )}

      {/* Form tambah/edit */}
      <AnimatePresence>
        {editing && chapters && (
          <PromiseForm
            // key per-target: remount dengan state segar saat berpindah janji/"baru"
            // (tanpa ini, edit A → edit B menyimpan isi A ke janji B).
            key={editing === 'new' ? 'new' : editing.id}
            projectId={projectId}
            initial={editing === 'new' ? null : editing}
            codexEntries={codexEntries}
            chapters={chapters.filter(c => c.id != null).map(c => ({ id: c.id!, title: c.title }))}
            onSaved={() => { if (editing === 'new') setList('open'); setEditing(null); }}
            onClose={() => setEditing(null)}
          />
        )}
      </AnimatePresence>

      {promises === undefined ? (
        <Loader2 aria-label="Memuat catatan" className="animate-spin" />
      ) : !hasNotes ? (
        !editing && <EmptyState onAdd={() => setEditing('new')} />
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{list === 'open' ? 'Yang masih terbuka' : list === 'closed' ? 'Catatan ditutup' : 'Lama tanpa penyebutan'}</h2>
            <select aria-label="Tampilkan catatan" value={list} onChange={e => setList(e.target.value as typeof list)} className="rounded-lg border border-slate-300 bg-transparent px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-900">
              <option value="open">Terbuka</option>
              <option value="closed">Ditutup</option>
              <option value="quiet">Lama tanpa penyebutan</option>
            </select>
          </div>
          {list === 'quiet' && (
            <label className="block text-sm">Cari catatan yang belum pernah terdeteksi atau tanpa kecocokan selama{' '}
              <select value={dormancyThreshold} onChange={e => setDormancyThreshold(Number(e.target.value))} className="rounded border bg-transparent dark:bg-slate-900">
                {[3, 4, 6, 8].map(n => <option key={n} value={n}>{n} bab atau lebih</option>)}
              </select>
            </label>
          )}
          {presenceIndex === null && <p role="status">Kemunculan di naskah gagal diperiksa. Catatan tetap bisa digunakan.</p>}
          {notes.length === 0 && <p className="text-sm text-slate-500">{list === 'quiet' && !report ? (presenceIndex === null ? 'Hasil pelacakan belum tersedia.' : 'Memeriksa kemunculan…') : 'Belum ada catatan dalam daftar ini.'}</p>}
          {notes.map(p => (
            <PromiseCard key={p.id} promise={p} analysis={byId.get(p.id)}
              chapterTitles={chapterTitles} chapterIds={chapterIds}
              payoffName={p.payoffCodexId != null ? codexById.get(p.payoffCodexId)?.name : undefined}
              onOpenChapter={openChapter} onEdit={() => setEditing(p)} onDelete={() => remove(p)}
              onSetStatus={status => setStatus(p, status)} />
          ))}
        </section>
      )}
      <PayoffSection payoffs={payoffs} codexById={codexById} chapters={chapters} onOpenChapter={openChapter} />
    </div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl bg-slate-50/50 dark:bg-slate-900/50">
      <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center justify-center mb-5">
        <Sparkles size={24} className="text-slate-300 dark:text-slate-600" />
      </div>
      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1.5">Contoh janji plot</h3>
      <p className="text-slate-500 dark:text-slate-400 text-sm max-w-sm mb-5">
        Di Bab 2, Raka berjanji pulang sebelum adiknya pergi. Catat janji itu sekarang. Di Bab 9, Raka pulang ke rumah kosong. Setelah menulis akibat keterlambatannya, tandai catatan selesai.
      </p>
      <button onClick={onAdd} className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors active:scale-95">
        <Plus size={16} /> Catat janji plot
      </button>
    </div>
  );
}

const PAYOFF_META: Record<PayoffState, { label: string; badge: string; icon: React.ReactNode }> = {
  unplanted: {
    label: 'Belum terdeteksi',
    badge: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800/50',
    icon: <AlertTriangle size={13} />,
  },
  thin: {
    label: 'Satu terdeteksi',
    badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800/50',
    icon: <EyeOff size={13} />,
  },
  planted: {
    label: 'Beberapa terdeteksi',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800/50',
    icon: <CheckCircle2 size={13} />,
  },
};

function PayoffSection({
  payoffs, codexById, chapters, onOpenChapter,
}: {
  payoffs: ReturnType<typeof analyzePayoffs>;
  codexById: Map<number, { name: string; hidden?: boolean }>;
  chapters: PlainChapter[] | undefined;
  onOpenChapter: (id: number) => void;
}) {
  const [review, setReview] = useState<{ codexId: number; chapterId?: number }>();
  if (!chapters || payoffs.length === 0) return null;
  const revealIndex = chapters.findIndex(chapter => chapter.id === review?.chapterId);

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Target size={16} className="text-purple-500" />
        <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Pembayaran (Payoff / Reveal)</h2>
      </div>
      <p className="text-[11px] text-slate-400 dark:text-slate-500 -mt-1">
        Ringkasan petunjuk yang terdeteksi di seluruh naskah.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {payoffs.map((po) => {
          const target = codexById.get(po.codexId);
          const meta = PAYOFF_META[po.state];
          const isReviewing = review?.codexId === po.codexId;
          const reviewId = `payoff-review-${po.codexId}`;
          return (
            <article key={po.codexId} aria-labelledby={`payoff-title-${po.codexId}`} className="self-start min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                {target?.hidden && <EyeOff size={13} className="text-purple-500 shrink-0" />}
                <h3 id={`payoff-title-${po.codexId}`} className="font-semibold text-slate-900 dark:text-slate-100 break-words min-w-0">{target?.name ?? 'Entri terhapus'}</h3>
                <span className={cn('ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border', meta.badge)}>
                  {meta.icon}{meta.label}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {po.seenSetups}/{po.setupCount} petunjuk terdeteksi di prosa
              </p>
              {(!isReviewing || revealIndex < 0) && <ul className="space-y-0.5">
                {po.setups.map((s) => (
                  <li key={s.promise.id} className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', s.mentions > 0 ? 'bg-indigo-500' : 'bg-slate-300 dark:bg-slate-600')} />
                    <span className="truncate">{s.promise.title}</span>
                    <span className="text-slate-400 dark:text-slate-500 shrink-0">{s.mentions > 0 ? `${s.mentions}×` : 'tak muncul'}</span>
                  </li>
                ))}
              </ul>}
              {chapters.length > 0 && (
                <button
                  type="button"
                  aria-expanded={isReviewing}
                  aria-controls={isReviewing ? reviewId : undefined}
                  onClick={() => setReview(isReviewing ? undefined : { codexId: po.codexId })}
                  className="min-h-9 text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300"
                >
                  {isReviewing ? 'Akhiri peninjauan' : 'Tinjau urutan petunjuk'}
                </button>
              )}
              {isReviewing && chapters.length > 0 && (
                <div id={reviewId} className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <Field label="Bab pengungkapan">
                    <select
                      className={inputCls}
                      value={revealIndex < 0 ? '' : review.chapterId}
                      onChange={event => setReview({
                        codexId: po.codexId,
                        chapterId: event.target.value ? Number(event.target.value) : undefined,
                      })}
                    >
                      <option value="">Pilih bab</option>
                      {chapters.map((chapter, index) => (
                        <option key={chapter.id} value={chapter.id}>{index + 1}. {chapter.title}</option>
                      ))}
                    </select>
                  </Field>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Pilihan sementara. Kilas balik mengikuti posisi bab saat dibaca.
                    Periksa konteks tiap kemunculan dan urutan paragraf di bab pengungkapan.
                  </p>
                  {revealIndex >= 0 && (
                    <ClueTiming setups={po.setups} chapters={chapters} revealIndex={revealIndex} onOpenChapter={onOpenChapter} />
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ClueTiming({ setups, chapters, revealIndex, onOpenChapter }: {
  setups: ReturnType<typeof analyzePayoffs>[number]['setups'];
  chapters: PlainChapter[];
  revealIndex: number;
  onOpenChapter: (id: number) => void;
}) {
  const beforeCount = setups.filter(({ firstIndex }) => firstIndex != null && firstIndex < revealIndex).length;
  return (
    <>
      <p role="status" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {beforeCount}/{setups.length} petunjuk terdeteksi sebelum bab pengungkapan
      </p>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {setups.map(({ promise, firstIndex }) => {
          const chapter = firstIndex == null ? undefined : chapters[firstIndex];
          let timing = 'Belum terdeteksi';
          if (firstIndex != null) {
            if (firstIndex < revealIndex) timing = 'Sebelum pengungkapan';
            else if (firstIndex === revealIndex) timing = 'Di bab pengungkapan';
            else timing = 'Sesudah pengungkapan';
          }
          return (
            <li key={promise.id} className="space-y-0.5 py-2 text-xs text-slate-600 dark:text-slate-300">
              <p className="font-medium break-words text-slate-900 dark:text-slate-100">{promise.title}</p>
              <p>{timing}</p>
              {chapter && firstIndex != null && (
                <button
                  type="button"
                  onClick={() => onOpenChapter(chapter.id)}
                  className="min-h-8 text-left break-words text-indigo-700 hover:underline dark:text-indigo-300"
                >
                  Pertama di bab {firstIndex + 1} · {chapter.title}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function PromiseCard({
  promise: p, analysis, chapterTitles, chapterIds, payoffName, onOpenChapter, onEdit, onDelete, onSetStatus,
}: {
  promise: PlotPromise;
  analysis?: ReturnType<typeof analyzePromises>['analyses'][number];
  chapterTitles: string[];
  chapterIds: number[];
  payoffName?: string;
  onOpenChapter: (id: number) => void;
  onEdit: () => void;
  onDelete: () => void;
  onSetStatus: (s: PlotPromiseStatus) => void;
}) {
  const { perChapterCounts = [], firstIndex, lastIndex, mentions } = analysis ?? {};
  const tracking = p.codexId != null || Boolean(p.keywords?.length);
  const imp = p.importance && p.importance !== 'medium' ? IMPORTANCE_META[p.importance] : null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3"
    >
      <div className="flex items-center gap-2 flex-wrap">
        {p.status !== 'open' && <span className="text-sm text-slate-500">{p.status === 'paid' ? 'Selesai' : 'Ditinggalkan'}</span>}
        {imp && (
          <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border', imp.cls)}>{imp.label}</span>
        )}
        <div className="ml-auto flex items-center gap-1">
          <button onClick={onEdit} title="Ubah" className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><Pencil size={14} /></button>
          <button onClick={onDelete} title="Hapus" className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"><Trash2 size={14} /></button>
        </div>
      </div>

      <h3 className="font-semibold text-slate-900 dark:text-slate-100 break-words">{p.title}</h3>
      {p.description && <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{p.description}</p>}

      {/* Strip kemunculan per bab */}
      {tracking && perChapterCounts.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar py-1">
          <div className="flex gap-[3px] min-w-max">
            {Array.from({ length: perChapterCounts.length }).map((_, i) => {
              const has = perChapterCounts[i] > 0;
              return (
                <div
                  key={i}
                  title={`${chapterTitles[i] ?? `Bab ${i + 1}`} · ${perChapterCounts[i]} kecocokan`}
                  className={cn(
                    'w-2.5 h-5 rounded-sm',
                    has ? 'bg-indigo-500 dark:bg-indigo-400'
                      : 'bg-slate-100 dark:bg-slate-800'
                  )}
                />
              );
            })}
          </div>
          <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">{mentions} kecocokan</span>
        </div>
      )}

      <div className="flex items-center gap-x-4 gap-y-1 flex-wrap text-[11px] text-slate-400 dark:text-slate-500">
        {p.codexId != null ? <span>Terpaut entri Codex</span> : p.keywords?.length ? <span>Kata kunci: {p.keywords.join(', ')}</span> : null}
        {payoffName && (
          <span className="inline-flex items-center gap-0.5 text-purple-600 dark:text-purple-400">
            <Target size={11} /> Membayar: {payoffName}
          </span>
        )}
        {p.expectedBy && <span>Target: {p.expectedBy}</span>}
        {(() => {
          if (p.plantedChapterId == null) return null;
          const pIdx = chapterIds.indexOf(p.plantedChapterId);
          if (pIdx < 0) return null;
          return (
            <button onClick={() => onOpenChapter(p.plantedChapterId!)} className="inline-flex items-center gap-0.5 text-indigo-600 dark:text-indigo-400 hover:underline">
              Ditanam: {chapterTitles[pIdx]} <ArrowUpRight size={11} />
            </button>
          );
        })()}
        {firstIndex != null && firstIndex !== lastIndex && (
          <button onClick={() => onOpenChapter(chapterIds[firstIndex])} className="inline-flex items-center gap-0.5 text-indigo-600 dark:text-indigo-400 hover:underline">
            Pertama terdeteksi di {chapterTitles[firstIndex]} <ArrowUpRight size={11} />
          </button>
        )}
        {lastIndex != null && (
          <button onClick={() => onOpenChapter(chapterIds[lastIndex])} className="inline-flex items-center gap-0.5 text-indigo-600 dark:text-indigo-400 hover:underline">
            Terakhir terdeteksi di {chapterTitles[lastIndex]} <ArrowUpRight size={11} />
          </button>
        )}
      </div>

      {/* Aksi status */}
      <div className="flex items-center gap-2 pt-1">
        {p.status !== 'open' && <StatusBtn active={false} onClick={() => onSetStatus('open')} label="Buka kembali" />}
        <StatusBtn active={p.status === 'paid'} onClick={() => onSetStatus('paid')} label={p.status === 'paid' ? 'Selesai' : 'Tandai selesai'} tone="emerald" />
        <StatusBtn active={p.status === 'abandoned'} onClick={() => onSetStatus('abandoned')} label={p.status === 'abandoned' ? 'Ditinggalkan' : 'Tinggalkan'} tone="slate" />
      </div>
    </motion.div>
  );
}

function StatusBtn({ active, onClick, label, tone = 'indigo' }: { active: boolean; onClick: () => void; label: string; tone?: 'indigo' | 'emerald' | 'slate' }) {
  const toneCls = active
    ? tone === 'emerald' ? 'bg-emerald-600 text-white border-emerald-600'
      : tone === 'slate' ? 'bg-slate-500 text-white border-slate-500'
        : 'bg-indigo-600 text-white border-indigo-600'
    : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800';
  return (
    <button onClick={onClick} className={cn('inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors active:scale-95', toneCls)}>
      {active && <Check size={11} />}{label}
    </button>
  );
}

// ── Form ────────────────────────────────────────────────────────────────────

function PromiseForm({
  projectId, initial, codexEntries, chapters, onSaved, onClose,
}: {
  projectId: number;
  initial: PlotPromise | null;
  codexEntries: { id?: number; name: string; hidden?: boolean }[];
  chapters: { id: number; title: string }[];
  onSaved: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [linkMode, setLinkMode] = useState<'codex' | 'keywords'>(initial?.codexId != null ? 'codex' : 'keywords');
  const [codexId, setCodexId] = useState<number | ''>(initial?.codexId ?? '');
  const [keywords, setKeywords] = useState((initial?.keywords ?? []).join(', '));
  const [importance, setImportance] = useState<PlotPromiseImportance>(initial?.importance ?? 'medium');
  const [expectedBy, setExpectedBy] = useState(initial?.expectedBy ?? '');
  const [plantedChapterId, setPlantedChapterId] = useState<number | ''>(initial?.plantedChapterId ?? '');
  const [payoffCodexId, setPayoffCodexId] = useState<number | ''>(initial?.payoffCodexId ?? '');
  const [saving, setSaving] = useState(false);

  const glossaryEntries = useLiveQuery(() =>
    db.glossary.where('projectId').equals(projectId).toArray()
  , [projectId]);

  const recommendedCandidates = useMemo(() => {
    if (linkMode !== 'keywords') return [];
    const candidates = extractKeywordCandidates(title, description, glossaryEntries);
    const currentTokens = new Set(keywords.split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
    return candidates.filter(c => !currentTokens.has(c.toLowerCase()));
  }, [linkMode, title, description, glossaryEntries, keywords]);

  const addCandidateToKeywords = (candidate: string) => {
    const trimmed = keywords.trim();
    if (!trimmed) {
      setKeywords(candidate);
    } else {
      const sep = trimmed.endsWith(',') ? ' ' : ', ';
      setKeywords(`${trimmed}${sep}${candidate}`);
    }
  };

  const canSave = title.trim().length > 0;

  const save = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    const kw = keywords.split(',').map(s => s.trim()).filter(Boolean);
    const now = Date.now();
    const base: Partial<PlotPromise> = {
      title: title.trim(),
      description: description.trim() || undefined,
      codexId: linkMode === 'codex' && codexId !== '' ? Number(codexId) : undefined,
      keywords: linkMode === 'keywords' && kw.length ? kw : undefined,
      importance,
      expectedBy: expectedBy.trim() || undefined,
      plantedChapterId: plantedChapterId !== '' ? Number(plantedChapterId) : undefined,
      payoffCodexId: payoffCodexId !== '' ? Number(payoffCodexId) : undefined,
      updatedAt: now,
    };
    try {
      if (initial?.id != null) {
        // Bersihkan field yang mungkin beralih mode (codexId ↔ keywords) / dilepas.
        await updatePlotPromise(initial.id, {
          ...base,
          codexId: base.codexId ?? undefined,
          keywords: base.keywords ?? undefined,
          payoffCodexId: base.payoffCodexId ?? undefined,
        });
      } else {
        await addPlotPromise({
          projectId,
          status: 'open',
          createdAt: now,
          ...base,
        } as PlotPromise);
      }
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800/50 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">{initial ? 'Ubah Janji' : 'Janji Baru'}</h3>
          <button aria-label="Tutup formulir" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={16} /></button>
        </div>

        <Field label="Apa yang ingin kamu ingat untuk nanti?">
          <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder='mis. "Raka berjanji pulang sebelum adiknya pergi"' className={inputCls} />
        </Field>

        <details>
          <summary className="cursor-pointer text-sm font-semibold text-indigo-600 dark:text-indigo-400">Atur pelacakan dan detail</summary>
          <div className="mt-4 space-y-4">
            <Field label="Deskripsi">
              <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Apa janjinya pada pembaca?" className={cn(inputCls, 'resize-none')} />
            </Field>

            {/* Cara pelacakan */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <ModeTab active={linkMode === 'codex'} onClick={() => setLinkMode('codex')} label="Entri Codex" />
                <ModeTab active={linkMode === 'keywords'} onClick={() => setLinkMode('keywords')} label="Kata kunci" />
              </div>
              {linkMode === 'codex' ? (
                <select aria-label="Entri Codex yang dilacak" value={codexId} onChange={e => setCodexId(e.target.value === '' ? '' : Number(e.target.value))} className={inputCls}>
                  <option value="">— Pilih entri Codex —</option>
                  {codexEntries.filter(c => c.id != null).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              ) : (
                <div className="space-y-2">
                  <input aria-label="Kata kunci yang dilacak" value={keywords} onChange={e => setKeywords(e.target.value)} placeholder="ramalan, sang pengkhianat (pisahkan dengan koma)" className={inputCls} />
                  {recommendedCandidates.length > 0 && (
                    <div className="space-y-1.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <Sparkles size={12} className="text-indigo-500 shrink-0" />
                        <span>Saran kata kunci</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {recommendedCandidates.map((cand) => (
                          <button
                            key={cand}
                            type="button"
                            onClick={() => addCandidateToKeywords(cand)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 shadow-xs transition-all active:scale-95"
                            title={`Tambahkan "${cand}" ke kata kunci`}
                          >
                            <Plus size={11} className="text-indigo-500" />
                            {cand}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                {linkMode === 'codex' ? 'Cari nama dan alias entri ini di naskah.' : 'Pilih kata yang ingin kamu cari di naskah. Kamu bisa mengosongkannya.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Kepentingan">
                <select value={importance} onChange={e => setImportance(e.target.value as PlotPromiseImportance)} className={inputCls}>
                  <option value="high">Penting</option>
                  <option value="medium">Sedang</option>
                  <option value="low">Ringan</option>
                </select>
              </Field>
              <Field label="Bab awal">
                <select value={plantedChapterId} onChange={e => setPlantedChapterId(e.target.value === '' ? '' : Number(e.target.value))} className={inputCls}>
                  <option value="">Belum dipilih</option>
                  {chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </Field>
              <Field label="Kapan ingin diselesaikan?">
                <input value={expectedBy} onChange={e => setExpectedBy(e.target.value)} placeholder="mis. sebelum klimaks" className={inputCls} />
              </Field>
            </div>

            {/* Payoff / reveal (#2) — janji ini menyiapkan/mengungkap entri Codex tertentu. */}
            <Field label="Rahasia yang disiapkan (opsional)">
              <select value={payoffCodexId} onChange={e => setPayoffCodexId(e.target.value === '' ? '' : Number(e.target.value))} className={inputCls}>
                <option value="">Tanpa tautan</option>
                {codexEntries.filter(c => c.id != null).map(c => (
                  <option key={c.id} value={c.id}>{c.name}{c.hidden ? ' — rahasia' : ''}</option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Pilih rahasia jika catatan ini merupakan petunjuknya. Di bagian Pembayaran, kamu bisa meninjau kapan pembaca menemukan setiap petunjuk.
              </p>
            </Field>
          </div>
        </details>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">Batal</button>
          <button onClick={save} disabled={!canSave || saving} className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors active:scale-95">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Simpan
          </button>
        </div>
      </div>
    </motion.div>
  );
}

const inputCls = 'w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-400';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">{label}</span>
      {children}
    </label>
  );
}

function ModeTab({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors',
        active ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800/50'
          : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
      )}
    >
      {label}
    </button>
  );
}
