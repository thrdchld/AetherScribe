import { BACKUP_LIMITS } from './backupLimits';
import { backupChecksum } from './backupEnvelope';
import {
  assertMoodboardAsset, assertMoodboardCaption, isMoodboardHash, MOODBOARD_IMAGE_BYTES, MOODBOARD_THUMBNAIL_BYTES,
  type MoodboardBundle,
} from './moodboard';
import type { MoodboardAsset, MoodboardImage } from '@/src/types';

const magic = new TextEncoder().encode('ASMB\x01\r\n\0');
export const MOODBOARD_ARCHIVE_MAGIC_LENGTH = magic.length;
export const MOODBOARD_ARCHIVE_BYTES = 512 * 1024 ** 2;
const manifestLimit = 32 * 1024 ** 2;
const headerLength = magic.length + 4 + 64;
const decoder = new TextDecoder('utf-8', { fatal: true });

export function isMoodboardArchive(bytes: Uint8Array) {
  return bytes.length >= 4 && magic.subarray(0, 4).every((value, index) => bytes[index] === value);
}

export function hasMoodboardEnvelope(input: unknown): input is { moodboard: unknown } {
  return !!input && typeof input === 'object' && Object.prototype.hasOwnProperty.call(input, 'moodboard');
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function integer(value: unknown, min: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min;
}

function validImage(row: unknown): row is MoodboardImage {
  return record(row) && Object.keys(row).length === 7 && integer(row.id, 1) && integer(row.projectId, 1) &&
    integer(row.codexId, 1) && integer(row.position, 0) && typeof row.caption === 'string' &&
    isMoodboardHash(row.imageHash) && isMoodboardHash(row.thumbnailHash);
}

export async function validateMoodboardBundle(value: unknown, codex: readonly { id: number; projectId: number }[]): Promise<MoodboardBundle> {
  if (!record(value) || !Array.isArray(value.images) || !Array.isArray(value.assets) ||
      value.images.length > BACKUP_LIMITS.recordsPerTable || value.assets.length > BACKUP_LIMITS.recordsTotal) {
    throw new Error('Manifest Moodboard tidak valid atau terlalu besar.');
  }
  const owners = new Map(codex.map(row => [row.id, row.projectId]));
  const ids = new Set<number>();
  const positions = new Set<string>();
  const limits = new Map<string, number>();
  const images: MoodboardImage[] = [];
  for (const row of value.images as unknown[]) {
    if (!validImage(row) || owners.get(row.codexId) !== row.projectId || ids.has(row.id)) {
      throw new Error('ID atau pemilik gambar Moodboard tidak valid.');
    }
    const position = row.codexId + '/' + row.position;
    if (positions.has(position)) throw new Error('Urutan gambar Moodboard duplikat.');
    assertMoodboardCaption(row.caption);
    ids.add(row.id);
    positions.add(position);
    limits.set(row.imageHash, limits.get(row.imageHash) ?? MOODBOARD_IMAGE_BYTES);
    limits.set(row.thumbnailHash, MOODBOARD_THUMBNAIL_BYTES);
    images.push({ ...row });
  }
  const assets: MoodboardAsset[] = [];
  let bytes = 0;
  for (const asset of value.assets as unknown[]) {
    if (!record(asset) || typeof asset.hash !== 'string' || !(asset.blob instanceof Blob)) {
      throw new Error('Aset pada arsip Moodboard tidak valid.');
    }
    const { hash, blob } = asset;
    const limit = limits.get(hash);
    bytes += blob.size;
    if (limit === undefined || bytes > MOODBOARD_ARCHIVE_BYTES) throw new Error('Aset Moodboard duplikat, berlebih, atau melebihi batas arsip.');
    limits.delete(hash);
    await assertMoodboardAsset({ hash, blob }, limit);
    assets.push({ hash, blob });
  }
  if (limits.size) throw new Error('Aset gambar Moodboard tidak lengkap.');
  return { images, assets };
}

export async function writeMoodboardArchive(core: string, bundle: MoodboardBundle): Promise<Blob> {
  const coreBlob = new Blob([core]);
  const manifest = JSON.stringify({
    coreBytes: coreBlob.size,
    images: bundle.images,
    assets: bundle.assets.map(asset => ({ hash: asset.hash, bytes: asset.blob.size })),
  });
  const manifestBytes = new TextEncoder().encode(manifest);
  if (manifestBytes.length > manifestLimit || coreBlob.size > BACKUP_LIMITS.jsonBytes) throw new Error('Manifest cadangan Moodboard terlalu besar.');
  const checksum = await backupChecksum(manifest);
  if (!checksum) throw new Error('Tidak dapat membuat checksum cadangan Moodboard.');
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, manifestBytes.length);
  const blob = new Blob([magic, length, checksum, manifestBytes, coreBlob, ...bundle.assets.map(asset => asset.blob)],
    { type: 'application/octet-stream' });
  if (blob.size > MOODBOARD_ARCHIVE_BYTES) throw new Error('Ukuran cadangan Moodboard melewati batas 512 MiB.');
  return blob;
}

export async function readMoodboardArchive(file: Blob): Promise<unknown> {
  if (file.size > MOODBOARD_ARCHIVE_BYTES) throw new Error('Ukuran cadangan Moodboard melewati batas 512 MiB.');
  const header = await file.slice(0, headerLength).arrayBuffer();
  const headerBytes = new Uint8Array(header);
  if (header.byteLength !== headerLength || !magic.every((byte, index) => headerBytes[index] === byte)) {
    throw new Error('Header atau versi cadangan Moodboard tidak didukung.');
  }
  const size = new DataView(header).getUint32(magic.length);
  if (!size || size > manifestLimit || headerLength + size >= file.size) throw new Error('Panjang manifest Moodboard tidak valid.');
  const manifestBytes = await file.slice(headerLength, headerLength + size).arrayBuffer();
  const text = decoder.decode(manifestBytes);
  if (decoder.decode(header.slice(magic.length + 4)) !== await backupChecksum(text)) throw new Error('Checksum manifest Moodboard tidak cocok.');
  const manifest: unknown = JSON.parse(text);
  if (!record(manifest) || !integer(manifest.coreBytes, 1) || manifest.coreBytes > BACKUP_LIMITS.jsonBytes ||
      !Array.isArray(manifest.images) || !Array.isArray(manifest.assets) || manifest.assets.length > BACKUP_LIMITS.recordsTotal) {
    throw new Error('Manifest arsip Moodboard tidak valid.');
  }
  const coreStart = headerLength + size;
  let offset = coreStart + manifest.coreBytes;
  if (offset > file.size) throw new Error('Cadangan Moodboard terpotong.');
  const core: unknown = JSON.parse(decoder.decode(await file.slice(coreStart, offset).arrayBuffer()));
  if (!record(core) || hasMoodboardEnvelope(core) || core.imageMode !== 'full') throw new Error('Data utama cadangan Moodboard tidak valid.');
  const assets: MoodboardAsset[] = [];
  for (const asset of manifest.assets as unknown[]) {
    if (!record(asset) || !isMoodboardHash(asset.hash) || !integer(asset.bytes, 1) || asset.bytes > MOODBOARD_IMAGE_BYTES ||
        offset + asset.bytes > file.size) {
      throw new Error('Ukuran aset Moodboard tidak valid.');
    }
    assets.push({ hash: asset.hash, blob: file.slice(offset, offset + asset.bytes, 'image/webp') });
    offset += asset.bytes;
  }
  if (offset !== file.size) throw new Error('Ukuran arsip Moodboard tidak cocok dengan manifest.');
  return { ...core, moodboard: { images: manifest.images, assets } };
}
