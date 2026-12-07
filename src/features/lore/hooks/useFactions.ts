import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addRelationship, deleteRelationship } from '@/src/services/loreOperations';
import { updateCodexEntry } from '@/src/services/codexOperations';
import { db } from '@/src/db';
import type { CodexEntry } from '@/src/types';
import { useCodexCategories } from '@/src/features/codex/hooks/useCodexCategories';
import { buildFactions, aggregateFactionRelations } from '@/src/lib/factions';

export function useFactions(projectId: number) {
  const allEntries = useLiveQuery(
    () => db.codex.where('projectId').equals(projectId).toArray(),
    [projectId],
  );
  const relationships = useLiveQuery(
    () => db.relationships.where('projectId').equals(projectId).toArray(),
    [projectId],
  );
  const { categories } = useCodexCategories(projectId);

  const [requestedId, setSelectedId] = useState<number | null>(null);

  const factions = useMemo(() => buildFactions(allEntries ?? []), [allEntries]);
  const relData = useMemo(
    () => aggregateFactionRelations(factions, relationships ?? []),
    [factions, relationships],
  );

  const selected = factions.find(f => f.id === requestedId) ?? factions[0] ?? null;
  const selectedId = selected?.id ?? null;

  const entryById = useMemo(() => {
    const m = new Map<number, CodexEntry>();
    (allEntries ?? []).forEach(e => e.id != null && m.set(e.id, e));
    return m;
  }, [allEntries]);

  const nameOf = (id: number) => entryById.get(id)?.name ?? '(entri dihapus)';

  // Relasi DIDEKLARASIKAN antar dua entri faksi mana pun = tabel relationships biasa.
  const addRelationBetween = async (sourceFactionId: number, targetFactionId: number, type: string, description?: string) => {
    if (sourceFactionId === targetFactionId) return;
    await addRelationship({
      projectId,
      sourceId: sourceFactionId,
      targetId: targetFactionId,
      type,
      description: description?.trim() || undefined,
    });
  };
  const deleteRelation = async (id: number) => {
    await deleteRelationship(id);
  };

  // Papan Faksi: simpan posisi kartu (drag selesai) di entri faksi. Inert → tak sentuh KB.
  const setFactionBoard = async (factionId: number, pos: { x: number; y: number }) => {
    await updateCodexEntry(factionId, { factionBoard: { x: Math.round(pos.x), y: Math.round(pos.y) } });
  };

  return {
    loading: allEntries === undefined || relationships === undefined,
    categories,
    allEntries,
    relationships,
    factions,
    selected,
    selectedId,
    setSelectedId,
    nameOf,
    deleteRelation,
    // Papan Faksi (kanvas)
    relData,
    entryById,
    setFactionBoard,
    addRelationBetween,
  };
}
