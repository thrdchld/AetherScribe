import { describe, it, expect } from 'vitest';
import {
  buildFactions, aggregateFactionRelations, factionPairSentiment, pairKey,
  buildFactionBoard, fallbackSlot,
} from '@/src/lib/factions';
import type { CodexEntry, Relationship } from '@/src/types';

const entry = (id: number, name: string, extra: Partial<CodexEntry> = {}): CodexEntry => ({
  id, projectId: 1, name, aliases: [], category: 'character', description: '', tags: [], ...extra,
});

const rel = (id: number, sourceId: number, targetId: number, type = 'Enemy'): Relationship =>
  ({ id, projectId: 1, sourceId, targetId, type });

// Skenario dasar: dua faksi (entri 100/200), anggota via tag.
const scenario = () => {
  const entries: CodexEntry[] = [
    entry(100, 'Kerajaan Merah', { factionTag: 'Merah' }),
    entry(200, 'Kerajaan Biru', { factionTag: 'Biru' }),
    entry(1, 'Arin', { tags: ['Merah'] }),
    entry(2, 'Bael', { tags: ['Merah'] }),
    entry(3, 'Cora', { tags: ['Merah'] }),
    entry(4, 'Dain', { tags: ['Biru'] }),
    entry(5, 'Elle', { tags: ['Biru'] }),
    entry(9, 'Netral', { tags: [] }),
  ];
  return entries;
};

describe('buildFactions', () => {
  it('hanya entri ber-factionTag yang jadi faksi; anggota dari pencocokan tag', () => {
    const factions = buildFactions(scenario());
    expect(factions.map(f => f.name)).toEqual(['Kerajaan Biru', 'Kerajaan Merah']); // terurut nama
    const merah = factions.find(f => f.tag === 'Merah')!;
    expect(merah.memberIds).toEqual([1, 2, 3]);
    const biru = factions.find(f => f.tag === 'Biru')!;
    expect(biru.memberIds).toEqual([4, 5]);
  });

  it('mengabaikan factionTag kosong/spasi', () => {
    const factions = buildFactions([entry(1, 'X', { factionTag: '   ' }), entry(2, 'Y', { factionTag: '' })]);
    expect(factions).toHaveLength(0);
  });

  it('anggota lintas-kategori & satu entri bisa di banyak faksi', () => {
    const entries = [
      entry(100, 'Merah', { factionTag: 'Merah' }),
      entry(200, 'Biru', { factionTag: 'Biru' }),
      entry(1, 'Kota', { category: 'location', tags: ['Merah', 'Biru'] }),
    ];
    const factions = buildFactions(entries);
    expect(factions.find(f => f.tag === 'Merah')!.memberIds).toContain(1);
    expect(factions.find(f => f.tag === 'Biru')!.memberIds).toContain(1);
  });

  it('faksi tanpa anggota tetap valid', () => {
    const factions = buildFactions([entry(100, 'Kosong', { factionTag: 'Kosong' })]);
    expect(factions[0].memberIds).toEqual([]);
  });
});

