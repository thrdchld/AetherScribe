import { isCodexCoverType } from '@/src/lib/codexCoverLimits';
import {
  moodboardHash, MOODBOARD_IMAGE_BYTES, MOODBOARD_IMAGE_SIDE, MOODBOARD_SOURCE_BYTES, MOODBOARD_THUMBNAIL_BYTES,
  MOODBOARD_THUMBNAIL_SIDE, type MoodboardDraft,
} from '@/src/lib/moodboard';
import { encodeCodexWebP } from './prepareCodexCover';

export async function prepareMoodboardImage(file: File): Promise<MoodboardDraft> {
  if (!isCodexCoverType(file.type)) throw new Error('Gunakan gambar JPG, PNG, atau WebP.');
  if (!file.size || file.size > MOODBOARD_SOURCE_BYTES) throw new Error('Ukuran file gambar maksimal 20 MiB.');
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('File gambar tidak bisa dibuka.'); });
  try {
    const image = await encodeCodexWebP(bitmap, MOODBOARD_IMAGE_SIDE, MOODBOARD_IMAGE_BYTES);
    const thumbnail = await encodeCodexWebP(bitmap, MOODBOARD_THUMBNAIL_SIDE, MOODBOARD_THUMBNAIL_BYTES);
    return {
      caption: '',
      image: { hash: await moodboardHash(image), blob: image },
      thumbnail: { hash: await moodboardHash(thumbnail), blob: thumbnail },
    };
  } catch {
    throw new Error('Gambar gagal diperkecil. Coba file lain.');
  } finally {
    bitmap.close();
  }
}

export async function moodboardSpaceTight(bytes: number) {
  const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
  return !!estimate?.quota && (estimate.usage ?? 0) + bytes > estimate.quota * 0.9;
}
