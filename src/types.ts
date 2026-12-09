/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface AIAction {
  id?: number;
  projectId: number;
  label: string;
  prompt: string;
  icon?: string;
}

export interface Snapshot {
  id?: number;
  chapterId: number;
  content: string;
  label: string;
  timestamp: number;
  /** true bila dibuat otomatis sebelum aksi destruktif (rewrite AI, replace-all, restore). */
  auto?: boolean;
  /** Cadangan historis tanpa induk. chapterId hanya menyimpan ID asal. */
  orphaned?: true;
}

export type TimelineEventType = 'plot' | 'character' | 'world' | 'subplot' | 'reveal' | 'other';
export type CharacterKnowledgeStatus = 'knows' | 'suspects' | 'unaware';
export interface NarrativeStateChange { subject: string; before?: string; after: string; }
export interface CharacterKnowledgeChange { characterId: number; subject: string; status: CharacterKnowledgeStatus; detail: string; }

/**
 * Satu peristiwa pada timeline cerita (tabel `timeline`). Dipakai untuk menyusun
 * kronologi anti-plot-hole. `eventDate` adalah label waktu in-world bebas
 * (mis. "Hari 3", "Tahun 1024"); `chapterId` opsional menautkan ke bab.
 */
export interface TimelineEvent {
  id?: number;
  projectId: number;
  chapterId?: number;
  title: string;
  description: string;
  /** Label waktu in-world bebas, mis. "Hari 3, Pagi" atau "Musim Dingin Tahun 1024". */
  eventDate?: string;
  type: TimelineEventType;
  /** ID entri Codex (karakter/entitas) yang terlibat di peristiwa ini. */
  characterIds?: number[];
  stateChanges?: NarrativeStateChange[];
  knowledgeChanges?: CharacterKnowledgeChange[];
  sourceExcerpt?: string;
  /**
   * Tanggal terstruktur di kalender dunia (#4). Opsional & inert: event tanpa
   * `startDate` tetap muncul di daftar Timeline tapi tak diletakkan di grid kalender.
   * `endDate` (opsional) menandai rentang (mis. "Perang Merah, hari 1–10"). Keduanya
   * mengacu ke `Project.calendar`; `era` adalah indeks ke `calendar.eras`.
   */
  startDate?: WorldDate;
  endDate?: WorldDate;
  /** Urutan manual pada timeline. */
  order: number;
}

/**
 * Kalender Dunia (#4) — penanggalan in-world yang dirancang penulis, disimpan sebagai
 * field JSON inert `Project.calendar` (tak diindeks, ikut backup via tabel `projects`).
 * Grid/pita musim/pengelompokan diturunkan murni dari sini via `src/lib/worldCalendar.ts`.
 */
export interface WorldCalendarHoliday {
  id: string;
  name: string;
  month: number; // 1-based
  day: number;   // 1-based
  description?: string;
  color?: string;
}

export interface WorldCalendar {
  /**
   * Era BERURUTAN: indeks array = urutan kronologis (kecil = lebih tua). Tiap era
   * mulai ulang dari Tahun 1, jadi kronologi lintas-era ditentukan urutan array ini,
   * bukan angka tahun.
   */
  eras: { name: string; abbr?: string }[];
  /** Nama hari dalam seminggu → menentukan jumlah kolom grid. */
  weekdays: string[];
  /** Bulan berurutan: nama + jumlah hari (boleh beda-beda). */
  months: { name: string; days: number }[];
  /** Musim: rentang bulan (1-based, inklusif) + warna untuk pita musim. */
  seasons: { name: string; fromMonth: number; toMonth: number; color: string }[];
  /** Hari libur / festival tahunan yang berulang setiap tahun. */
  holidays?: WorldCalendarHoliday[];
}

/**
 * Satu tanggal pada `WorldCalendar`. `era` = indeks ke `calendar.eras`; `month`/`day`
 * bernilai 1-based. Kunci urut kronologis: era → year → month → day.
 */
