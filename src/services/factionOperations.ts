import { db } from '@/src/db';
import { addCodexEntry, setCodexTag, updateCodexEntry } from '@/src/services/codexOperations';
import { requireRow } from '@/src/services/writeIntegrity';

export function createFaction(projectId: number, input: { name: string } | { entryId: number }) {
  return db.transaction('rw', db.projects, db.codex, async () => {
    const entries = await db.codex.where('projectId').equals(projectId).toArray();
    const usedTags = new Set(entries.flatMap(entry => [...(entry.tags ?? []), entry.factionTag ?? ''])
      .map(tag => tag.trim().toLowerCase()));
    let factionTag = `faksi:${crypto.randomUUID()}`;
    while (usedTags.has(factionTag)) factionTag = `faksi:${crypto.randomUUID()}`;

    if ('entryId' in input) {
      const entry = entries.find(item => item.id === input.entryId);
      if (!entry) throw new Error('Entri Codex tidak tersedia di novel ini.');
      if (!entry.factionTag?.trim()) await updateCodexEntry(input.entryId, { factionTag });
      return input.entryId;
    }

    const name = input.name.trim();
    if (!name) throw new Error('Isi nama faksi terlebih dahulu.');
    return addCodexEntry({ projectId, name, factionTag, category: 'other', description: '', aliases: [], tags: [] });
  });
}

export function changeFactionMembers(projectId: number, factionId: number, entryIds: number[], enabled: boolean, confirmShared = false) {
  return db.transaction('rw', db.codex, async () => {
    const faction = await requireRow(db.codex, factionId);
    const tag = faction.factionTag?.trim();
    if (faction.projectId !== projectId || !tag) throw new Error('Faksi tidak tersedia di novel ini.');
    const others = await db.codex.where('projectId').equals(projectId)
      .filter(entry => entry.id !== factionId && entry.factionTag?.trim() === tag).primaryKeys();
    if (!confirmShared && others.length) {
      throw new Error('Tag keanggotaan kini dipakai faksi lain. Periksa dampaknya sebelum mencoba lagi.');
    }
    for (const id of new Set(entryIds)) {
      const entry = await requireRow(db.codex, id);
      if (entry.projectId !== projectId || (enabled && id === factionId)) throw new Error('Pilihan anggota tidak berlaku untuk faksi ini.');
      await setCodexTag(id, tag, enabled);
    }
  });
}

export function deactivateFaction(projectId: number, factionId: number) {
  return db.transaction('rw', db.codex, async () => {
    const entry = await requireRow(db.codex, factionId);
    if (entry.projectId !== projectId) throw new Error('Faksi tidak tersedia di novel ini.');
    await updateCodexEntry(factionId, { factionTag: undefined });
  });
}
