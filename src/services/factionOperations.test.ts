import 'fake-indexeddb/auto';
import { readFile } from 'node:fs/promises';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/src/db';
import { buildFactions, aggregateFactionRelations } from '@/src/lib/factions';
import { codexToMarkdown } from '@/src/lib/codexExport';
import { resolveMarkerColor } from '@/src/lib/atlasColors';
import { backupService } from './backupService';
import { saveCodexFormEdit } from './codexOperations';
import { changeFactionMembers, createFaction, deactivateFaction } from './factionOperations';

const lore = { projectId: 1, category: 'character', description: '', aliases: [], tags: [] };
const readFactions = async (id = 1) => buildFactions(await db.codex.where('projectId').equals(id).toArray());

beforeAll(() => {
  vi.stubGlobal('FileReader', class {
    result = '';
    onload?: () => void;
    onerror?: () => void;
    readAsDataURL(blob: Blob) {
      void blob.arrayBuffer().then(bytes => {
        this.result = `data:${blob.type};base64,${Buffer.from(bytes).toString('base64')}`;
        this.onload?.();
      }).catch(() => this.onerror?.());
    }
  });
});

beforeEach(async () => {
  await db.projects.bulkAdd([1, 2].map(id => ({ id, name: `Novel contoh ${id}`, description: '', createdAt: 1, lastOpened: 1 })));
  await db.codex.bulkAdd([
    { ...lore, id: 1, name: 'Faksi Utara', factionTag: 'utara', factionBoard: { x: 10, y: 20 } },
    { ...lore, id: 2, name: 'Faksi Selatan', factionTag: 'utara' },
    { ...lore, id: 3, name: 'Amara', tags: ['utara', 'pribadi', 'Kerajaan Merah'] },
    { ...lore, id: 4, name: 'Surya' },
    { ...lore, id: 5, projectId: 2, name: 'Amara di novel lain' },
    { ...lore, id: 6, name: 'Balai Penyihir', category: 'location', description: 'Tempat mereka berkumpul.' },
  ]);
  await db.relationships.add({ projectId: 1, sourceId: 6, targetId: 1, type: 'Ally' });
  await db.timeline.add({ projectId: 1, title: 'Pertemuan', description: '', type: 'plot', order: 0, characterIds: [3] });
  await db.plotPromises.add({ projectId: 1, title: 'Janji Balai', codexId: 6, payoffCodexId: 1, status: 'open', createdAt: 1, updatedAt: 1 });
  await db.chatSessions.add({ projectId: 1, kind: 'workshop', workshopKey: 'entry:6', title: 'Bahas Balai', messages: [], lastMessageAt: 1 });
  const mapId = await db.maps.add({
    projectId: 1, name: 'Peta contoh',
    imageBlob: new Blob([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jSioAAAAASUVORK5CYII='), char => char.charCodeAt(0))], { type: 'image/png' }),
    width: 1, height: 1, createdAt: 1,
  });
  await db.mapMarkers.add({ projectId: 1, mapId, kind: 'pin', codexId: 6, geometry: { x: 0.4, y: 0.5 }, createdAt: 1 });
});

afterEach(async () => { for (const table of db.tables) await table.clear(); });
afterAll(async () => { await db.delete(); vi.unstubAllGlobals(); });

it('preserves a sample project on opening, creating, and confirming changes to a shared legacy tag', async () => {
  const before = await readFactions();
  expect(before.map(faction => faction.memberIds)).toEqual([[3], [3]]);
  const id = await createFaction(1, { name: ' Kerajaan Merah ' });
  const after = await readFactions();
  expect(after.filter(faction => faction.id !== id)).toEqual(before);
  expect(after.find(faction => faction.id === id)?.memberIds).toEqual([]);
  await expect(changeFactionMembers(1, 1, [3], false)).rejects.toThrow(/tag keanggotaan/i);
  expect((await db.codex.get(3))?.tags).toEqual(['utara', 'pribadi', 'Kerajaan Merah']);
  await changeFactionMembers(1, 1, [3], false, true);
  expect((await readFactions()).every(faction => !faction.memberIds.length)).toBe(true);
  expect((await db.codex.get(3))?.tags).toEqual(['pribadi', 'Kerajaan Merah']);
});

it('preserves current membership on stale Codex saves and rolls back an invalid bulk action', async () => {
  const id = await createFaction(1, { name: 'Kerajaan Merah' });
  const original = (await db.codex.get(id))!;
  const stale = (await db.codex.get(3))!;
  await expect(changeFactionMembers(1, id, [4, 5], true)).rejects.toThrow();
  expect((await db.codex.get(4))?.tags).toEqual([]);
  await changeFactionMembers(1, id, [3, 4, 4], true);
  await changeFactionMembers(1, id, [3, 4], true);
  await saveCodexFormEdit(3, { tags: [...stale.tags, 'penguasa'] });
  const second = await createFaction(1, { entryId: 6 });
  await changeFactionMembers(1, second, [3], true);
  await saveCodexFormEdit(id, { name: 'Kekaisaran Merah', description: '', tags: [] });
  const renamed = (await db.codex.get(id))!;
  expect(resolveMarkerColor('pin', undefined, renamed)).toEqual(resolveMarkerColor('pin', undefined, original));
  expect(resolveMarkerColor('pin', '#123456', renamed)).toBe('#123456');
  expect((await readFactions()).find(faction => faction.id === id)?.memberIds).toEqual([3, 4]);
  await changeFactionMembers(1, id, [3], false);
  expect((await readFactions()).find(faction => faction.id === second)?.memberIds).toEqual([3]);
  const markdown = codexToMarkdown(await db.codex.where('projectId').equals(1).toArray());
  expect(markdown).toContain('Anggota dari: Faksi Utara, Faksi Selatan, Balai Penyihir');
  expect(markdown).toContain('penguasa');
  expect(markdown).not.toMatch(/faksi:[0-9a-f-]{36}/i);
  expect((await db.codex.get(5))?.tags).toEqual([]);
});

it('restores an earlier backup and remaps referenced Codex entries with faction membership and layout', async () => {
  const old = await backupService.collectAllData();
  await backupService.restoreData(old);
  expect((await readFactions()).map(faction => faction.memberIds)).toEqual([[3], [3]]);
  const existing = await createFaction(1, { entryId: 6 });
  expect(await createFaction(1, { entryId: 6 })).toBe(existing);
  const newId = await createFaction(1, { name: 'Kerajaan Merah' });
  await changeFactionMembers(1, newId, [3], true);
  const { projectId } = await backupService.importProjectData(await backupService.collectProjectData(1));
  const factions = await readFactions(projectId);
  const entries = await db.codex.where('projectId').equals(projectId).toArray();
  const amara = entries.find(entry => entry.name === 'Amara');
  const north = factions.find(faction => faction.name === 'Faksi Utara')!;
  const hall = factions.find(faction => faction.name === 'Balai Penyihir')!;
  expect(north.id).not.toBe(1);
  expect(north).toMatchObject({ memberIds: [amara?.id], board: { x: 10, y: 20 } });
  expect(factions.find(faction => faction.name === 'Kerajaan Merah')?.memberIds).toEqual([amara?.id]);
  const relationships = await db.relationships.where('projectId').equals(projectId).toArray();
  expect(aggregateFactionRelations(factions, relationships).pairs[0].declared).toEqual([
    expect.objectContaining({ sourceId: hall.id, targetId: north.id, type: 'Ally' }),
  ]);
  const map = await db.maps.where('projectId').equals(projectId).first();
  expect(await db.mapMarkers.where('projectId').equals(projectId).first())
    .toMatchObject({ mapId: map?.id, codexId: hall.id, geometry: { x: 0.4, y: 0.5 } });
  expect(await db.timeline.where('projectId').equals(projectId).first()).toMatchObject({ characterIds: [amara?.id] });
  expect(await db.plotPromises.where('projectId').equals(projectId).first()).toMatchObject({ codexId: hall.id, payoffCodexId: north.id });
  expect(await db.chatSessions.where('projectId').equals(projectId).first()).toMatchObject({ workshopKey: `entry:${hall.id}` });
  await deactivateFaction(projectId, hall.id);
  expect((await readFactions(projectId)).some(faction => faction.id === hall.id)).toBe(false);
  expect(await db.codex.get(hall.id)).toMatchObject({ description: 'Tempat mereka berkumpul.', category: 'location' });
  expect(await db.relationships.get(relationships[0].id!)).toEqual(relationships[0]);
});

it('activates a faction from the bundled Lonceng Ketiga v11 backup without changing its existing Atlas links', async () => {
  const file = await readFile(new URL('../../contoh-proyek/Lonceng-Ketiga.json', import.meta.url), 'utf8');
  const { projectId } = await backupService.importProjectData(JSON.parse(file));
  const markers = await db.mapMarkers.where('projectId').equals(projectId).toArray();
  const entries = await db.codex.where('projectId').equals(projectId).toArray();
  const harbour = entries.find(entry => entry.name === 'Dermaga Garam')!;
  const nara = entries.find(entry => entry.name === 'Nara')!;
  expect(await readFactions(projectId)).toEqual([]);
  expect(markers.some(marker => marker.codexId === harbour.id)).toBe(true);
  expect(await createFaction(projectId, { entryId: harbour.id! })).toBe(harbour.id);
  await changeFactionMembers(projectId, harbour.id!, [nara.id!], true);
  expect(await readFactions(projectId)).toEqual([expect.objectContaining({ id: harbour.id, memberIds: [nara.id!] })]);
  expect(await db.mapMarkers.where('projectId').equals(projectId).toArray()).toEqual(markers);
});