export interface WorldDate {
  era: number;
  year: number;
  month: number;
  day: number;
}

export interface ProseMetrics {
  wordCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  longSentences: number; // Sentences > 25 words
  passiveVoiceCount: number;
  adverbCount: number;
  readabilityScore: number; // 0-100
}

export interface Relationship {
  id?: number;
  projectId: number;
  sourceId: number; // CodexEntry ID
  targetId: number; // CodexEntry ID
  type: string; // e.g. "Enemy", "Lover", "Sibling"
  description?: string;
}

export type ChapterStatus = 'outline' | 'draft' | 'edit' | 'polish' | 'done';

export type ChapterAct = 'act-1' | 'act-2a' | 'act-2b' | 'act-3' | 'unassigned';

export interface NovelNote {
  id?: number;
  projectId: number;
  title: string;
  body: string;
  tags: string[];
  color: string;
  chapterIds: number[];
  archived: boolean;
  updatedAt: number;
}

export type ViewMode = 'notes' | 'write' | 'outline' | 'codex' | 'bible' | 'settings' | 'actions' | 'relationships' | 'guide' | 'errors' | 'brainstorm' | 'dashboard' | 'consistency' | 'timeline' | 'orphans' | 'continuity' | 'arc' | 'prose' | 'workshop' | 'search' | 'promises' | 'glossary' | 'completeness' | 'heatmap' | 'graph' | 'factions' | 'worldcalendar' | 'atlas';

/**
 * Sasaran sesi Lokakarya Codex (viewMode 'workshop'): diskusi terfokus dengan AI
 * untuk membuat/menyempurnakan satu entri Codex. Bersifat in-memory (tidak dipersist
 * ke localStorage) — refresh halaman akan kembali ke panel sebelumnya.
 */
export interface WorkshopTarget {
  mode: 'create' | 'edit';
  /** Sesi yang dipilih dari riwayat Lokakarya. */
  sessionId?: number;
  /** Buka halaman entitas dari beranda meskipun belum ada percakapan. */
  openEntryPage?: boolean;
  /** Diisi pada mode 'edit' (Fase 2): id entri Codex yang sedang dibahas. */
  entryId?: number;
  /** Jalur pembaruan deskripsi dengan cuplikan naskah untuk entri yang sudah ada. */
  updateFromManuscript?: boolean;
  /** Prefill nama saat membuka dari deteksi chat atau tombol cepat. */
  seedName?: string;
  /** Kutipan balasan yang dipilih penulis di Diskusi AI. */
  sourceQuote?: string;
}

/**
 * Satu temuan dari pengecek konsistensi: sebuah bagian bab yang berpotensi
 * bertentangan dengan Story Bible / Codex / relasi, atau dengan logika internal
 * cerita. Hasil bersifat ephemeral (tidak dipersist) untuk v1.
 */
export interface ConsistencyFinding {
  quoteMatched?: boolean;
  comparisonEvidence?: { source: string; quote: string };
  reviewQuestion?: string;
  /** Tingkat keparahan: high = kontradiksi nyata, low = kemungkinan/gaya. */
  severity: 'high' | 'medium' | 'low';
  /** Kategori temuan, mis. "Karakter", "Lore", "Timeline", "Plot", "Gaya". */
  type: string;
  /** Kutipan verbatim dari bab yang bermasalah. */
  quote: string;
  /** Apa yang dilanggar (entri Codex/aturan Bible/peristiwa sebelumnya). */
  conflictsWith: string;
  /** Penjelasan singkat mengapa ini inkonsisten. */
  explanation: string;
  /** Saran perbaikan. */
  suggestion: string;
}

export type SessionMode = 'prose-review' | 'plot-check' | 'brainstorm';

export interface ChatChapterReference {
  title: string;
  chapterId?: number;
  text?: string;
  status?: 'truncated' | 'empty' | 'limit' | 'unavailable';
  workshopAttachment?: true;
}

