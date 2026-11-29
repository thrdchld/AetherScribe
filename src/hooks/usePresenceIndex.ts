import { useState, useEffect } from 'react';
import { CodexEntry } from '@/src/types';
import type { ContinuityChapter, PresenceIndex } from '@/src/lib/continuity';
import { buildPresenceIndexAsync } from '@/src/services/contextEngine';

/**
 * Menghitung PresenceIndex DI WORKER (via buildPresenceIndexAsync) sehingga scan
 * Aho-Corasick lintas-bab tak memblokir main thread. Untuk panel yang auto-recompute
 * (Atlas, Janji Plot) — mengembalikan `undefined` selagi dihitung dan `null` jika gagal.
 *
 * PENTING: `chapters` harus di-memo pemanggil (referensi stabil selama data tak berubah)
 * agar efek tak berulang tiap render. `useLiveQuery` memberi ref baru hanya saat data
 * berubah, jadi mem-memo hasil map/strip-nya sudah cukup.
 */
export function usePresenceIndex(
  chapters: ContinuityChapter[] | null | undefined,
  codexEntries: CodexEntry[]
): PresenceIndex | null | undefined {
  const [result, setResult] = useState<{
    chapters: ContinuityChapter[];
    codexEntries: CodexEntry[];
    index: PresenceIndex | null;
  }>();

  useEffect(() => {
    if (!chapters) return;
    let cancelled = false;
    buildPresenceIndexAsync(chapters, codexEntries)
      .then(index => {
        if (!cancelled) setResult({ chapters, codexEntries, index });
      })
      .catch((err) => {
        console.error('buildPresenceIndex (worker) gagal:', err);
        if (!cancelled) setResult({ chapters, codexEntries, index: null });
      });
    return () => { cancelled = true; };
  }, [chapters, codexEntries]);

  // Indeks per bab hanya bisa dibaca bersama urutan bab yang membangunnya.
  if (result?.chapters === chapters && result?.codexEntries === codexEntries) return result.index;
  return undefined;
}
