/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Continuity Dashboard — analisis kontinuitas lintas-bab, murni lokal & TANPA AI.
 * Logika di src/lib/continuity.ts; panel ini hanya menyajikan & menautkan hasil.
 */

import React, { useState, useCallback, useMemo } from 'react';
import { db } from '@/src/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { Network, ScanSearch, Loader2, CheckCircle2, ArrowUpRight, Sparkles, UserMinus, EyeOff, Users, CalendarClock, History } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { useProjectData } from '@/src/hooks/useProjectData';
import { usePlainChapters } from '@/src/hooks/usePlainChapters';
import {
  analyzeContinuity, ContinuityReport, ContinuityFinding, ContinuityCheck, PresenceIndex
} from '@/src/lib/continuity';
import { CharacterArcSidePanel } from './CharacterArcPanel';
import { buildPresenceIndexAsync } from '@/src/services/contextEngine';
import { cn } from '@/src/lib/utils';
import { useContinuityTriage } from '@/src/hooks/useContinuityTriage';
import { TriageStatus } from '@/src/types';

interface ContinuityDashboardProps {
  projectId: number;
  onOpenGuide: () => void;
}

const CHECK_META: Record<ContinuityCheck, { label: string; icon: React.ReactNode }> = {
  'presence-gap': { label: 'Jeda penyebutan', icon: <UserMinus size={13} /> },
  'unused-entity': { label: 'Nama dari Codex', icon: <EyeOff size={13} /> },
  'relationship-gap': { label: 'Penyebutan tokoh berelasi', icon: <Users size={13} /> },
  'timeline-mismatch': { label: 'Peserta peristiwa', icon: <CalendarClock size={13} /> },
  'chronology-retrograde': { label: 'Tanggal peristiwa', icon: <History size={13} /> },
};

