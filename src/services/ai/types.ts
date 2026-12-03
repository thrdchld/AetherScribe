import { StoryBibleRule, CodexEntry, SessionMode, type ChatSentContext } from '@/src/types';

type AcceptedChatRequest = Pick<ChatSentContext, 'provider' | 'model' | 'history'>;

export type StreamFinishStatus = 'complete' | 'length' | 'provider-stop';

export interface AIProviderConfig {
  apiKey: string;
  baseUrl?: string;
  model?: string;
}

export interface AIRenderParams {
  systemInstruction: string;
  /**
   * Knowledge base statis (Story Bible + Codex + relationship graph) yang DIPISAH dari
   * systemInstruction, sebagai SEGMEN ber-tier terurut stabil→volatil (mis.
   * [Story Bible, Codex+graph]). Bila ada, proxy menempatkan tiap segmen sebagai blok
   * system di DEPAN instruksi, masing-masing dengan cache_control sendiri (saat cacheable).
   * Untuk cakupan detail yang sama, rewrite/chat/consistency berbagi segmen.
   * Cache prefix-nya dibagi sehingga aksi berikutnya
   * MEMBACA cache alih-alih menulis ulang ~14k token (#P0). Tier per-segmen membuat edit
   * satu entri Codex hanya membatalkan segmen volatil; prefix Bible tetap hit (#P3).
   * Hanya diisi di caching mode. Lihat RENCANA-OPTIMASI-AI.md (#9).
   */
  cachedContext?: string[];
  userPrompt: string;
  actionType?: 'chat' | 'summarize' | 'rewrite' | 'extract' | 'expand' | 'consistency' | 'other';
  provider?: string;
  model?: string;
  history?: { role: 'user' | 'model', parts: { text: string }[] }[];
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
  stream?: boolean;
  preservePartialOnError?: boolean;
  /**
   * Saat true, knowledge base (Story Bible + Codex) di system prompt ditandai
   * sebagai blok cache (cache_control ephemeral) agar provider menyimpannya di
   * prompt cache. Hanya diset pada "caching mode" untuk provider yang mendukung.
   */
  cacheable?: boolean;
  onFinish?: (status: StreamFinishStatus) => void;
  onChunk?: (chunk: string) => void;
  onRetry?: (attempt: number, error: unknown, provider: string) => void;
  onRequestAccepted?: (request: AcceptedChatRequest) => void;
}

export type SnippetMode = 'rewrite' | 'feedback';

export interface GenerateParams {
  mode?: SnippetMode;
  prompt: string;
  selection: string;
  bibleRules: StoryBibleRule[];
  codexEntries: CodexEntry[];
  relationships?: import('@/src/types').Relationship[];
  action: string;
  chapterId?: number;
  provider?: string;
  contextText?: string;
  ragContextText?: string;
  stream?: boolean;
  onFinish?: (status: StreamFinishStatus) => void;
  onChunk?: (chunk: string) => void;
  onRetry?: (attempt: number, error: unknown, provider: string) => void;
}

export interface ConsistencyParams {
  /** Teks bab (plain text, sudah di-strip HTML) yang akan diperiksa. */
  chapterText: string;
  chapterTitle?: string;
  chapterId?: number;
  includeDetailHistory?: boolean;
  bibleRules: StoryBibleRule[];
  codexEntries: CodexEntry[];
  relationships?: import('@/src/types').Relationship[];
  /**
   * Ringkasan kronologi timeline (sudah diformat) untuk membantu AI menangkap
   * pelanggaran urutan waktu. Dibangun di pemanggil (punya akses bab & codex).
   */
  timelineSummary?: string;
  provider?: string;
  /**
   * Override kunci abort & label actionType. Default 'consistency'. Pengecekan
   * inline memakai 'consistency-inline' agar tak saling membatalkan dengan panel.
   */
  actionType?: string;
  onRetry?: (attempt: number, error: unknown, provider: string) => void;
}

export interface ChatParams {
  abortKey?: string;
  maxTokens?: number;
  message: string;
  sourceQuote?: string;
  timelineContext?: string;
  onContextSent?: (context: ChatSentContext) => void;
  history: { role: 'user' | 'model', parts: { text: string }[] }[];
  bibleRules: StoryBibleRule[];
  codexEntries: CodexEntry[];
  relationships?: import('@/src/types').Relationship[];
  contextText: string;
  /** Cuplikan Diskusi AI yang sudah dipilih dan dibatasi sebelum pesan disimpan. */
  preparedChapterContext?: boolean;
  chapterReferenceTexts?: string[];
  chapterId?: number; // Added/verified for chapter-specific AI context
  provider?: string;
  sessionMode?: SessionMode;
  onFinish?: (status: StreamFinishStatus) => void;
  stream?: boolean;
  preservePartialOnError?: boolean;
  onChunk?: (chunk: string) => void;
  onRetry?: (attempt: number, error: unknown, provider: string) => void;
  /**
   * Instruksi tambahan yang ditempelkan di AKHIR systemInstruction (mis. protokol
   * blok `codex-draft` di Lokakarya). Sengaja terpisah dari knowledge base agar
   * cache KB (cachedContext) tetap byte-identik lintas-aksi.
   */
  extraSystem?: string;
}
