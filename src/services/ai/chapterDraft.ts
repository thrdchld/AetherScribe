import type { CodexEntry, Relationship, StoryBibleRule } from '@/src/types';
import type { StreamFinishStatus } from '@/src/services/ai/types';
import { executeAIAction } from '@/src/services/ai/execution';
import { resolveContextBuilder } from '@/src/services/ai/context';

export interface ChapterDraftParams {
  abortKey?: string;
  chapterId: number;
  chapterTitle: string;
  point: string;
  planPoints: string[];
  activePointIndex: number;
  chapterContext: string;
  previousDraft: string;
  draftOpening?: string;
  bibleRules: StoryBibleRule[];
  codexEntries: CodexEntry[];
  relationships: Relationship[];
  onChunk?: (chunk: string) => void;
  onFinish?: (status: StreamFinishStatus) => void;
}

export async function processChapterDraft(params: ChapterDraftParams): Promise<{ text: string; status: StreamFinishStatus }> {
  let status: StreamFinishStatus = 'complete';
  // getRelevantContext memakai 500 karakter terakhir untuk pencarian semantik.
  // Letakkan poin aktif paling akhir agar lore yang relevan dengan adegan ini
  // tidak tertutup oleh ekor draf bab yang sudah panjang.
  const planContext = params.planPoints.map((point, index) => {
    const marker = index === params.activePointIndex ? '[POIN AKTIF]' : index < params.activePointIndex ? '[POIN SEBELUMNYA]' : '[POIN BERIKUTNYA]';
    return `${marker} ${index + 1}. ${point}`;
  }).join('\n');
  const ragText = [params.draftOpening, params.previousDraft, params.chapterContext, planContext, params.chapterTitle, params.point].filter(Boolean).join('\n\n');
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
- Jaga kesinambungan waktu, tempat, sudut pandang, suasana, dan posisi tokoh dari draf sebelumnya.
- Jangan mengulang paragraf terakhir draf sebelumnya. Mulai dari kelanjutan yang wajar.
- Gunakan dialog dan tindakan konkret. Hindari menjelaskan rencana cerita kepada pembaca.
- Kembalikan hanya teks naskah, tanpa judul tambahan, catatan, atau penjelasan.

${contextBlock ? `KONTEKS KANON CERITA:\n${contextBlock}` : ''}`.trim(),
        userPrompt: `JUDUL BAB: ${params.chapterTitle}

URUTAN RENCANA BAB (POIN SEBELUMNYA DAN BERIKUTNYA HANYA KONTEKS):\n${planContext || '(Tidak ada urutan rencana.)'}\n\nPOIN RENCANA YANG HARUS DITULIS SEKARANG:
${params.point}

RINGKASAN BAB-BAB SEBELUMNYA DAN KONTEKS CERITA:
${params.chapterContext || '(Belum ada ringkasan bab sebelumnya.)'}

BAGIAN AWAL DRAF BAB (REFERENSI FAKTA DAN DETAIL YANG SUDAH DIPERKENALKAN):\n${params.draftOpening || '(Tidak ada cuplikan awal terpisah.)'}\n\nDRAF BAB YANG SUDAH ADA, AKHIRNYA ADALAH TITIK SAMBUNG:
${params.previousDraft || '(Bab masih kosong.)'}

Tulis bagian untuk poin rencana aktif. Jika draf sudah memiliki isi, lanjutkan langsung dari kalimat/paragraf terakhir tanpa mengulangnya. Buat bagian ini terasa sebagai kelanjutan dari satu bab utuh.`.trim(),
      };
    },
    callOptions: { temperature: 0.8, maxTokens: 6000, stream: true, onChunk: params.onChunk, onFinish: value => { status = value; params.onFinish?.(value); } },
  });
  return { text: result.trim(), status };
}