export function ContinuityDashboard({ projectId, onOpenGuide }: ContinuityDashboardProps) {
  const { setActiveChapterId, setViewMode } = useNavigation();
  const { codexEntries, relationships } = useProjectData(projectId);

  const chapters = usePlainChapters(projectId);
  const project = useLiveQuery(() => db.projects.get(projectId), [projectId]);
  const timeline = useLiveQuery(() =>
    db.timeline.where('projectId').equals(projectId).toArray()
  , [projectId]);

  const [gapThreshold, setGapThreshold] = useState(4);
  const [scanning, setScanning] = useState(false);
  const [report, setReport] = useState<ContinuityReport | null>(null);
  const [presenceIndex, setPresenceIndex] = useState<PresenceIndex | null>(null);
  const [selectedCharacterId, setSelectedCharacterId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'hidden'>('active');

  const { triageMap, setTriage, clearTriage } = useContinuityTriage(projectId);

  const chapterLabels = useMemo(() => new Map(chapters?.map((ch, i) => [ch.id, `Bab ${i + 1} · ${ch.title}`])), [chapters]);

  const openChapter = async (id: number) => {
    if (await setActiveChapterId(id)) await setViewMode('write');
  };

  const scan = useCallback(async () => {
    if (!chapters) return;
    setScanning(true);
    setReport(null);
    await new Promise(r => setTimeout(r, 0)); // yield agar overlay loading render
    const plain = chapters;
    const index = await buildPresenceIndexAsync(plain, codexEntries);
    setPresenceIndex(index);
    const result = analyzeContinuity(plain, codexEntries, relationships, timeline || [], {
      gapThreshold,
      index,
      calendar: project?.calendar,
    });
    setReport(result);
    setScanning(false);
  }, [chapters, codexEntries, relationships, timeline, gapThreshold, project?.calendar]);

  const totalChapters = chapters?.length ?? 0;
  const characters = report?.presence.filter(p => p.category === 'character').slice(0, 14) ?? [];

  const activeFindings: ContinuityFinding[] = [];
  const hiddenFindings: ContinuityFinding[] = [];
  
  if (report) {
    for (const f of report.findings) {
      if (triageMap.has(f.id)) {
        hiddenFindings.push(f);
      } else {
        activeFindings.push(f);
      }
    }
  }

  const displayedFindings = activeTab === 'active' ? activeFindings : hiddenFindings;

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto space-y-8 pb-20 w-full">
      {/* Header */}
      <header className="space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-semibold tracking-wide uppercase border border-indigo-100 dark:border-indigo-800/50">
          <Network size={14} />
          <span>Kontinuitas Lintas-Bab</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-serif text-slate-900 dark:text-slate-100 tracking-tight">
          Peta Kontinuitas
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm md:text-base max-w-2xl leading-relaxed">
          Saat merevisi, bandingkan penyebutan tokoh di naskah dengan catatan Codex dan peristiwa di Linimasa.
        </p>
        <details className="text-sm">
          <summary className="w-fit cursor-pointer rounded py-1 font-semibold text-indigo-700 dark:text-indigo-300">Cara menggunakan</summary>
          <div className="mt-2 max-w-2xl space-y-3 rounded-xl border border-slate-200 p-4 leading-relaxed dark:border-slate-700">
            <p><strong>Kapan dipakai?</strong> Setelah menulis beberapa bab atau memindahkan adegan, pilih <b>Pindai Kontinuitas</b>.</p>
            <p><strong>Apa arti temuannya?</strong> Misalnya, nama Kael terdeteksi di Bab 1 dan 6. Kalau ia dipanggil “Ayah” di Bab 2–5, pemindaian bisa melewatkan penyebutan itu.</p>
            <p><strong>Apa yang perlu dilakukan?</strong> Buka bab pada kartu untuk membaca adegannya. Pilih <b>Sengaja</b> jika pola itu sesuai ceritamu. Setelah memperbaiki naskah atau catatan, pindai kembali.</p>
            <button onClick={onOpenGuide} className="font-semibold text-indigo-700 underline dark:text-indigo-300">Baca panduan lengkap Kontinuitas</button>
          </div>
        </details>
      </header>

      {/* Kontrol */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-end gap-4">
        <div className="space-y-1.5">
          <label htmlFor="continuity-gap" className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Jeda penyebutan</label>
          <select
            id="continuity-gap"
            value={gapThreshold}
            onChange={(e) => setGapThreshold(Number(e.target.value))}
            disabled={scanning}
            className="w-full sm:w-44 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-400 disabled:opacity-50"
          >
            {[3, 4, 6, 8].map(n => <option key={n} value={n}>{n} bab atau lebih</option>)}
          </select>
        </div>
        <button
          onClick={scan}
          disabled={scanning || totalChapters === 0}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 dark:bg-indigo-500 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 dark:hover:bg-indigo-600 disabled:opacity-50 transition-all active:scale-[0.98] shadow-sm hover:shadow-md"
        >
          {scanning ? <Loader2 size={16} className="animate-spin" /> : <ScanSearch size={16} />}
          {scanning ? 'Memindai…' : 'Pindai Kontinuitas'}
        </button>
        <p className="text-xs text-slate-400 dark:text-slate-500 sm:ml-auto self-center">
          {totalChapters} bab di manuskrip
        </p>
      </div>

      {/* Hasil */}
      {report !== null && (
        <div className="space-y-8">
          {/* Ringkasan */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Temuan" value={report.findings.length} accent="text-indigo-600 dark:text-indigo-400" />
            <StatCard label="Bab" value={report.chapterCount} />
            <StatCard label="Entitas" value={report.entityCount} />
            <StatCard label="Terpetakan" value={report.presence.length} />
          </div>

          {/* Peta kemunculan karakter */}
          {characters.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">Peta kemunculan karakter</h2>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm overflow-x-auto custom-scrollbar">
                <div className="space-y-1.5 min-w-max">
                  {characters.map(p => {
                    const present = new Set(p.chapterIndices);
                    return (
                      <div key={p.entityId} className="flex items-center gap-3 group">
                        <button
                          onClick={() => setSelectedCharacterId(p.entityId)}
                          className="w-28 shrink-0 truncate text-xs font-medium text-slate-600 dark:text-slate-300 text-right hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline cursor-pointer transition-colors"
                          title={`Lihat Alur Karakter ${p.name}`}
                        >
                          {p.name}
                        </button>
                        <div className="flex gap-[3px]">
                          {Array.from({ length: report.chapterCount }).map((_, i) => (
                            <div
                              key={i}
                              title={`${chapters?.[i]?.title ?? `Bab ${i + 1}`}${present.has(i) ? ' — muncul' : ''}`}
                              className={cn(
                                'w-2.5 h-5 rounded-sm transition-colors',
                                present.has(i) ? 'bg-indigo-500 dark:bg-indigo-400' : 'bg-slate-100 dark:bg-slate-800'
                              )}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">{p.mentions}×</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">Tiap kolom = satu bab (urut). Kotak terisi = karakter muncul di bab itu.</p>
            </section>
          )}

          {/* Daftar temuan */}
          {report.findings.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-16 px-6 border-2 border-dashed border-emerald-200 dark:border-emerald-800/50 rounded-3xl bg-emerald-50/40 dark:bg-emerald-900/10">
              <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mb-5">
                <CheckCircle2 size={26} className="text-emerald-500" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1.5">Tidak ada temuan pada pemindaian ini</h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm max-w-sm">
                Kamu bisa memindai lagi setelah memperbarui naskah, entri Codex, atau peristiwa di Linimasa.
              </p>
            </div>
          ) : (
            <section className="space-y-4">
              <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-2">
                <button
                  onClick={() => setActiveTab('active')}
                  className={cn(
                    'text-sm font-bold pb-2 border-b-2 transition-colors',
                    activeTab === 'active' 
                      ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' 
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
                  )}
                >
                  Temuan Aktif ({activeFindings.length})
                </button>
                <button
                  onClick={() => setActiveTab('hidden')}
                  className={cn(
                    'text-sm font-bold pb-2 border-b-2 transition-colors',
                    activeTab === 'hidden' 
                      ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' 
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
                  )}
                >
                  Disembunyikan ({hiddenFindings.length})
                </button>
              </div>
              
              {displayedFindings.length === 0 ? (
                <div className="py-8 text-center text-slate-500 dark:text-slate-400 text-sm">
                  Tidak ada temuan di kategori ini.
                </div>
              ) : (
                <AnimatePresence mode="popLayout">
                  {displayedFindings.map((f, idx) => (
                    <FindingCard 
                      key={f.id} 
                      finding={f} 
                      index={idx} 
                      triageStatus={triageMap.get(f.id)?.status}
                      onTriage={(status) => setTriage(f.id, status)}
                      onClearTriage={() => clearTriage(f.id)}
                      onOpen={openChapter}
                      chapterLabels={chapterLabels}
                    />
                  ))}
                </AnimatePresence>
              )}
              
              <p className="text-[11px] text-slate-400 dark:text-slate-500 italic pt-2">
                Baca adegan atau periksa catatan yang disebut di kartu sebelum mengubah naskah.
              </p>
            </section>
          )}
        </div>
      )}


      {/* Backdrop & Side Panel Lensa Karakter */}
      <AnimatePresence>
        {selectedCharacterId !== null && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedCharacterId(null)}
              className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-50"
            />
            <CharacterArcSidePanel
              projectId={projectId}
              characterId={selectedCharacterId}
              presenceIndex={presenceIndex}
              onClose={() => setSelectedCharacterId(null)}
            />
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
      <p className={cn('text-2xl font-bold tabular-nums', accent ?? 'text-slate-900 dark:text-slate-100')}>{value}</p>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mt-0.5">{label}</p>
    </div>
  );
}

function FindingCard({ finding, index, triageStatus, onTriage, onClearTriage, chapterLabels, onOpen }: {
  finding: ContinuityFinding;
  index: number;
  triageStatus?: TriageStatus;
  onTriage?: (status: TriageStatus) => void;
  onClearTriage?: () => void;
  chapterLabels: Map<number, string>;
  onOpen: (id: number) => void
}) {
  const check = CHECK_META[finding.check];
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ delay: Math.min(index * 0.03, 0.3) }}
      className={cn(
        "bg-white dark:bg-slate-900 border rounded-2xl p-5 shadow-sm space-y-3",
        triageStatus === 'dismissed' ? "border-slate-200 dark:border-slate-800 opacity-60 grayscale-[0.5]" :
        triageStatus === 'acknowledged' ? "border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/20 dark:bg-emerald-900/10" :
        "border-slate-200 dark:border-slate-800"
      )}
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
          {check.icon}{check.label}
        </span>

        {triageStatus === 'acknowledged' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
            <CheckCircle2 size={12} /> Disengaja
          </span>
        )}

        {triageStatus === 'dismissed' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
            <EyeOff size={12} /> Diabaikan
          </span>
        )}

      </div>
      <h3 className="font-semibold text-slate-900 dark:text-slate-100 break-words">{finding.title}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{finding.detail}</p>
      <div className="flex flex-wrap items-center gap-2">
        {finding.chapterIds.filter(id => chapterLabels.has(id)).map(id => (
          <button key={id} onClick={() => onOpen(id)} className="max-w-full break-words rounded-lg px-2 py-1 text-left text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">
            Buka {chapterLabels.get(id)} <ArrowUpRight className="inline" size={13} />
          </button>
        ))}
        {triageStatus ? (
          <button
            onClick={onClearTriage}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors active:scale-95"
          >
            Batal
          </button>
        ) : (
          <div className="flex gap-1">
            <button
              onClick={() => onTriage?.('acknowledged')}
              title="Tandai bahwa ini memang disengaja (misal: plot twist)"
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors active:scale-95"
            >
              <CheckCircle2 size={12} /> Sengaja
            </button>
            <button
              onClick={() => onTriage?.('dismissed')}
              title="Abaikan dan sembunyikan temuan ini"
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors active:scale-95"
            >
              <EyeOff size={12} /> Abaikan
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
