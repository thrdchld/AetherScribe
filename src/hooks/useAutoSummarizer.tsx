import { readChapter } from '@/src/services/chapterQueries';
import { hasManualChapterSummary } from '@/src/lib/chapterContracts';
import { AUTO_SUMMARY_DELAY_MS, AUTO_SUMMARY_INPUT_LIMIT, AUTO_SUMMARY_OVERLAP, readAutoSummaryEnabled } from '@/src/lib/autoSummarySettings';
import { useEffect, useRef } from 'react';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { saveGeneratedSummary } from '@/src/services/chapterOperations';
import { callProxy, getLightModelForProvider } from '@/src/services/ai/proxy';
import { KEY_PROVIDERS, readCredential } from '@/src/services/ai/credentialStore';
import { readProviderPolicy } from '@/src/services/ai/providerPolicy';

// Beri penulis waktu untuk kembali ke bab sebelum meminta ringkasan.
export function splitSummaryContent(content: string, limit = AUTO_SUMMARY_INPUT_LIMIT): string[] {
  if (content.length <= limit) return [content];
  const chunks: string[] = [];
  let start = 0;
  while (start < content.length) {
    let end = Math.min(start + limit, content.length);
    if (end < content.length) {
      const paragraphBoundary = content.lastIndexOf('\n', end);
      if (paragraphBoundary > start + Math.floor(limit * 0.6)) end = paragraphBoundary;
    }
    if (end <= start) end = Math.min(start + limit, content.length);
    chunks.push(content.slice(start, end));
    if (end >= content.length) break;
    start = Math.max(start + 1, end - AUTO_SUMMARY_OVERLAP);
  }
  return chunks;
}

const pendingTimers = new Map<number, ReturnType<typeof setTimeout>>();
const inFlight = new Set<number>();

function clearPending(chapterId: number) {
  const t = pendingTimers.get(chapterId);
  if (t) {
    clearTimeout(t);
    pendingTimers.delete(chapterId);
  }
}

function scheduleSummarize(chapterId: number) {
  clearPending(chapterId);
  const t = setTimeout(() => {
    pendingTimers.delete(chapterId);
    summarizeChapterBackground(chapterId);
  }, AUTO_SUMMARY_DELAY_MS);
  pendingTimers.set(chapterId, t);
}

export function useAutoSummarizer() {
  const { activeChapterId } = useNavigation();
  const prevChapterIdRef = useRef<number | null>(activeChapterId);

  useEffect(() => {
    // When active chapter changes, we check the previous one
    if (activeChapterId !== prevChapterIdRef.current) {
      const chapterToSummarize = prevChapterIdRef.current;
      prevChapterIdRef.current = activeChapterId;

      // Kembali ke sebuah bab → batalkan ringkasan tertunda untuknya (masih diedit).
      if (activeChapterId != null) clearPending(activeChapterId);

      if (chapterToSummarize != null && readAutoSummaryEnabled()) {
        scheduleSummarize(chapterToSummarize);
      }
    }
  }, [activeChapterId]);

  useEffect(() => {
    const clearTimers = () => {
      pendingTimers.forEach(timer => clearTimeout(timer));
      pendingTimers.clear();
    };
    const onSettingsChange = () => {
      if (!readAutoSummaryEnabled()) clearTimers();
    };
    window.addEventListener('storage', onSettingsChange);
    return () => {
      window.removeEventListener('storage', onSettingsChange);
      clearTimers();
    };
  }, []);
}

function readSummaryTarget() {
  if (!readAutoSummaryEnabled()) return;
  const provider = localStorage.getItem('ai_provider') || 'google';
  if (provider === 'ollama') {
    return localStorage.getItem('ollama_enabled') === 'true' ? { provider, apiKey: undefined } : undefined;
  }
  if (readProviderPolicy().localOnly) return;
  const keyProvider = KEY_PROVIDERS.find(candidate => candidate === provider);
  if (!keyProvider) return;
  const apiKey = readCredential(keyProvider).trim();
  if (apiKey) return { provider: keyProvider, apiKey };
}

