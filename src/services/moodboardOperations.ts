import { db } from '@/src/db';
import {
  assertMoodboardAsset, assertMoodboardCaption, moodboardHashes, MOODBOARD_IMAGE_BYTES, MOODBOARD_THUMBNAIL_BYTES,
  type MoodboardBundle, type MoodboardDraft,
} from '@/src/lib/moodboard';
import type { MoodboardAsset, MoodboardImage } from '@/src/types';
import { requireRow } from './writeIntegrity';

export const moodboardAssetTables = () => [db.moodboardImages, db.moodboardAssets, db.moodboardBackupAssets];

export async function resolveMoodboardAssets(images: MoodboardImage[]): Promise<MoodboardBundle> {
  const assets = await db.moodboardAssets.bulkGet(moodboardHashes(images));
  return {
    images,
    assets: assets.map(asset => {
      if (!asset) throw new Error('Aset Moodboard tidak tersedia. Gunakan arsip cadangan lengkap.');
      return asset;
    }),
  };
}

export async function storeMoodboardAssets(assets: MoodboardAsset[]) {
  const unique = new Map(assets.map(asset => [asset.hash, asset]));
  const keys = [...unique.keys()];
  const existing = await db.moodboardAssets.bulkGet(keys);
  await db.moodboardAssets.bulkAdd(keys.flatMap((hash, index) => existing[index] ? [] : [unique.get(hash)!]));
}

export async function pruneMoodboardAssets(hashes: string[]) {
  const unused = await Promise.all([...new Set(hashes)].map(async hash => {
    const refs = await Promise.all([
      db.moodboardImages.where('imageHash').equals(hash).first(),
      db.moodboardImages.where('thumbnailHash').equals(hash).first(),
      db.moodboardBackupAssets.where('hash').equals(hash).first(),
    ]);
    return refs.some(Boolean) ? [] : [hash];
  }));
  await db.moodboardAssets.bulkDelete(unused.flat());
}

export async function removeMoodboardForEntries(codexIds: number[]) {
  const rows = db.moodboardImages.where('codexId').anyOf(codexIds);
  const hashes = moodboardHashes(await rows.toArray());
  await rows.delete();
  await pruneMoodboardAssets(hashes);
}

export async function validateMoodboardDrafts(drafts: readonly MoodboardDraft[]) {
  for (const draft of drafts) {
    assertMoodboardCaption(draft.caption);
    await assertMoodboardAsset(draft.image, MOODBOARD_IMAGE_BYTES);
    await assertMoodboardAsset(draft.thumbnail, MOODBOARD_THUMBNAIL_BYTES);
  }
}

/** Caller owns the transaction and the entry. Drafts are validated before opening it. */
export async function appendMoodboardImages(projectId: number, codexId: number, drafts: readonly MoodboardDraft[]) {
  if (!drafts.length) return;
  const last = await db.moodboardImages.where('[codexId+position]')
    .between([codexId, 0], [codexId, Number.MAX_SAFE_INTEGER], true, true).last();
  const first = (last?.position ?? -1) + 1;
  if (!Number.isSafeInteger(first + drafts.length - 1)) throw new Error('Urutan gambar sudah mencapai batas.');
  await storeMoodboardAssets(drafts.flatMap(draft => [draft.image, draft.thumbnail]));
  await db.moodboardImages.bulkAdd(drafts.map((draft, index) => ({
    projectId, codexId, position: first + index, caption: draft.caption,
    imageHash: draft.image.hash, thumbnailHash: draft.thumbnail.hash,
  })));
}

export async function addMoodboardImages(codexId: number, drafts: readonly MoodboardDraft[]) {
  await validateMoodboardDrafts(drafts);
  await db.transaction('rw', [db.codex, db.moodboardImages, db.moodboardAssets], async () => {
    const owner = await requireRow(db.codex, codexId);
    await appendMoodboardImages(owner.projectId, codexId, drafts);
  });
}

export async function editMoodboardImage(id: number, caption: string, replacement?: MoodboardDraft) {
  assertMoodboardCaption(caption);
  if (replacement) await validateMoodboardDrafts([replacement]);
  await db.transaction('rw', moodboardAssetTables(), async () => {
    const row = await db.moodboardImages.get(id);
    if (!row) throw new Error('Gambar tidak ditemukan.');
    if (!replacement) {
      await db.moodboardImages.update(id, { caption });
      return;
    }
    await storeMoodboardAssets([replacement.image, replacement.thumbnail]);
    await db.moodboardImages.update(id, {
      caption, imageHash: replacement.image.hash, thumbnailHash: replacement.thumbnail.hash,
    });
    await pruneMoodboardAssets(moodboardHashes([row]));
  });
}

export async function deleteMoodboardImage(id: number) {
  await db.transaction('rw', moodboardAssetTables(), async () => {
    const row = await db.moodboardImages.get(id);
    if (!row) throw new Error('Gambar tidak ditemukan.');
    await db.moodboardImages.delete(id);
    await pruneMoodboardAssets(moodboardHashes([row]));
  });
}
