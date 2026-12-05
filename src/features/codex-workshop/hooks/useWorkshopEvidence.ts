import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { db } from '@/src/db';
import { useChapterList } from '@/src/hooks/useChapterQueries';
import { formatRelationshipLine } from '@/src/lib/loreFormat';
import { getCodexRegex } from '@/src/lib/utils';
import {
  MAX_WORKSHOP_SOURCES, type WorkshopCharacter, type WorkshopEvidenceChapter, type WorkshopEvidenceExcerpt,
} from '@/src/lib/workshopSources';
import { scanWorkshopSources } from '@/src/lib/workshopSourcesClient';
import { createWorkshopCharacterMatcher } from '@/src/lib/workshopRelationships';
import { isWorkshopRelationshipQuestion, selectWorkshopEvidence } from '@/src/lib/workshopSourcesSelection';
import { readChapter, readProjectChapters } from '@/src/services/chapterQueries';

export function useWorkshopEvidence({ projectId, entryId, question, browseOnly = false }: {
  projectId: number;
  entryId: number | undefined;
  question: string;
  browseOnly?: boolean;
}) {
  const { activeChapterId } = useNavigation();
  const chapterList = useChapterList(entryId === undefined ? undefined : projectId);
  const scope = `${projectId}:${entryId}`;
  const result = useLiveQuery(async () => {
    if (entryId === undefined) return { scope, context: null };
    if (browseOnly) {
      const entry = await db.codex.get(entryId);
      if (entry?.projectId !== projectId) return { scope, context: null };
      return { scope, context: {
        profile: { name: entry.name, aliases: entry.aliases ?? [], description: '', category: entry.category },
        characters: [], recorded: [],
      } };
    }
    const entries = await db.codex.where('projectId').equals(projectId).toArray();
    const byId = new Map(entries.map(row => [row.id, row]));
    const entry = byId.get(entryId);
    if (!entry) return { scope, context: null };
    const edges = (await db.relationships.where('projectId').equals(projectId).toArray())
      .filter(edge => edge.sourceId === entryId || edge.targetId === entryId);
    const recorded = edges.flatMap(edge => {
      const source = byId.get(edge.sourceId);
      const target = byId.get(edge.targetId);
      if (!source || !target) return [];
      const other = edge.sourceId === entryId ? target : source;
      const line = formatRelationshipLine(edge, source.name, target.name);
      return [{ line, names: [other.name, ...(other.aliases ?? [])] }];
    });
    return { scope, context: {
      profile: {
        name: entry.name, category: entry.category, aliases: entry.aliases ?? [], description: entry.description?.slice(0, 6000) ?? '',
      },
      characters: entries.flatMap(row => row.id !== undefined && row.id !== entryId && row.category === 'character'
        ? [{ id: row.id, name: row.name, aliases: row.aliases ?? [] }] : []),
      recorded,
    } };
  }, [entryId, projectId, scope, browseOnly]);
  const context = result?.scope === scope ? result.context : undefined;

  const namesKey = context ? JSON.stringify([context.profile.name, ...context.profile.aliases]) : '';
  const names = useMemo<string[]>(() => namesKey ? JSON.parse(namesKey) : [], [namesKey]);
  const charactersKey = useMemo(() => JSON.stringify(context?.characters ?? []), [context?.characters]);
  const characters = useMemo<WorkshopCharacter[]>(() => JSON.parse(charactersKey), [charactersKey]);
  const matchQuestionCharacters = useMemo(() => createWorkshopCharacterMatcher(names, characters), [names, characters]);
  const relationshipQuestion = isWorkshopRelationshipQuestion(question);
  const relationships = useMemo(() => {
    const records = context?.recorded ?? [];
    const ordered = relationshipQuestion ? records.map(row => ({
      row, named: row.names.some(name => name.trim() && getCodexRegex(name).test(question)),
    })).sort((a, b) => Number(b.named) - Number(a.named)).map(item => item.row) : records;
    const lines = [];
    let length = 0;
    for (const { line } of ordered) {
      if (length + line.length > 3000) {
        if (length === 0) lines.push(line.slice(0, 2900));
        lines.push('… Daftar relasi dalam konteks ini dibatasi.');
        break;
      }
      lines.push(line);
      length += line.length + 1;
    }
    return lines.join('\n');
  }, [context?.recorded, relationshipQuestion, question]);
  const chapterRevisions = useMemo(() => new Map(chapterList?.map(({ id, lastModified, title }) =>
    [id, JSON.stringify([lastModified, title])])), [chapterList]);
  const chapterKey = chapterList && JSON.stringify([...chapterRevisions]);
  const [scanRun, setScanRun] = useState(0);
  const [scan, setScan] = useState<{ key: string; chapters: WorkshopEvidenceChapter[]; failed: boolean }>();
  const scanKey = useMemo(() => JSON.stringify([scope, namesKey, charactersKey, chapterKey, scanRun]),
    [scope, namesKey, charactersKey, chapterKey, scanRun]);
  const [choice, setChoice] = useState<{
    scope: string;
    manual: (WorkshopEvidenceExcerpt & { revision: string })[];
    restriction?: number[];
  }>();
  const manual = choice?.scope === scope ? choice.manual : undefined;
  const restriction = choice?.scope === scope ? choice.restriction : undefined;

  useEffect(() => {
    if (!names.length || chapterKey === undefined) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const rows = await readProjectChapters(projectId, 'manuscript');
        const chapters = await scanWorkshopSources({
          names, characters,
          chapters: rows.flatMap(({ id, title, content }) => id === undefined ? [] : [{ id, title, content }]),
          evidence: { mode: 'mentions' },
        }, controller.signal);
        if (!controller.signal.aborted) setScan({ key: scanKey, chapters, failed: false });
      } catch {
        if (!controller.signal.aborted) setScan({ key: scanKey, chapters: [], failed: true });
      }
    };
    void load();
    return () => controller.abort();
  }, [names, characters, projectId, scanKey, chapterKey]);

  const [manualSearch, setManualSearch] = useState<{ scope: string; chapterId: number; search: string }>();
  const [manualResults, setManualResults] = useState<{
    request: NonNullable<typeof manualSearch>;
    revision: string | undefined;
    sources: WorkshopEvidenceExcerpt[];
    failed: boolean;
  }>();
  const manualRequest = manualSearch?.scope === scope ? manualSearch : undefined;
  const manualRevision = manualRequest && chapterRevisions.get(manualRequest.chapterId);
  useEffect(() => {
    if (entryId === undefined || !manualRequest) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const { chapterId, search } = manualRequest;
        const row = await readChapter(chapterId);
        if (!row || row.projectId !== projectId) throw new Error('Bab rujukan tidak tersedia.');
        const [chapter] = await scanWorkshopSources({
          names, characters,
          chapters: [{ id: chapterId, title: row.title, content: row.content }],
          evidence: { mode: 'search', search },
        }, controller.signal);
        if (!controller.signal.aborted) setManualResults({ request: manualRequest, revision: manualRevision, sources: chapter?.sources ?? [], failed: false });
      } catch {
        if (!controller.signal.aborted) setManualResults({ request: manualRequest, revision: manualRevision, sources: [], failed: true });
      }
    };
    const timer = window.setTimeout(() => void load(), manualRequest.search ? 180 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [entryId, manualRequest, manualRevision, names, characters, projectId]);

  const scanned = scan?.key === scanKey ? scan : undefined;
  const status = entryId === undefined ? 'disabled' : context === null ? 'missing' :
    !scanned ? 'scanning' : scanned.failed ? 'error' : 'ready';
  const candidates = useMemo(() => (scanned?.chapters ?? []).filter(chapter =>
    chapterRevisions.has(chapter.chapterId)), [scanned, chapterRevisions]);
  const availableManual = useMemo(() => (manual ?? []).filter(source =>
    chapterRevisions.get(source.chapterId) === source.revision), [manual, chapterRevisions]);
  const selected = useMemo(() => browseOnly ? [] :
    selectWorkshopEvidence(candidates, availableManual, restriction, activeChapterId, question, names, characters, matchQuestionCharacters),
  [browseOnly, candidates, availableManual, restriction, activeChapterId, question, names, characters, matchQuestionCharacters]);
  const readyManual = manualResults?.request === manualRequest && manualResults?.revision === manualRevision ? manualResults : undefined;
  const matchedChapters = candidates.length;
  const canAddManual = (chapterId: number) => availableManual.some(source => source.chapterId === chapterId) ||
    availableManual.length < MAX_WORKSHOP_SOURCES;
  const pinSource = (source: WorkshopEvidenceExcerpt, revision: string | undefined) => {
    if (revision === undefined || chapterRevisions.get(source.chapterId) !== revision || !canAddManual(source.chapterId)) return false;
    setChoice({
      scope,
      manual: [...availableManual.filter(item => item.chapterId !== source.chapterId), { ...source, revision }],
      restriction: restriction && [...new Set([...restriction, source.chapterId])],
    });
    return true;
  };
  const sourceChapters = useMemo(() => {
    const chapters = new Map(candidates.map(({ chapterId, title, mentions }) => [chapterId, { chapterId, title, mentions }]));
    for (const { chapterId, title } of availableManual) {
      if (!chapters.has(chapterId)) chapters.set(chapterId, { chapterId, title, mentions: 0 });
    }
    return [...chapters.values()];
  }, [availableManual, candidates]);
  const previews = useMemo(() => selected.map(source => {
    const chapter = candidates.find(chapter => chapter.chapterId === source.chapterId);
    const highlights = [source.summary, ...(chapter?.sources.map(item => item.summary) ?? [])];
    return { source, highlights: [...new Set(highlights)].slice(0, 3), manual: availableManual.some(item => item.id === source.id) };
  }), [selected, candidates, availableManual]);
  const sceneLeads = useMemo(() => relationshipQuestion ? selected.flatMap(source => {
    if (!source.counterparts?.length) return [];
    const matches = matchQuestionCharacters(source.text);
    const identities = source.counterparts.map(person => {
      const hit = matches.find(match => match.id === person.id);
      const literal = hit && source.text.slice(hit.start, hit.end);
      const name = literal && literal.toLowerCase() !== person.name.toLowerCase()
        ? `${person.name} (disebut “${literal}”)` : person.name;
      return (person.relationshipSignal ?? source.relationshipSignal) === 'co-mention'
        ? `${name} (hanya kedekatan penyebutan yang terdeteksi)` : name;
    });
    return [`${source.title} — ${identities.join(', ')}`];
  }) : [], [selected, relationshipQuestion, matchQuestionCharacters]);

  return {
    status,
    isScanning: status === 'scanning',
    profile: context?.profile,
    relationships,
    relationshipQuestion,
    sceneLeads,
    sources: selected,
    previews,
    candidates,
    matchedChapters,
    sourceChapters,
    chapterList: chapterList ?? [],
    restriction,
    setRestriction: (ids: number[] | undefined) => setChoice({ scope, manual: availableManual, restriction: ids }),
    rescan: () => setScanRun(run => run + 1),
    manualChapterId: manualRequest?.chapterId,
    manualQuery: manualRequest?.search ?? '',
    setManualSearch: (chapterId: number, search: string) => setManualSearch({ scope, chapterId, search }),
    manualSources: readyManual?.sources ?? [],
    manualFailed: readyManual?.failed ?? false,
    isSearchingManual: !!manualRequest && !readyManual,
    canAddManual,
    addManual: (source: WorkshopEvidenceExcerpt) =>
      !!readyManual?.sources.includes(source) && pinSource(source, readyManual.revision),
    pinOccurrence: (source: WorkshopEvidenceExcerpt) =>
      status === 'ready' && candidates.some(chapter => chapter.chapterId === source.chapterId && chapter.sources.includes(source)) &&
      pinSource(source, chapterRevisions.get(source.chapterId)),
    removeManual: (chapterId: number) => setChoice({
      scope, manual: availableManual.filter(item => item.chapterId !== chapterId), restriction,
    }),
  };
}