export async function summarizeChapterBackground(chapterId: number) {
  if (inFlight.has(chapterId)) return; // sudah diproses; cegah panggilan kembar
  inFlight.add(chapterId);
  const controller = new AbortController();
  const browser = typeof window === 'undefined' ? undefined : window;
  let initialProvider: string | undefined;
  const onSettingsChange = () => {
    if (readSummaryTarget()?.provider !== initialProvider) controller.abort();
  };
  try {
    initialProvider = readSummaryTarget()?.provider;
    if (!initialProvider) return;
    browser?.addEventListener('storage', onSettingsChange);
    const chapter = await readChapter(chapterId);
    if (!chapter?.content || hasManualChapterSummary(chapter) || chapter.content.trim().length < 50) return;

    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(chapter.content));
    const sourceHash = Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, '0')).join('');
    if (chapter.summarySourceHash === sourceHash && chapter.summaryUpdatedAt !== undefined && chapter.summaryUpdatedAt >= chapter.lastModified) {
      return; // Already up to date
    }

    const target = readSummaryTarget();
    if (controller.signal.aborted || !target || target.provider !== initialProvider) return;
    const { provider, apiKey } = target;

    // Tugas mekanis: pakai model tier-murah provider yang sama; jatuh ke pilihan pengguna.
    const userModel = localStorage.getItem(`ai_model_${provider}`) || undefined;
    const model = getLightModelForProvider(provider) || userModel;

    const chunks = splitSummaryContent(chapter.content);
    const summaryInstruction =
      "Kamu adalah asisten editor novel profesional. Ringkas seluruh informasi cerita yang diberikan secara faktual dan padat. Pertahankan tokoh, tindakan, sebab-akibat, perubahan keadaan, informasi yang diketahui tokoh, serta hal penting yang belum selesai. Jangan menambah kejadian atau menyimpulkan informasi yang tidak ada. Format jawaban langsung tanpa basa-basi.";

    let summary = '';
    if (chunks.length === 1) {
      summary = (await callProxy(provider, {
        systemInstruction: summaryInstruction,
        userPrompt: `Teks Bab:\n\n${chunks[0]}`,
        temperature: 0.3,
        maxTokens: 700,
        model,
        provider,
        actionType: 'summarize',
        signal: controller.signal
      }, apiKey)).trim();
    } else {
      const chunkSummaries: string[] = [];
      for (let index = 0; index < chunks.length; index++) {
        if (controller.signal.aborted) return;
        const currentTarget = readSummaryTarget();
        if (!currentTarget || currentTarget.provider !== initialProvider) {
          controller.abort();
          return;
        }
        const part = (await callProxy(provider, {
          systemInstruction:
            "Kamu merangkum satu bagian dari sebuah bab novel, bukan keseluruhan bab. Catat hanya kejadian dan fakta yang benar-benar muncul pada bagian ini. Pertahankan nama tokoh, tindakan, sebab-akibat, perubahan keadaan, informasi yang diketahui tokoh, dan hal penting yang belum selesai. Jangan mengarang atau menyimpulkan kejadian di luar bagian ini. Tulis ringkasan faktual yang padat.",
          userPrompt: `BAGIAN ${index + 1} DARI ${chunks.length}\n\n${chunks[index]}`,
          temperature: 0.3,
          maxTokens: 450,
          model,
          provider,
          actionType: 'summarize',
          signal: controller.signal
        }, apiKey)).trim();
        if (!part || controller.signal.aborted) return;
        chunkSummaries.push(part);
      }
      if (controller.signal.aborted) return;
      const currentTarget = readSummaryTarget();
      if (!currentTarget || currentTarget.provider !== initialProvider) {
        controller.abort();
        return;
      }
      summary = (await callProxy(provider, {
        systemInstruction:
          "Kamu adalah editor novel yang menyatukan catatan bagian-bagian dari SATU bab menjadi ringkasan akhir 1-2 paragraf. Gabungkan kejadian secara kronologis, hilangkan pengulangan akibat bagian yang saling tumpang tindih, dan pertahankan perubahan status quo serta informasi penting. Jangan menambah fakta, mengubah urutan sebab-akibat, atau menganggap dugaan sebagai kejadian. Jawab hanya ringkasan akhir.",
        userPrompt: `CATATAN SELURUH BAGIAN BAB, URUT SESUAI NASKAH:\n\n${chunkSummaries.map((part, index) => `Bagian ${index + 1}:\n${part}`).join('\n\n')}`,
        temperature: 0.3,
        maxTokens: 700,
        model,
        provider,
        actionType: 'summarize',
        signal: controller.signal
      }, apiKey)).trim();
    }
    onSettingsChange();
    if (summary && !controller.signal.aborted) {
      await saveGeneratedSummary(chapter, summary, sourceHash, controller.signal);
    }
  } catch {
    if (!controller.signal.aborted) console.error('[AutoSummarize] Failed; sensitive details omitted.');
  } finally {
    browser?.removeEventListener('storage', onSettingsChange);
    inFlight.delete(chapterId);
  }
}