export interface ChatRequestSnapshot {
  message?: string;
  chapterContext?: string;
  chapterTitle?: string;
  chapterReferences?: ChatChapterReference[];
  workshopEvidenceStatus?: 'included' | 'empty' | 'unavailable';
  /** Recorded direct edges as shown to the writer for a relationship question. Empty means none recorded. */
  workshopRecordedRelations?: string;
  loreNames?: string[];
  timelineContext?: string;
}

export interface ChatSentContext {
  provider: string;
  model: string;
  bible: string;
  codex: string;
  relationship: string;
  history: { role: 'user' | 'model'; text: string }[];
  manuscript?: string;
  message?: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  id?: string;
  isActionable?: boolean;
  isWelcome?: boolean;
  finishStatus?: 'complete' | 'length' | 'provider-stop' | 'interrupted' | 'stopped';
  isError?: boolean;
  /** Isi konteks dan lampiran pada saat pesan pengguna dikirim. */
  requestSnapshot?: ChatRequestSnapshot;
  sentContext?: ChatSentContext;
  continuationContext?: ChatSentContext;
}

export interface ChatSessionDraft {
  input: string;
  attachedCodexIds: number[];
  attachedChapterIds?: number[];
  workshopReferences?: WorkshopReference[];
  revision: string;
}

export type WorkshopReference =
  | { kind: 'codex' | 'chapter'; id: number; title: string }
  | { kind: 'quote'; id: string; title: string; chapterId: number; revision: number; text: string };

export type WorkshopDraft = Pick<CodexEntry, 'name' | 'category' | 'description' | 'aliases' | 'tags'>;

export interface ChatSession {
  maxOutputTokens?: number;
  id?: number;
  projectId: number;
  chapterId?: number;
  /** Judul bab asal sesi Nova Editor setelah bab dihapus. */
  archivedChapterTitle?: string;
  title: string;
  messages: ChatMessage[];
  draft?: ChatSessionDraft;
  workshopDraft?: WorkshopDraft;
  /** Pilihan per percakapan pembuatan entri, termasuk setelah ditautkan ke Codex. */
  workshopAutoFill?: boolean;
  workshopSourceQuote?: string;
  lastMessageAt: number;
  mode?: SessionMode;
  smartAutoEnabled?: boolean;
  activeChapterId?: number;
  /** Membedakan sesi workspace Studio dari sesi Scribble inline & Lokakarya Codex. undefined = legacy (diperlakukan sebagai 'studio'). */
  kind?: 'studio' | 'scribble' | 'workshop';
  /**
   * `entry:<id>` mengaitkan riwayat dengan entri Codex. Draf dibuka lewat ID sesi.
   * Sesi lama bisa memiliki kunci literal `new:<seed>` atau `quote:<panjang>:<hash>`.
   */
  workshopKey?: string;
}

/**
 * Tingkat tensi/pacing per-bab yang DIDEKLARASIKAN penulis (Heatmap tensi, #16).
 * 1 = paling tenang, 5 = paling tegang. `Chapter.tension` undefined = "Otomatis"
 * (alat menurunkan saran dari sinyal prosa, tak disimpan).
 */
export type TensionLevel = 1 | 2 | 3 | 4 | 5;

export interface Chapter {
  planPoints?: string[];
  id?: number;
  projectId: number;
  title: string;
  summary?: string;
  /** Waktu simpan manual atau revisi konten sumber untuk ringkasan AI bertanda hash. */
  summaryUpdatedAt?: number;
  /** SHA-256 konten sumber ringkasan; field inert, ikut backup/impor. */
  summarySourceHash?: string;
  content: string;
  order: number;
  lastModified: number;
  status?: ChapterStatus;
  pov?: string;
  wordGoal?: number;
  /**
   * Tensi manual per-bab (#16), field INERT: bukan FK, tak diindeks, tak masuk KB
   * AI/ekspor. undefined = Otomatis (dipakai saran turunan `estimateTension`).
   * Menumpang objek chapter → backup/impor/deleteProject tak berubah.
   */
  tension?: TensionLevel;
  /**
   * Dimensi babak naratif per-bab (#12), field INERT: bukan FK, tak diindeks, tak masuk KB
   * AI/ekspor. Digunakan di Kanban Papan Rencana.
   * Menumpang objek chapter → backup/impor/deleteProject tak berubah.
   */
  act?: ChapterAct;
}

