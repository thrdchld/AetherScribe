/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Continuity Dashboard — analisis kontinuitas LINTAS-BAB, murni lokal & TANPA AI.
 *
 * Memanfaatkan Aho-Corasick (nama + alias Codex) untuk membangun "peta kemunculan":
 * di bab mana saja tiap entitas muncul, dan berapa kali. Dari peta itu diturunkan
 * empat pemeriksaan deterministik yang menandai potensi plot-hole / lore usang:
 *   1. presence-gap     — karakter menghilang ≥N bab lalu muncul lagi.
 *   2. unused-entity    — entri Codex tak pernah disebut di teks bab mana pun.
 *   3. relationship-gap — dua karakter berelasi yang tak pernah satu bab bersama.
 *   4. timeline-mismatch— peristiwa timeline menandai karakter terlibat, tapi
 *                         namanya tak ada di teks bab yang ditautkan.
 *
 * Fungsi ini bekerja atas TEKS POLOS (HTML sudah di-strip oleh pemanggil).
 */

import { AhoCorasick } from '@/src/lib/ahoCorasick';
import { extractCodexAcKeywords } from '@/src/lib/codexKeywords';
import { CodexEntry, Relationship, TimelineEvent, WorldCalendar } from '@/src/types';
import { auditChronology } from '@/src/lib/chronologyAudit';
import { formatDate } from '@/src/lib/worldCalendar';

export type ContinuityCheck =
  | 'presence-gap'
  | 'unused-entity'
  | 'relationship-gap'
  | 'timeline-mismatch'
  | 'chronology-retrograde';

export type ContinuitySeverity = 'high' | 'medium' | 'low';

export interface ContinuityFinding {
  /** Kunci stabil untuk React & dedup. */
  id: string;
  check: ContinuityCheck;
  severity: ContinuitySeverity;
  /** Ringkasan bukti dari pemindaian. */
  title: string;
  /** Penjelasan + saran verifikasi. */
  detail: string;
  /** ID entri Codex yang terlibat. */
  entityIds: number[];
  /** ID bab yang relevan untuk "Buka bab" (kosong = tak ada lompatan). */
  chapterIds: number[];
}

export interface EntityPresence {
  entityId: number;
  name: string;
  category: string;
  /** Indeks bab (0-based, urutan manuskrip) tempat entitas muncul. */
  chapterIndices: number[];
  /** Total kemunculan di seluruh manuskrip. */
  mentions: number;
}

export interface ContinuityChapter {
  id: number;
  title: string;
  /** Teks polos (tanpa HTML). */
  content: string;
}

export interface ContinuityReport {
  /** Peta kemunculan per entitas, terurut dari yang paling sering disebut. */
  presence: EntityPresence[];
  findings: ContinuityFinding[];
  chapterCount: number;
  entityCount: number;
}

export interface ContinuityOptions {
  /** Jumlah bab berturut-turut tanpa kemunculan agar dianggap "menghilang". Default 4. */
  gapThreshold?: number;
  /**
   * PresenceIndex yang sudah dihitung (mis. di worker via `buildPresenceIndexAsync`)
   * agar scan berat tak berjalan di main thread. Bila kosong, dibangun sinkron di sini.
   */
  index?: PresenceIndex;
  /** Kalender dunia opsional untuk memeriksa kepatuhan urutan kronologi linimasa. */
  calendar?: WorldCalendar;
}

/** Indeks kemunculan entitas Codex di seluruh bab — dasar bersama analitik lokal. */
export interface PresenceIndex {
  /** Per bab (selaras urutan `chapters`): Map entityId → jumlah kemunculan di bab itu. */
  perChapterCounts: Map<number, number>[];
  /** Per entitas: indeks bab (unik, urut) tempat ia muncul + total kemunculan. */
  byEntity: Map<number, { indices: number[]; mentions: number }>;
}

/**
 * Pindai bab (teks polos) dengan Aho-Corasick atas nama+alias Codex, sekali jalan.
 * Dipakai bersama oleh analisis kontinuitas dan lensa karakter agar tak ada
 * divergensi pencocokan / scan ganda.
 */
