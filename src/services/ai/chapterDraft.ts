import type { CodexEntry, Relationship, StoryBibleRule } from '@/src/types';
import type { StreamFinishStatus } from '@/src/services/ai/types';
import { executeAIAction } from '@/src/services/ai/execution';
import { resolveContextBuilder } from '@/src/services/ai/context';
import { countIndexedScenes, searchManuscript } from '@/src/services/contextEngine';
import { loadNarrativeMemoryContext } from '@/src/services/narrativeMemory';

export interface ChapterDraftParams {
  abortKey?: string;
  chapterId: number;
  projectId: number;
  chapterTitle: string;
  point: string;
  planPoints: string[];
  activePointIndex: number;
  chapterContext: string;
  previousDraft: string;
  draftOpening?: string;
  draftTextForMatching?: string;
  bibleRules: StoryBibleRule[];
  codexEntries: CodexEntry[];
  relationships: Relationship[];
  onChunk?: (chunk: string) => void;
  onFinish?: (status: StreamFinishStatus) => void;
}

export async function processChapterDraft(params: ChapterDraftParams): Promise<{ text: string; status: StreamFinishStatus }> {
  let status: StreamFinishStatus = 'complete';
  let relatedDraftScenes: string[] = [];
  const normalizedDraft = (params.draftTextForMatching || '').replace(/\s+/g, ' ').trim();
  let narrativeMemoryContext = '';
  try {
    narrativeMemoryContext = await loadNarrativeMemoryContext(params.projectId, params.chapterId, params.codexEntries,
      [params.chapterTitle, params.point, params.chapterContext, params.draftOpening, params.previousDraft].filter(Boolean).join('\n'));
  } catch (error) { console.warn('[ChapterDraft] Memori naratif tidak dapat dimuat:', error); }
  try {
    // Hanya gunakan pencarian semantik bila indeks naskah memang sudah dibuat.
    // Ini mencegah penulisan AI memicu unduhan model embedding tanpa persetujuan.
    if (await countIndexedScenes(params.projectId) > 0) {
      // Ambil sampel dari awal dan akhir draf secara seimbang. Pemotongan
      // ekor gabungan sebelumnya dapat membuang bagian pembuka sepenuhnya saat
      // draf panjang, padahal detail awal sering menjadi jangkar kontinuitas.
      const sceneSearchQuery = [
        params.draftOpening?.slice(0, 1000),
        params.previousDraft.slice(-1400),
        params.point.slice(0, 600),
      ].filter(Boolean).join('\n\n');
      const sceneHits = await searchManuscript(
        params.projectId,
        sceneSearchQuery,
        40,
        params.chapterId,
      );
      relatedDraftScenes = [...new Set(
        sceneHits
          .filter(hit => hit.chapterId === params.chapterId)
          .map(hit => hit.snippet.trim())
          .filter(snippet => snippet.length >= 40 && normalizedDraft.includes(snippet.replace(/\s+/g, ' ').trim())),
      )].slice(0, 6);
    }
  } catch (error) {
    // Retrieval tambahan tidak boleh menggagalkan penulisan; konteks eksplisit tetap tersedia.
    console.warn('[ChapterDraft] Pencarian adegan terkait gagal:', error);
  }
  const relatedScenesContext = relatedDraftScenes.length
    ? relatedDraftScenes.map((scene, index) => `[Cuplikan ${index + 1}] ${scene}`).join('\n\n')
    : '';
  // getRelevantContext memakai 500 karakter terakhir untuk pencarian semantik.
  // Letakkan poin aktif paling akhir agar lore yang relevan dengan adegan ini
  // tidak tertutup oleh ekor draf bab yang sudah panjang.
  const planContext = params.planPoints.map((point, index) => {
    const marker = index === params.activePointIndex ? '[POIN AKTIF]' : index < params.activePointIndex ? '[POIN SEBELUMNYA]' : '[POIN BERIKUTNYA]';
    return `${marker} ${index + 1}. ${point}`;
  }).join('\n');
  const ragText = [narrativeMemoryContext, relatedScenesContext, params.draftOpening, params.previousDraft, params.chapterContext, planContext, params.chapterTitle, params.point].filter(Boolean).join('\n\n');
  const result = await executeAIAction({
    abortKey: params.abortKey ?? 'chapter-draft',
    actionType: 'other',
    buildPrompts: async ({ useCaching, settings }) => {
      const { cachedContext, contextBlock } = await resolveContextBuilder(useCaching, settings.contextDepth, params.bibleRules, params.codexEntries, params.relationships, ragText, { chapterId: params.chapterId });
      return {
        cachedContext,
        systemInstruction: `Kamu adalah penulis novel profesional yang sedang menulis satu bagian dari sebuah bab.

ATURAN WAJIB:
- Tulis prosa novel langsung dalam bahasa Indonesia yang alami, ringan dibaca, dan tidak terasa seperti ringkasan.
- Patuhi Story Bible, Codex, fakta karakter, relasi, dan aturan dunia yang diberikan.
- Jangan mengubah fakta kanon atau menciptakan informasi yang bertentangan dengan konteks.
- Kembangkan hanya kejadian pada poin rencana aktif. Jangan melompat ke poin berikutnya atau menyelesaikan konflik yang belum waktunya.
- Jaga kesinambungan waktu, tempat, sudut pandang, suasana, posisi tokoh, serta keadaan benda penting dari draf sebelumnya.
- Perlakukan draf yang sudah ada sebagai sumber utama keadaan cerita. Saat detail yang sama muncul beberapa kali, ikuti perubahan paling akhir yang dinyatakan jelas; jangan menghidupkan kembali keadaan lama.
- Ringkasan bab terdahulu adalah catatan padat yang mungkin menghilangkan detail; gunakan sebagai petunjuk latar, bukan bukti lengkap atau keadaan terkini. Jangan biarkan ringkasan mengalahkan draf bab sebelumnya, keadaan terbaru dalam naskah, Story Bible, atau Codex.
- Cuplikan adegan terkait adalah petunjuk lokasi informasi, bukan keadaan terkini secara otomatis. Periksa urutannya terhadap draf dan jangan menganggap benda, luka, lokasi, hubungan, atau pengetahuan tokoh masih sama setelah ada perubahan.
- Bedakan informasi yang diketahui narator/pembaca dari informasi yang benar-benar diketahui setiap tokoh. Jangan membuat tokoh bertindak berdasarkan rahasia yang belum mereka ketahui.
- Catatan Memori Naratif berisi peristiwa, perubahan kondisi, dan perubahan pengetahuan yang dicatat penulis. Ikuti urutan babnya; status pengetahuan berlaku sejak peristiwa tercatat dan tidak otomatis berlaku sebelum itu.
- Kutipan bukti hanya mendukung catatan yang tertulis; jangan memperluasnya menjadi fakta lain. Jika catatan memori bertentangan dengan naskah sumber yang lebih baru, jangan diam-diam memilih salah satu, hindari detail yang diperselisihkan.
- Jika keadaan penting tidak dapat dipastikan dari konteks, jangan mengarang detail spesifik untuk menutup celah; tulis secara netral tanpa membuat fakta baru.
- Jangan mengulang paragraf terakhir draf sebelumnya. Mulai dari kelanjutan yang wajar.
- Gunakan dialog dan tindakan konkret. Hindari menjelaskan rencana cerita kepada pembaca.
- Kembalikan hanya teks naskah, tanpa judul tambahan, catatan, atau penjelasan.

${contextBlock ? `KONTEKS KANON CERITA:\n${contextBlock}` : ''}`.trim(),
        userPrompt: `JUDUL BAB: ${params.chapterTitle}

URUTAN RENCANA BAB (POIN SEBELUMNYA DAN BERIKUTNYA HANYA KONTEKS):\n${planContext || '(Tidak ada urutan rencana.)'}\n\nPOIN RENCANA YANG HARUS DITULIS SEKARANG:
${params.point}

RINGKASAN BAB-BAB SEBELUMNYA DAN KONTEKS CERITA (REFERENSI RINGKAS, BUKAN CATATAN LENGKAP):
${params.chapterContext || '(Belum ada ringkasan bab sebelumnya.)'}

MEMORI NARATIF TERSTRUKTUR (PERISTIWA, KONDISI, DAN PENGETAHUAN KARAKTER):\n${narrativeMemoryContext || '(Belum ada catatan memori naratif yang relevan. Gunakan naskah dan Codex sebagai sumber utama.)'}\n\nADEGAN TERKAIT DARI BAGIAN LAIN BAB INI (REFERENSI TAMBAHAN, BUKAN TITIK SAMBUNG):\n${relatedScenesContext || '(Tidak ada indeks adegan terkait yang tersedia.)'}\n\nBAGIAN AWAL DRAF BAB (REFERENSI FAKTA DAN DETAIL YANG SUDAH DIPERKENALKAN):\n${params.draftOpening || '(Tidak ada cuplikan awal terpisah.)'}\n\nDRAF BAB YANG SUDAH ADA, AKHIRNYA ADALAH TITIK SAMBUNG:
${params.previousDraft || '(Bab masih kosong.)'}

Tulis bagian untuk poin rencana aktif. Jika draf sudah memiliki isi, lanjutkan langsung dari kalimat/paragraf terakhir tanpa mengulangnya. Buat bagian ini terasa sebagai kelanjutan dari satu bab utuh.`.trim(),
      };
    },
    callOptions: { temperature: 0.8, maxTokens: 6000, stream: true, onChunk: params.onChunk, onFinish: value => { status = value; params.onFinish?.(value); } },
  });
  return { text: result.trim(), status };
}