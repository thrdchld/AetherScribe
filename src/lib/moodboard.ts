import type { MoodboardAsset, MoodboardImage } from '@/src/types';

export const MOODBOARD_SOURCE_BYTES = 20 * 1024 ** 2;
export const MOODBOARD_CAPTION_LENGTH = 64 * 1024;
export const MOODBOARD_IMAGE_BYTES = 256 * 1024;
export const MOODBOARD_THUMBNAIL_BYTES = 12 * 1024;
export const MOODBOARD_IMAGE_SIDE = 1600;
export const MOODBOARD_THUMBNAIL_SIDE = 192;

export interface MoodboardBundle {
  images: MoodboardImage[];
  assets: MoodboardAsset[];
}

export interface MoodboardDraft {
  caption: string;
  image: MoodboardAsset;
  thumbnail: MoodboardAsset;
}

export function moodboardHashes(images: readonly MoodboardImage[]) {
  return [...new Set(images.flatMap(image => [image.imageHash, image.thumbnailHash]))];
}

export async function moodboardHash(blob: Blob) {
  return hashBuffer(await blob.arrayBuffer());
}

async function hashBuffer(buffer: ArrayBuffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function webpDimensions(buffer: ArrayBuffer, maxSide: number) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const label = (offset: number) => String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
  const valid = (width: number, height: number) => width > 0 && height > 0 && width <= maxSide && height <= maxSide;
  if (label(0) !== 'RIFF' || label(8) !== 'WEBP' || view.getUint32(4, true) + 8 !== buffer.byteLength) return false;
  let pictures = 0;
  let offset = 12;
  while (offset + 8 <= buffer.byteLength) {
    const kind = label(offset);
    const size = view.getUint32(offset + 4, true);
    const data = offset + 8;
    offset = data + size + size % 2;
    if (offset > buffer.byteLength || kind === 'ANIM' || kind === 'ANMF') return false;
    if (kind === 'VP8 ') {
      if (size < 10 || bytes[data + 3] !== 0x9d || bytes[data + 4] !== 1 || bytes[data + 5] !== 0x2a ||
          !valid(view.getUint16(data + 6, true) & 0x3fff, view.getUint16(data + 8, true) & 0x3fff)) return false;
      pictures++;
    } else if (kind === 'VP8L') {
      if (size < 5 || bytes[data] !== 0x2f) return false;
      const dimensions = view.getUint32(data + 1, true);
      if (!valid((dimensions & 0x3fff) + 1, ((dimensions >>> 14) & 0x3fff) + 1)) return false;
      pictures++;
    } else if (kind === 'VP8X') {
      const side = (start: number) => (bytes[start] | bytes[start + 1] << 8 | bytes[start + 2] << 16) + 1;
      if (size !== 10 || (bytes[data] & 2) || !valid(side(data + 4), side(data + 7))) return false;
    }
  }
  return offset === buffer.byteLength && pictures === 1;
}

export function assertMoodboardCaption(caption: unknown): asserts caption is string {
  if (typeof caption !== 'string' || caption.length > MOODBOARD_CAPTION_LENGTH) {
    throw new Error('Keterangan gambar terlalu panjang atau tidak valid.');
  }
}

export function isMoodboardHash(hash: unknown): hash is string {
  return typeof hash === 'string' && /^[a-f\d]{64}$/.test(hash);
}

export async function assertMoodboardAsset(asset: MoodboardAsset, maxBytes: number) {
  if (!(asset.blob instanceof Blob) || asset.blob.type !== 'image/webp' || asset.blob.size < 20 || asset.blob.size > maxBytes) {
    throw new Error('Ukuran atau format gambar Moodboard tidak valid.');
  }
  const buffer = await asset.blob.arrayBuffer();
  const maxSide = maxBytes === MOODBOARD_THUMBNAIL_BYTES ? MOODBOARD_THUMBNAIL_SIDE : MOODBOARD_IMAGE_SIDE;
  if (!webpDimensions(buffer, maxSide) || await hashBuffer(buffer) !== asset.hash) {
    throw new Error('Gambar Moodboard rusak atau hash aset tidak cocok.');
  }
}
