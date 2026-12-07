import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CodexDetailModal } from '@/src/features/codex/components/CodexDetailModal';
import { useLoreGraphWorker } from '@/src/features/codex/hooks/useLoreGraphWorker';
import { useChapterList } from '@/src/hooks/useChapterQueries';
import { db } from '@/src/db';
import type { CategoryDef } from '@/src/lib/codexCategories';
import { indexDetailChapters } from '@/src/lib/codexDetails';
import type { LoreGraph } from '@/src/lib/loreGraph';
import type { CodexEntry, Relationship } from '@/src/types';

const emptyBacklinks: LoreGraph['backlinks'] = new Map();

export function FactionCodexPreview({ entry, entries, relationships, categories, onClose, onOpenEntry, onOpenInCodex }: {
  entry: CodexEntry;
  entries: CodexEntry[];
  relationships: Relationship[];
  categories: CategoryDef[];
  onClose: () => void;
  onOpenEntry: (entry: CodexEntry) => void;
  onOpenInCodex: () => void;
}) {
  const projectId = entry.projectId;
  const chapters = useChapterList(projectId);
  const detailChapters = useMemo(() => indexDetailChapters(chapters ?? []), [chapters]);
  const promises = useLiveQuery(() => db.plotPromises.where('projectId').equals(projectId).toArray(), [projectId]);
  const signature = useMemo(() => JSON.stringify({
    entries: entries.map(item => [item.id, item.name, item.category, item.aliases, item.description, item.secret, item.hidden]),
    relationships: relationships.map(relation => [relation.sourceId, relation.targetId, relation.type]),
    promises: promises?.map(promise => [promise.id, promise.codexId, promise.payoffCodexId, promise.title]),
  }), [entries, relationships, promises]);
  const { data } = useLoreGraphWorker(entries, relationships, promises, signature);

  return (
    <CodexDetailModal entry={entry} entries={entries} relationships={relationships} promises={promises}
      categories={categories} projectId={projectId} detailChapters={detailChapters} backlinks={data?.backlinks ?? emptyBacklinks}
      closeLabel="Kembali ke faksi" referenceOnly onClose={onClose} onOpenEntry={onOpenEntry} onOpenInCodex={onOpenInCodex} />
  );
}
