import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/src/db';
import { useCodexCategories } from '@/src/features/codex/hooks/useCodexCategories';
import { ChapterCodexEntryDetails } from '@/src/features/editor/components/ChapterCodexEntryDetails';
import { findCodexResults } from '@/src/lib/globalSearch';
import { getCategoryLabel } from '@/src/lib/codexCategories';

const action = 'rounded px-2 py-1.5 text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300';
const control = 'mt-1 block w-full rounded-md border border-slate-300 bg-transparent p-2 dark:border-slate-600 dark:bg-slate-900';

export function NovelCodexReference({ projectId, onBack, onResume }: {
  projectId: number;
  onBack: () => void;
  onResume: () => void;
}) {
  const sources = useLiveQuery(() => db.projects.filter(project => project.id !== projectId).sortBy('name'), [projectId]);
  const [choice, setChoice] = useState<number>();
  const source = choice === undefined && sources?.length === 1 ? sources[0] : sources?.find(project => project.id === choice);

  return (
    <section aria-label="Referensi Codex" className="min-h-0 flex-1 overflow-y-auto p-4 text-sm">
      <div className="mb-3 flex flex-wrap justify-between gap-1">
        <button type="button" className={action} onClick={onBack}>Codex bab ini</button>
        <button type="button" className={action} onClick={onResume}>Kembali menulis</button>
      </div>
      <h2 className="mb-3 text-base font-semibold">Codex novel lain</h2>
      {!sources ? <p role="status">Memuat novel…</p> : sources.length === 0 ? <p>Belum ada novel lain di ruang kerja ini.</p> : (
        <label className="block">Novel sumber
          <select className={control} value={source?.id ?? ''} onChange={event => setChoice(Number(event.target.value))}>
            <option value="" disabled>Pilih novel</option>
            {sources.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>
      )}
      {source?.id !== undefined && <SourceEntries key={source.id} projectId={source.id} />}
    </section>
  );
}

function SourceEntries({ projectId }: { projectId: number }) {
  const entries = useLiveQuery(() => db.codex.where('projectId').equals(projectId).filter(entry => !entry.hidden).toArray(), [projectId]);
  const { categories } = useCodexCategories(projectId);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number>();
  const [limit, setLimit] = useState(25);
  const results = useMemo(() => findCodexResults(entries ?? [], query.trim()), [entries, query]);
  const selected = entries?.find(entry => entry.id === selectedId);

  if (selected) return (
    <div className="mt-3">
      <button type="button" className={action} onClick={() => setSelectedId(undefined)}>Kembali ke hasil</button>
      <h3 className="my-3 break-words text-lg font-semibold">{selected.name}</h3>
      <ChapterCodexEntryDetails key={selected.id} entry={selected} entries={entries ?? []} categories={categories} referenceOnly />
    </div>
  );

  return (
    <div className="mt-3 space-y-3">
      <label className="block">Cari entri
        <input type="search" className={control} value={query} placeholder="Nama, alias, atau deskripsi" onChange={event => {
          setQuery(event.target.value);
          setLimit(25);
        }} />
      </label>
      {query.trim() && (!entries ? <p role="status">Memuat Codex…</p> : !results.length ? <p role="status">Entri tidak ditemukan.</p> : (
        <ul className="space-y-2">
          {results.slice(0, limit).map(({ entry, id }) => (
            <li key={id}>
              <button type="button" className="w-full rounded-md border border-slate-200 p-2 text-left hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800" onClick={() => setSelectedId(id)}>
                <span className="block break-words font-semibold">{entry.name}</span>
                <span className="text-xs">{getCategoryLabel(entry.category, categories)}</span>
                <span className="line-clamp-2 break-words">{entry.description}</span>
              </button>
            </li>
          ))}
        </ul>
      ))}
      {results.length > limit && <button type="button" className={action} onClick={() => setLimit(limit + 25)}>Tampilkan lagi</button>}
    </div>
  );
}
