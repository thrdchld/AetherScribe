import { readChapter } from '@/src/services/chapterQueries';
import { hasManualChapterSummary } from '@/src/lib/chapterContracts';
import { AUTO_SUMMARY_DELAY_MS, AUTO_SUMMARY_INPUT_LIMIT, readAutoSummaryEnabled } from '@/src/lib/autoSummarySettings';
import { useEffect, useRef } from 'react';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { saveGeneratedSummary } from '@/src/services/chapterOperations';
import { callProxy, getLightModelForProvider } from '@/src/services/ai/proxy';
import { KEY_PROVIDERS, readCredential } from '@/src/services/ai/credentialStore';
import { readProviderPolicy } from '@/src/services/ai/providerPolicy';

// Beri penulis waktu untuk kembali ke bab sebelum meminta ringkasan.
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

    const systemInstruction = 
      "Kamu adalah asisten editor novel profesional. Tugasmu adalah merangkum cerita bab yang diberikan ke dalam 1-2 paragraf singkat namun padat informasi. Fokus pada plot utama, karakter yang muncul, dan perubahan status quo. Format jawaban langsung ringkasan tanpa basa-basi.";

    const excerpt = chapter.content.slice(0, AUTO_SUMMARY_INPUT_LIMIT);
    const userPrompt = `${excerpt.length < chapter.content.length ? 'Bagian awal bab:' : 'Teks Bab:'}\n\n${excerpt}`;

    const params = {
      systemInstruction,
      userPrompt,
      temperature: 0.3,
      maxTokens: 700, // ringkasan 1-2 paragraf; plafon mencegah output liar
      model,
      provider,
      actionType: 'summarize' as const
    };

    const summary = (await callProxy(provider, { ...params, signal: controller.signal }, apiKey)).trim();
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