export interface Project {
  id?: number;
  name: string;
  description: string;
  wordGoal?: number;
  dailyGoal?: number;
  createdAt: number;
  lastOpened: number;
  // Pelacakan target harian (field NON-INDEKS; ikut backup via tabel `projects`,
  // tanpa migrasi skema). Diisi/dibaca oleh useDailyProgress + src/lib/dailyProgress.ts.
  dailyLog?: Record<string, number>; // 'YYYY-MM-DD' (lokal) → kata ditulis hari itu
  lastWordCount?: number;            // total kata terakhir teramati (untuk hitung delta)
  lastWordCountDate?: string;        // tanggal observasi terakhir 'YYYY-MM-DD' (lokal)
  // Kalender Dunia (#4): penanggalan in-world kustom. Field JSON inert (tak diindeks),
  // ikut backup via tabel `projects`. Kosong/undefined → panel mengajak buat kalender.
  calendar?: WorldCalendar;
  /** Profil kecepatan perjalanan global (Atlas Dunia). Field JSON inert. */
  travelSpeeds?: TravelSpeedProfile[];
}

export interface TravelSpeedProfile {
  id: string;
  name: string;
  speedPerDay: number;
  unit: string;
}

// Kategori bawaan Codex. Kategori KUSTOM (buatan pengguna, tabel `codexCategories`)
// memakai slug bebas, sehingga nilai tersimpan di `CodexEntry.category` bertipe string.
// Union bawaan dipertahankan agar autocomplete tetap mengenali nilai standar.
export type BuiltinCodexCategory = 'character' | 'location' | 'item' | 'magic' | 'event' | 'other';
export type CodexCategory = BuiltinCodexCategory | (string & {});

// Bengkel Nama (#3) — palet fonotaktik per-faksi. Logika di `src/lib/nameForge.ts`.
export interface Morpheme {
  /** Potongan bunyi (huruf kecil), mis. "kel", "haven". */
  root: string;
  /** Makna akar, mis. "batu", "pelabuhan". */
  meaning: string;
}
export interface NamePalette {
  /** Pola suku kata: C=konsonan, V=nukleus. C sebelum V = onset, sesudah V = coda. */
  patterns: string[];
  onsets: string[];
  nuclei: string[];
  codas: string[];
  minSyllables?: number;
  maxSyllables?: number;
  morphemes?: Morpheme[];
}

// Kelengkapan worldbuilding (#11): status kematangan sebuah entri lore, dideklarasikan
// penulis. 'stub' = rangka/placeholder, 'partial' = ada isi tapi belum lengkap,
// 'solid' = matang. Logika turunan di `src/lib/worldCompleteness.ts`.
export type WorldStatus = 'stub' | 'partial' | 'solid';

