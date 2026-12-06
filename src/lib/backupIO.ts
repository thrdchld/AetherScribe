import { BACKUP_LIMITS } from './backupLimits';
import {
  isMoodboardArchive, MOODBOARD_ARCHIVE_BYTES, MOODBOARD_ARCHIVE_MAGIC_LENGTH, readMoodboardArchive,
} from './moodboardArchive';

export async function readBoundedStream(stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error('Ukuran cadangan melewati batas yang diizinkan.');
      chunks.push(value);
    }
  } catch (err) {
    await reader.cancel().catch(() => {});
    throw err;
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

/** Gzip dikenali dari magic bytes; output dekompresi dibatasi selama streaming. */
export async function decodeBackupText(input: string | Uint8Array): Promise<string> {
  if (typeof input === 'string') {
    if (input.length > BACKUP_LIMITS.jsonBytes || new TextEncoder().encode(input).byteLength > BACKUP_LIMITS.jsonBytes) {
      throw new Error('Ukuran JSON cadangan melewati batas yang diizinkan.');
    }
    return input;
  }
  if (input.byteLength > BACKUP_LIMITS.fileBytes) throw new Error('Ukuran file cadangan melewati batas yang diizinkan.');
  let bytes = input;
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Browser ini belum mendukung pembacaan cadangan gzip.');
    const stream = new Blob([new Uint8Array(bytes)]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes = await readBoundedStream(stream, BACKUP_LIMITS.jsonBytes);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export async function readBackupFile(file: Blob): Promise<unknown> {
  if (isMoodboardArchive(new Uint8Array(await file.slice(0, MOODBOARD_ARCHIVE_MAGIC_LENGTH).arrayBuffer()))) {
    return readMoodboardArchive(file);
  }
  if (file.size > BACKUP_LIMITS.fileBytes) throw new Error('Ukuran file cadangan melewati batas 64 MiB.');
  return JSON.parse(await decodeBackupText(new Uint8Array(await file.arrayBuffer())));
}

/** Jangan pakai response.arrayBuffer() tanpa batas untuk unduhan Drive. */
export async function readBackupResponse(response: Response): Promise<unknown> {
  const declaredSize = Number(response.headers.get('content-length'));
  if (declaredSize > MOODBOARD_ARCHIVE_BYTES) {
    await response.body?.cancel();
    throw new Error('Ukuran file cadangan melewati batas 512 MiB.');
  }
  if (!response.body) throw new Error('Isi cadangan kosong.');
  const reader = response.body.getReader();
  const parts: BlobPart[] = [];
  const prefix = new Uint8Array(MOODBOARD_ARCHIVE_MAGIC_LENGTH);
  let bytes = 0;
  let limit: number = MOODBOARD_ARCHIVE_BYTES;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (bytes < prefix.length) prefix.set(value.subarray(0, prefix.length - bytes), bytes);
      bytes += value.byteLength;
      if (bytes >= prefix.length && !isMoodboardArchive(prefix)) limit = BACKUP_LIMITS.fileBytes;
      if (bytes > limit || declaredSize > limit) throw new Error('Ukuran file cadangan melewati batas ' + (limit / 1024 ** 2) + ' MiB.');
      parts.push(new Blob([new Uint8Array(value)]));
    }
    if (bytes < prefix.length && declaredSize > BACKUP_LIMITS.fileBytes) throw new Error('Ukuran file cadangan melewati batas 64 MiB.');
    return readBackupFile(new Blob(parts));
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}