describe('aggregateFactionRelations — derived (potret anggota)', () => {
  it('hanya menghitung relasi yang KEDUA ujungnya anggota faksi berbeda', () => {
    const factions = buildFactions(scenario());
    const rels = [
      rel(10, 1, 4, 'Enemy'),  // Merah↔Biru
      rel(11, 2, 5, 'Enemy'),  // Merah↔Biru
      rel(12, 3, 4, 'Enemy'),  // Merah↔Biru
      rel(13, 1, 9, 'Friend'), // Merah↔Netral (Netral bukan anggota) → diabaikan
    ];
    const { pairMap } = aggregateFactionRelations(factions, rels);
    const pair = pairMap.get(pairKey(100, 200))!;
    expect(pair.derived).toEqual({ Enemy: 3 });
  });

  it('relasi antar-anggota faksi SAMA masuk internal, bukan derived', () => {
    const factions = buildFactions(scenario());
    const rels = [rel(10, 1, 2, 'Friend')]; // Arin↔Bael, keduanya Merah
    const { pairMap, internal } = aggregateFactionRelations(factions, rels);
    expect(pairMap.get(pairKey(100, 200))).toBeUndefined();
    expect(internal.get(100)).toEqual({ Friend: 1 });
  });

  it('tidak ganda menghitung pasangan lintas untuk anggota multi-faksi', () => {
    // Entitas 1 anggota Merah & Biru; entitas 4 anggota Biru. Relasi 1↔4 tak boleh
    // menghitung pasangan (Merah,Biru) dua kali.
    const entries = [
      entry(100, 'Merah', { factionTag: 'Merah' }),
      entry(200, 'Biru', { factionTag: 'Biru' }),
      entry(1, 'Ganda', { tags: ['Merah', 'Biru'] }),
      entry(4, 'Dain', { tags: ['Biru'] }),
    ];
    const factions = buildFactions(entries);
    const relation = rel(10, 1, 4, 'Enemy');
    const { pairMap, internal, internalRelations } = aggregateFactionRelations(factions, [relation]);
    // 1∈{Merah,Biru}, 4∈{Biru}: irisan {Biru} → internal Biru; lintas (Merah,Biru) sekali.
    expect(internal.get(200)).toEqual({ Enemy: 1 });
    expect(pairMap.get(pairKey(100, 200))!.derived).toEqual({ Enemy: 1 });
    expect(internalRelations.get(200)).toEqual([relation]);
    expect(pairMap.get(pairKey(100, 200))!.memberRelations).toEqual([relation]);
  });
});

describe('aggregateFactionRelations — declared', () => {
  it('mengumpulkan relasi langsung antar entri faksi terpisah dari derived', () => {
    const factions = buildFactions(scenario());
    const rels = [
      rel(20, 100, 200, 'Ally'), // deklarasi Merah—Sekutu—Biru
      rel(10, 1, 4, 'Enemy'),    // anggota saling musuh
    ];
    const { pairMap } = aggregateFactionRelations(factions, rels);
    const pair = pairMap.get(pairKey(100, 200))!;
    expect(pair.declared.map(r => r.type)).toEqual(['Ally']);
    expect(pair.derived).toEqual({ Enemy: 1 });
  });
});

describe('factionPairSentiment', () => {
  it('deklarasi menang atas turunan (tanpa menghakimi)', () => {
    const factions = buildFactions(scenario());
    const { pairMap } = aggregateFactionRelations(factions, [
      rel(20, 100, 200, 'Ally'),
      rel(10, 1, 4, 'Enemy'),
      rel(11, 2, 5, 'Enemy'),
    ]);
    const s = factionPairSentiment(pairMap.get(pairKey(100, 200)));
    expect(s.source).toBe('declared');
    expect(s.type).toBe('Ally');
    expect(s.memberRelations).toBe(2); // potret tetap dihitung
  });

  it('tanpa deklarasi → pakai tipe turunan dominan', () => {
    const factions = buildFactions(scenario());
    const { pairMap } = aggregateFactionRelations(factions, [
      rel(10, 1, 4, 'Enemy'),
      rel(11, 2, 5, 'Enemy'),
      rel(12, 3, 4, 'Friend'),
    ]);
    const s = factionPairSentiment(pairMap.get(pairKey(100, 200)));
    expect(s.source).toBe('derived');
    expect(s.type).toBe('Enemy'); // 2 Enemy > 1 Friend
    expect(s.memberRelations).toBe(3);
  });

  it('pasangan tak ada → none', () => {
    expect(factionPairSentiment(undefined)).toEqual({ source: 'none', memberRelations: 0 });
  });
});

describe('buildFactions — factionBoard', () => {
  it('membawa posisi board yang valid; mengabaikan koordinat non-finite', () => {
    const factions = buildFactions([
      entry(100, 'A', { factionTag: 'A', factionBoard: { x: 10, y: 20 } }),
      entry(200, 'B', { factionTag: 'B', factionBoard: { x: NaN, y: 5 } as any }),
      entry(300, 'C', { factionTag: 'C' }),
    ]);
    expect(factions.find(f => f.tag === 'A')!.board).toEqual({ x: 10, y: 20 });
    expect(factions.find(f => f.tag === 'B')!.board).toBeUndefined();
    expect(factions.find(f => f.tag === 'C')!.board).toBeUndefined();
  });
});