export interface CodexEntry {
  id?: number;
  projectId: number;
  name: string;
  aliases: string[]; // for context matching
  category: CodexCategory;
  description: string;
  tags: string[];
  // Lapis "Kebenaran Tersembunyi" (kanon vs rahasia penulis):
  // - `hidden`: entri sepenuhnya rahasia (mystery-box). Disaring dari SEMUA permukaan
  //   pembaca (highlight editor, saran mention, ekspor Codex), tetapi TETAP diumpankan
  //   ke knowledge base AI agar Cek Konsistensi/Kontinuitas bisa menangkap kebocoran.
  // - `secret`: "kebenaran penulis" pada entri yang tetap publik (pola bible
  //   "Dunia percaya… / Yang sebenarnya…"). Masuk KB AI, tak pernah ke output pembaca.
  hidden?: boolean;
  secret?: string;
  /** Tanggal lahir in-world pada kalender dunia (khusus karakter) — pelacak usia dinamis. */
  birthDate?: WorldDate;
  /**
   * Bengkel Nama (#3): palet fonotaktik + leksikon morfem untuk entri faksi/ras.
   * JSON inert (BUKAN FK, tak diindeks, tak masuk KB AI/ekspor) — dipakai generator
   * & glos nama di `src/lib/nameForge.ts`. Ikut backup/impor otomatis sebagai bagian
   * objek codex.
   */
  namePalette?: NamePalette;
  /**
   * Pelacak kelengkapan worldbuilding (#11) — lapis manajemen-proyek untuk lore.
   * Keduanya inert (BUKAN FK, tak diindeks, TAK masuk KB AI/ekspor pembaca) — murni
   * metadata alur kerja penulis. Ikut backup/impor otomatis sebagai bagian objek codex.
   * - `worldStatus`: kematangan yang DIDEKLARASIKAN penulis (manual). undefined = belum
   *   ditetapkan → panel/form menampilkan SARAN otomatis (heuristik `suggestStatus`)
   *   tanpa menyimpannya (filosofi "penulis mendeklarasikan, alat membukukan").
   * - `todo`: catatan/gap bebas multi-baris (tiap baris = satu item TODO).
   * Logika di `src/lib/worldCompleteness.ts`.
   */
  worldStatus?: WorldStatus;
  todo?: string;
  /**
   * Template field per kategori (#17): nilai field terstruktur khas kategori (mis.
   * Bestiari: Habitat/Kelemahan). Array TER-DENORMALISASI & inert (BUKAN FK, tak
   * diindeks) — `label` di-snapshot dari `CategoryFieldDef` saat simpan agar SEMUA
   * jalur baca (KB AI, ekspor, detail) self-contained tanpa perlu resolusi kategori.
   * Skema field-nya sendiri hidup di `CustomCategory.fields`. Ikut backup/impor
   * otomatis sebagai bagian objek codex. Logika di `src/lib/codexFields.ts`.
   */
  customFields?: CustomFieldValue[];
  details?: CodexDetail[];
  /**
   * Panel Faksi & Kelompok (#15): menandai entri ini sebagai FAKSI/kelompok. Nilai =
   * tag keanggotaan; anggota faksi = entri Codex yang `tags`-nya memuat string ini.
   * Non-kosong ⇒ entri ini faksi. Inert (BUKAN FK, tak diindeks, TAK masuk KB AI/ekspor
   * di v1 — metadata alur kerja). Decoupled dari `name` agar rename entri tak memutus
   * keanggotaan. Ikut backup/impor otomatis sebagai bagian objek codex (pola `hidden`/
   * `worldStatus`/`tension`). Logika turunan di `src/lib/factions.ts`.
   */
  factionTag?: string;
  /**
   * Papan Faksi (#15 fase 2): posisi kartu faksi di kanvas React Flow. Hanya
   * bermakna pada entri faksi (ber-`factionTag`). Inert (BUKAN FK, tak diindeks,
   * TAK masuk KB AI/ekspor) — murni tata-letak. Diisi/diperbarui saat drag selesai
   * (`onNodeDragStop`), memberi `position` awal node. Ikut backup/impor otomatis
   * sebagai bagian objek codex (pola `factionTag`/`tension`/`namePalette`).
   */
  factionBoard?: { x: number; y: number };
}

export interface CodexCoverImage {
  id?: number;
  projectId: number;
  codexId: number;
  kind: 'cover' | 'thumbnail';
  imageBlob: Blob;
}

export interface MoodboardImage {
  id: number;
  projectId: number;
  codexId: number;
  position: number;
  caption: string;
  imageHash: string;
  thumbnailHash: string;
}