export function buildPresenceIndex(chapters: ContinuityChapter[], codexEntries: CodexEntry[]): PresenceIndex {
  const keywords = extractCodexAcKeywords(codexEntries, (e) => e.id!);

  const ac = keywords.length ? new AhoCorasick(keywords) : null;
  const perChapterCounts: Map<number, number>[] = [];
  const byEntity = new Map<number, { indices: number[]; mentions: number }>();

  chapters.forEach((ch, idx) => {
    const counts = new Map<number, number>();
    if (ac && ch.content) {
      for (const m of ac.search(ch.content)) {
        const id = m.data as number;
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    for (const [id, c] of counts) {
      let p = byEntity.get(id);
      if (!p) { p = { indices: [], mentions: 0 }; byEntity.set(id, p); }
      p.indices.push(idx);
      p.mentions += c;
    }
    perChapterCounts.push(counts);
  });

  return { perChapterCounts, byEntity };
}

/** Bangun laporan kontinuitas dari bab (terurut) + data Codex/relasi/timeline. */
export function analyzeContinuity(
  chapters: ContinuityChapter[],
  codexEntries: CodexEntry[],
  relationships: Relationship[],
  timeline: TimelineEvent[],
  options?: ContinuityOptions
): ContinuityReport {
  const gapThreshold = options?.gapThreshold ?? 4;

  const byId = new Map<number, CodexEntry>();
  for (const e of codexEntries) {
    if (e.id != null) byId.set(e.id, e);
  }

  const { perChapterCounts, byEntity: presenceMap } = options?.index ?? buildPresenceIndex(chapters, codexEntries);

  const presence: EntityPresence[] = [];
  for (const [id, info] of presenceMap) {
    const e = byId.get(id)!;
    presence.push({
      entityId: id,
      name: e.name,
      category: e.category,
      chapterIndices: info.indices,
      mentions: info.mentions,
    });
  }
  presence.sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name));

  const findings: ContinuityFinding[] = [];

  // 1. Karakter menghilang (gap terbesar antar-kemunculan).
  for (const p of presence) {
    if (byId.get(p.entityId)!.category !== 'character') continue;
    if (p.chapterIndices.length < 2) continue;
    let maxGap = 0, gapStart = -1, gapEnd = -1;
    for (let i = 1; i < p.chapterIndices.length; i++) {
      const gap = p.chapterIndices[i] - p.chapterIndices[i - 1] - 1;
      if (gap > maxGap) { maxGap = gap; gapStart = p.chapterIndices[i - 1]; gapEnd = p.chapterIndices[i]; }
    }
    if (maxGap >= gapThreshold) {
      findings.push({
        id: `gap-${p.entityId}`,
        check: 'presence-gap',
        severity: maxGap >= gapThreshold * 2 ? 'medium' : 'low',
        title: `Nama ${p.name} tidak terdeteksi di Bab ${gapStart + 2}–${gapEnd}`,
        detail: `Nama atau aliasnya terdeteksi di “${chapters[gapStart].title}” dan kembali terdeteksi di “${chapters[gapEnd].title}”. Jika ${maxGap} bab di antaranya memakai panggilan lain atau mengikuti tokoh lain, kamu bisa menandai jeda ini sebagai disengaja.`,
        entityIds: [p.entityId],
        chapterIds: [chapters[gapStart].id, chapters[gapEnd].id],
      });
    }
  }

  // 2. Entitas tak terpakai (tak pernah muncul di teks).
  for (const e of codexEntries) {
    if (e.id == null || presenceMap.has(e.id)) continue;
    findings.push({
      id: `unused-${e.id}`,
      check: 'unused-entity',
      severity: 'low',
      title: `Belum ada kecocokan untuk “${e.name}” di naskah`,
      detail: `Pemindaian nama dan alias dari Codex mencakup ${chapters.length} bab. Jika kamu sudah menulis tentangnya, bandingkan ejaan atau panggilan di naskah dengan entri Codex. Entri untuk bab mendatang boleh tetap disimpan.`,
      entityIds: [e.id],
      chapterIds: [],
    });
  }

  // 3. Relasi tanpa pertemuan (keduanya muncul, tapi tak pernah satu bab).
  for (const rel of relationships) {
    const a = presenceMap.get(rel.sourceId);
    const b = presenceMap.get(rel.targetId);
    if (!a || !b) continue; // salah satu tak pernah muncul → sudah ditangani cek #2
    const setA = new Set(a.indices);
    if (b.indices.some(i => setA.has(i))) continue;
    const ea = byId.get(rel.sourceId), eb = byId.get(rel.targetId);
    if (!ea || !eb) continue;
    findings.push({
      id: `rel-${rel.id ?? `${rel.sourceId}-${rel.targetId}`}`,
      check: 'relationship-gap',
      severity: 'medium',
      title: `Nama ${ea.name} dan ${eb.name} terdeteksi di bab yang berbeda`,
      detail: `Relasi mereka tercatat sebagai “${rel.type}”. Penyebutan pertama ${ea.name} terdeteksi di “${chapters[a.indices[0]].title}” dan ${eb.name} di “${chapters[b.indices[0]].title}”. Tidak ada bab dengan kecocokan untuk keduanya. Jika hubungan mereka memang diceritakan terpisah, tandai sebagai disengaja.`,
      entityIds: [rel.sourceId, rel.targetId],
      chapterIds: [chapters[a.indices[0]].id, chapters[b.indices[0]].id],
    });
  }

  // 4. Timeline tak cocok (karakter peristiwa absen di teks bab tertaut).
  for (const ev of timeline) {
    if (ev.chapterId == null || !ev.characterIds?.length) continue;
    const chIdx = chapters.findIndex(c => c.id === ev.chapterId);
    if (chIdx < 0) continue;
    const present = perChapterCounts[chIdx];
    const missing = ev.characterIds.filter(cid => !present.has(cid));
    const names = missing.map(cid => byId.get(cid)?.name).filter(Boolean) as string[];
    if (!names.length) continue;
    findings.push({
      id: `tl-${ev.id ?? ev.order}`,
      check: 'timeline-mismatch',
      severity: 'medium',
      title: `Nama ${names.join(', ')} tidak terdeteksi di “${chapters[chIdx].title}”`,
      detail: `Peristiwa “${ev.title}” di Linimasa mencatat ${names.join(', ')} sebagai peserta dan terhubung ke bab ini. Periksa apakah adegannya memakai panggilan lain atau tautan bab dan daftar pesertanya perlu disesuaikan.`,
      entityIds: missing,
      chapterIds: [ev.chapterId],
    });
  }

  // 5. Cek urutan kronologi tanggal (bila kalender dunia didefinisikan).
  if (options?.calendar) {
    const chapterRefs = chapters.map((ch, idx) => ({ id: ch.id, title: ch.title, order: idx }));
    const anomalies = auditChronology(chapterRefs, timeline, options.calendar);
    for (const a of anomalies) {
      const earlierDate = a.eventB.startDate;
      const referenceDate = a.type === 'retrograde-chapter' ? a.eventA?.endDate ?? a.eventA?.startDate : a.eventA?.startDate;
      const comparison = a.eventA && earlierDate && referenceDate
        ? `Dalam urutan baca, “${a.eventA.title}” tercatat lebih dulu (tanggal acuan ${formatDate(options.calendar, referenceDate)}). “${a.eventB.title}” dimulai pada ${formatDate(options.calendar, earlierDate)}. Periksa apakah adegannya berupa kilas balik atau kedua peristiwa berlangsung bersamaan.`
        : undefined;
      findings.push({
        id: `chrono-${a.id}`,
        check: 'chronology-retrograde',
        severity: a.severity,
        title: comparison ? `“${a.eventB.title}” tercatat kemudian dengan tanggal lebih awal` : a.title,
        detail: comparison ?? `${a.detail} Periksa kedua tanggal pada peristiwa di Linimasa.`,
        entityIds: a.eventB.characterIds ?? [],
        chapterIds: [
          ...(a.chapterA?.id != null ? [a.chapterA.id] : []),
          ...(a.chapterB?.id != null && a.chapterB.id !== a.chapterA?.id ? [a.chapterB.id] : []),
        ],
      });
    }
  }

  const SEV_ORDER: Record<ContinuitySeverity, number> = { high: 0, medium: 1, low: 2 };
  findings.sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || a.check.localeCompare(b.check));

  return { presence, findings, chapterCount: chapters.length, entityCount: byId.size };
}