describe('fallbackSlot', () => {
  it('deterministik & grid mendekati persegi (kolom = ceil√n)', () => {
    // 4 faksi → 2 kolom. Indeks 0..3 → (0,0)(1,0)(0,1)(1,1).
    expect(fallbackSlot(0, 4)).toEqual(fallbackSlot(0, 4)); // deterministik
    const s0 = fallbackSlot(0, 4), s1 = fallbackSlot(1, 4), s2 = fallbackSlot(2, 4);
    expect(s1.y).toBe(s0.y);   // baris sama
    expect(s1.x).toBeGreaterThan(s0.x);
    expect(s2.y).toBeGreaterThan(s0.y); // pindah baris
    expect(s2.x).toBe(s0.x);
  });
});

describe('buildFactionBoard', () => {
  it('node pakai board tersimpan (placed) atau slot fallback (tidak placed)', () => {
    const factions = buildFactions([
      entry(100, 'Alpha', { factionTag: 'Alpha', factionBoard: { x: 500, y: 300 } }),
      entry(200, 'Beta', { factionTag: 'Beta' }),
    ]);
    const rel0 = aggregateFactionRelations(factions, []);
    const { nodes } = buildFactionBoard(factions, rel0);
    const alpha = nodes.find(n => n.name === 'Alpha')!;
    const beta = nodes.find(n => n.name === 'Beta')!;
    expect(alpha.placed).toBe(true);
    expect(alpha.position).toEqual({ x: 500, y: 300 });
    expect(beta.placed).toBe(false);
    expect(beta.id).toBe('200');
    expect(beta.factionId).toBe(200);
  });

  it('satu edge per pasangan: solid=declared, putus-putus=derived; none dilewati', () => {
    const factions = buildFactions(scenario());
    const relData = aggregateFactionRelations(factions, [
      rel(20, 100, 200, 'Ally'),  // Merah—Biru declared
      rel(10, 1, 4, 'Enemy'),     // anggota Merah↔Biru → derived (tapi declared menang)
    ]);
    const { edges } = buildFactionBoard(factions, relData);
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({ id: '100-200', source: '100', target: '200', type: 'Ally', kind: 'declared' });
  });

  it('pasangan tanpa deklarasi tapi ada relasi anggota → edge derived', () => {
    const factions = buildFactions(scenario());
    const relData = aggregateFactionRelations(factions, [
      rel(10, 1, 4, 'Enemy'),
      rel(11, 2, 5, 'Enemy'),
    ]);
    const { edges } = buildFactionBoard(factions, relData);
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({ kind: 'derived', type: 'Enemy', memberRelations: 2 });
  });

  it('memilih relasi utama setelah memfilter deklarasi dan relasi anggota', () => {
    const factions = buildFactions(scenario());
    const relData = aggregateFactionRelations(factions, [
      rel(20, 100, 200, 'Ally'),
      rel(10, 1, 4, 'Enemy'),
      rel(11, 2, 5, 'Rival'),
    ]);
    const hiddenTypes = new Set(['Ally', 'Rival']);
    const filtered = buildFactionBoard(factions, relData, { hiddenTypes, showDerived: true });
    expect(filtered.nodes).toEqual(buildFactionBoard(factions, relData).nodes);
    expect(filtered.edges).toEqual([expect.objectContaining({ id: '100-200', kind: 'derived', type: 'Enemy', memberRelations: 1 })]);
    expect(buildFactionBoard(factions, relData, { hiddenTypes, showDerived: false }).edges).toEqual([]);
    expect(relData.pairs[0]).toMatchObject({ declared: [expect.objectContaining({ type: 'Ally' })], derived: { Enemy: 1, Rival: 1 } });
  });

  it('menyertakan kohesi internal per node & tanpa relasi → nol edge', () => {
    const factions = buildFactions(scenario());
    const relData = aggregateFactionRelations(factions, [rel(10, 1, 2, 'Friend')]); // Arin↔Bael (Merah)
    const { nodes, edges } = buildFactionBoard(factions, relData);
    expect(edges).toHaveLength(0);
    expect(nodes.find(n => n.factionId === 100)!.cohesion).toEqual({ Friend: 1 });
  });
});