export interface MoodboardAsset {
  hash: string;
  blob: Blob;
}

export interface MoodboardBackupAsset {
  backupId: number;
  hash: string;
}

// Template field per kategori (#17). Skema (definisi) hidup di CustomCategory.fields;
// nilainya di CodexEntry.customFields. Semua inert (bukan FK, tak diindeks).
export type CodexFieldType = 'text' | 'textarea' | 'number' | 'select';

export interface CategoryFieldDef {
  /** Slug STABIL (dari label saat dibuat) — jangan ubah; jadi kunci nilai di entri. */
  key: string;
  /** Label tampil; boleh disunting (entri lama menyimpan snapshot label sendiri). */
  label: string;
  type: CodexFieldType;
  /** Opsi untuk type 'select'. */
  options?: string[];
}

export interface CustomFieldValue {
  key: string;    // = CategoryFieldDef.key
  label: string;  // snapshot label saat simpan (self-contained untuk KB/ekspor)
  value: string;  // selalu string (number pun string) demi determinisme
}

export interface CodexDetailRevision {
  id: string;
  value: string;
  chapterId?: number;
  detachedChapterTitle?: string;
}

export interface CodexDetail {
  id: string;
  label: string;
  value: string;
  includeInAI: boolean;
  /** Jika ada, value adalah nilai awal dan revisi mengikuti urutan bab. */
  revisions?: CodexDetailRevision[];
}

// Kategori Codex kustom per-proyek. `slug` dipakai sebagai nilai `CodexEntry.category`
// dan tidak boleh berubah setelah dibuat (agar entri tetap tertaut). `icon`/`color`
// merujuk kunci di ICON_REGISTRY/COLOR_REGISTRY (src/lib/codexCategories.ts).
export interface CustomCategory {
  id?: number;
  projectId: number;
  slug: string;
  label: string;
  icon: string;
  color: string;
  order: number;
  /** Template field per kategori (#17) — skema field yang diisi entri kategori ini. */
  fields?: CategoryFieldDef[];
}

export interface StoryBibleRule {
  id?: number;
  projectId: number;
  key: string;
  instruction: string; // e.g. "Tone: Dark Fantasy", "POV: Third Person Limited"
  isVirtual?: boolean;
}

export type ContextDepth = 'minimal' | 'balanced' | 'deep';

export interface AISettings {
  model: string;
  temperature: number;
  contextDepth: ContextDepth;
}

export interface AIUsageLog {
  id?: number;
  timestamp: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  /** Bagian promptTokens yang dilayani dari prompt cache provider (input murah). */
  cachedTokens?: number;
  provider: string;
  model: string;
  actionType: string;
}

export interface AppError {
  id?: number;
  message: string;
  stack?: string;
  timestamp: number;
  type: 'error' | 'warning' | 'info';
  source?: string;
  metadata?: any;
}

export interface BackupRecord {
  id?: number;
  timestamp: number;
  // String JSON (cadangan lama / saat kompresi tak didukung) ATAU gzip bytes bila
  // `compressed` true (BK3). Restore mendeteksi keduanya (typeof + magic bytes gzip).
  data: string | Uint8Array;
  size: number; // bytes (ukuran tersimpan)
  compressed?: boolean;
  moodboard?: { images: MoodboardImage[]; checksum: string };
  // Jenis titik pulih: 'auto' (siklus/manual biasa) atau 'pre-restore' (snapshot
  // otomatis dari state saat ini tepat sebelum sebuah pemulihan menimpa data —
  // jaring undo). Absen pada cadangan lama → diperlakukan sebagai 'auto'.
  kind?: 'auto' | 'pre-restore';
}

export interface VectorEmbedding {
  id: string;
  projectId: number;
  codexId: number | string;
  contentHash: string;
  embedding: Float32Array;
  lastUpdated: number;
}

/**
 * Embedding semantik satu potongan (chunk) prosa naskah, untuk fitur
 * "Pencarian Semantik" (cari adegan berdasarkan makna, nol token).
 * id = `${projectId}_${chapterId}_${chunkIndex}`; contentHash = hash teks chunk
 * sehingga hanya bab/adegan yang berubah yang di-embed ulang (inkremental).
 */
export interface SceneEmbedding {
  id: string;
  projectId: number;
  chapterId: number;
  chunkIndex: number;
  contentHash: string;
  /** Cuplikan teks polos chunk (untuk ditampilkan di hasil, tanpa membuka bab). */
  snippet: string;
  embedding: Float32Array;
  lastUpdated: number;
}

export type PlotPromiseStatus = 'open' | 'paid' | 'abandoned';
export type PlotPromiseImportance = 'high' | 'medium' | 'low';

/**
 * "Janji Plot" (Chekhov's Gun) — elemen yang penulis nyatakan HARUS terbayar
 * (senjata, ramalan, misteri). Pelacakannya deterministik & nol token: alat hanya
 * membukukan di bab mana elemen muncul (via nama entri Codex atau kata kunci) lalu
 * menurunkan status "tertidur/aktif" — penulis yang memutuskan `status`. Lihat
 * `src/lib/plotPromises.ts`.
 *
 * FK (untuk importRemap & deleteProject): `projectId`, `codexId?` → codexIdMap,
 * `plantedChapterId?` → chapterIdMap, `payoffCodexId?` → codexIdMap.
 */
export interface PlotPromise {
  id?: number;
  projectId: number;
  title: string;
  description?: string;
  /** Tautan ke entri Codex → dilacak via PresenceIndex (nama + alias). */
  codexId?: number;
  /** Kata kunci untuk janji NON-entitas (ramalan/misteri) → pemindaian teks. */
  keywords?: string[];
  /** Bab tempat janji ditanam (opsional; kosong = kemunculan pertama yang terdeteksi). */
  plantedChapterId?: number;
  /**
   * Entri Codex yang DIBAYAR/diungkap janji ini (payoff/reveal), idealnya entri
   * `hidden` (rahasia penulis, lihat #1). Beda dari `codexId` (= apa janji ITU
   * sendiri): `payoffCodexId` = apa yang dibayarnya. Dipakai `analyzePayoffs` untuk
   * mengelompokkan "rahasia X disiapkan oleh kait A, B, C" & menandai yang kurang
   * ditanam. Tak dilacak di teks — murni tautan agregasi.
   */
  payoffCodexId?: number;
  /** Catatan bebas kapan seharusnya terbayar, mis. "sebelum klimaks". */
  expectedBy?: string;
  importance?: PlotPromiseImportance;
  /** Niat penulis (BUKAN turunan): open = masih ditunggu, paid = terbayar, abandoned = sengaja dibuang. */
  status: PlotPromiseStatus;
  createdAt: number;
  updatedAt: number;
}

/**
 * Glosarium istilah in-world (#8) — istilah NON-nama yang wajib konsisten ejaannya
 * (satuan, kalender, pangkat, lingua-franca, idiom). Generalisasi Buku Gaya: alih-alih
 * hanya nama Codex, glosarium menjaga istilah apa pun. Deterministik & nol token.
 *
 * FK (untuk importRemap & deleteProject): `projectId` saja (tak menautkan tabel lain).
 * Pencocokan di `src/lib/glossary.ts` (variant = ejaan salah yang dideklarasikan →
 * dibendera; typo = kandidat salah-eja mirip `term`).
 */
export interface GlossaryEntry {
  id?: number;
  projectId: number;
  /** Ejaan baku/disukai istilah. */
  term: string;
  definition?: string;
  /** Ejaan salah/varian yang dideklarasikan penulis → ditandai bila muncul. */
  variants?: string[];
  /** Kategori bebas (mis. "satuan", "pangkat", "kalender") — untuk pengelompokan UI. */
  category?: string;
  /** Mode pencocokan ketat (case-sensitive) opt-in untuk istilah pendek/huruf-kecil yang rawan false-positive. */
  strictMatch?: boolean;
  createdAt: number;
  updatedAt: number;
}

// --- Atlas Dunia (peta interaktif) ---------------------------------------
// Dua tabel project-scoped BARU (bukan field inert menumpang). Karena itu WAJIB
// sinkron di 3 tempat: importRemap.ts (remap FK), ProjectContext.deleteProject
// (hapus), backupService (collect/restore). Lihat RENCANA-ATLAS-DUNIA.md §3.

/**
 * Satu gambar peta yang di-upload penulis (dunia/benua/kota/…). Boleh banyak per
 * proyek. `imageBlob` = Blob gambar di IndexedDB (bukan base64 di field) — konversi
 * base64 digunakan oleh backupService untuk file/Drive/pre-restore penuh;
 * auto internal v8 menyimpan referensi hash gambar, bukan salinan base64.
 */
export interface AtlasMap {
  id?: number;
  projectId: number;
  name: string;
  imageBlob: Blob;
  /** Dimensi asli (piksel) — untuk sistem koordinat CRS.Simple & aspek rasio. */
  width: number;
  height: number;
  createdAt: number;
  /** Skala peta (opsional, field inert) untuk menghitung jarak nyata. */
  scale?: {
    distanceUnit: string;
    ratioToRelative: number; // jarak_nyata / jarak_relatif(0-1)
  };
}

/** Geometri penanda — koordinat RELATIF 0–1 (bukan piksel) agar tahan ganti
 *  resolusi/render engine. Lihat `src/lib/mapGeometry.ts` untuk konversi. */
export interface MapPoint { x: number; y: number }

export interface MapVertex extends MapPoint {
  pointId?: string;
  /** Membuat sudut tegas pada batas area melengkung. */
  sharp?: boolean;
}

export interface RoutePoint extends MapVertex {
  visible?: boolean;
  name?: string;
  pinId?: number;
  codexId?: number;
}

export type RouteStyle = 'straight' | 'curved';

export interface ImportantAreaLocation {
  pinId: number;
  role: string;
}

/**
 * Penanda di atas sebuah peta: pin (titik), area (poligon), atau route.
 * `codexId` = sumber deskripsi utama; klik penanda → `openCodexEntry(codexId)`.
 * Faksi = TURUNAN dari `codexId` yang menunjuk entri ber-`factionTag` (bukan field
 * terpisah). `title`/`note` hanya fallback bila penanda tak tertaut Codex.
 */
export interface MapMarker {
  id?: number;
  projectId: number;
  mapId: number;
  kind: 'pin' | 'area' | 'route';
  /** pin: satu titik; area/route: daftar titik (poligon/polyline). Semua 0–1. */
  geometry: MapPoint | RoutePoint[];
  codexId?: number;
  title?: string;
  note?: string;
  /** Warna override (mis. "#e11d48"). Bila kosong, warna diturunkan dari faksi/kategori Codex. */
  color?: string;
  createdAt: number;
  /** ID peta anak/sub-peta yang ditautkan ke penanda ini (peta bertingkat). */
  linkedMapId?: number;
  /** Data tambahan inert, mis. speedProfileId untuk kalkulator waktu tempuh rute. */
  meta?: {
    speedProfileId?: string;
    /** Rute lama tanpa pilihan ini ditampilkan lurus. */
    routeStyle?: RouteStyle;
    areaStyle?: RouteStyle;
    importantLocations?: ImportantAreaLocation[];
    /** Bila kosong, titik antara ditampilkan pada rute lurus. */
    showIntermediatePoints?: boolean;
    [key: string]: any;
  };
}

// --- Kontinuitas (Triase Temuan) -----------------------------------------
export type TriageStatus = 'dismissed' | 'acknowledged';

export interface ContinuityTriage {
  id?: number;
  projectId: number;
  findingId: string;
  status: TriageStatus;
  timestamp: number;
}
