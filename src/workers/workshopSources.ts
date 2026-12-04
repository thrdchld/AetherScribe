import { getCodexRegex } from '@/src/lib/utils';
import { normalizeChapterSearchBlock } from '@/src/lib/globalSearch';
import { createWorkshopCharacterMatcher } from '@/src/lib/workshopRelationships';
import {
  MAX_WORKSHOP_EXCERPT, MAX_WORKSHOP_SOURCES, type WorkshopChapterSources, type WorkshopCharacter,
  type WorkshopEvidenceChapter, type WorkshopEvidenceExcerpt, type WorkshopEvidenceRequest, type WorkshopScanRequest,
} from '@/src/lib/workshopSources';
import { getSearchableHtmlBlocks } from '@/src/workers/chapterSearch';

export function collectWorkshopSources({ chapters, names, manual }: WorkshopScanRequest): WorkshopChapterSources[] {
  const patterns = [...new Set(names.map(name => name.trim().toLowerCase()).filter(Boolean))].map(name => getCodexRegex(name));
  return chapters.flatMap(({ id, title: chapterTitle, content }) => {
    const title = chapterTitle.trim() || 'Bab tanpa judul';
    const blocks = getSearchableHtmlBlocks(content);
    if (manual) {
      const text = normalizeChapterSearchBlock(manual.text);
      if (id !== manual.chapterId || !text || text.length > MAX_WORKSHOP_EXCERPT || !blocks.join(' ').includes(text)) return [];
      return [{ chapterId: id, title, mentions: 0, sources: [{ id: `${id}-manual`, chapterId: id, title, text }] }];
    }

    const sources: WorkshopChapterSources['sources'] = [];
    let mentions = 0;
    const text = blocks.join(' ');
    const positions = [...new Set(patterns.flatMap(pattern => Array.from(text.matchAll(pattern), match => match.index)))].sort((a, b) => a - b);
    let previousEnd = 0;
    for (const position of positions) {
      mentions++;
      if (sources.length >= 6 || (sources.length && position < previousEnd - 100)) continue;
      const start = Math.max(0, position - 250);
      const end = start + MAX_WORKSHOP_EXCERPT;
      const excerpt = text.slice(start, end).trim();
      sources.push({ id: `${id}-${position}`, chapterId: id, title, text: excerpt });
      previousEnd = end;
    }
    return mentions ? [{ chapterId: id, title, mentions, sources }] : [];
  });
}

const MAX_CHAPTER_CANDIDATES = 12;
const MAX_SUMMARY_LENGTH = 240;
const INTERACTION_ACTION = [
  'berbisik', 'berbincang', 'berbicara', 'berdebat', 'berdamai', 'berjanji', 'berkelahi', 'berpelukan',
  'bersalaman', 'bertanya', 'bertengkar', 'dijawab', 'memanggil', 'memarahi', 'membalas', 'membantu',
  'membela', 'membisikkan', 'membohongi', 'membujuk', 'memeluk', 'memerintah', 'meminta', 'memohon',
  'mempercayai', 'memperingatkan', 'mencium', 'mendekap', 'mendesak', 'mendukung', 'menegur',
  'menemani', 'menerimanya', 'mengajak', 'mengancam', 'mengantarkan', 'menggandeng', 'menggoda',
  'menghalangi', 'menghampiri', 'menghibur', 'mengkhianati', 'mengolok', 'menjemput', 'menolong',
  'menuduh', 'menyambut', 'menyanggah', 'menyapa', 'menyela', 'menyerahkan', 'menyerang', 'menyuruh',
  'menyelamatkan', 'menatap', 'menjawab', 'menolak', 'memaafkan', 'merangkul', 'merawat', 'saling',
  'jawab', 'sahut', 'serunya', 'tanyanya', 'ujarnya', 'usulnya', 'asked', 'answered', 'argued', 'betrayed',
  'embraced', 'greeted', 'handed', 'helped', 'hugged', 'replied', 'rescued', 'supported', 'thanked',
  'threatened', 'warned', 'whispered',
].join('|');
const INTERACTION_CUE = new RegExp(`\\b(?:${INTERACTION_ACTION})(?:nya|ku|mu|lah|kah|pun|toh)?\\b|["”’]\\s*(?:kata|ucap|ujar|bisik|seru|tanya|said)\\b`, 'iu');

function excerptAround(text: string, start: number, matchLength: number, limit: number) {
  const left = Math.max(0, start - Math.floor(limit / 4));
  const end = Math.min(text.length, Math.max(left + limit, start + matchLength));
  const from = Math.max(0, end - limit);
  const bounded = text.slice(from, end);
  const cleanStart = from && !/\s/u.test(text[from - 1]) ? bounded.indexOf(' ') : -1;
  const cleanEnd = end < text.length && !/\s/u.test(text[end]) ? bounded.lastIndexOf(' ') : -1;
  const first = cleanStart >= 0 && from + cleanStart < start ? cleanStart + 1 : 0;
  const last = cleanEnd >= first && from + cleanEnd >= start + matchLength ? cleanEnd : bounded.length;
  const slice = bounded.slice(first, last);
  const trimmed = slice.trimStart();
  return { text: trimmed.trimEnd(), start: from + first + slice.length - trimmed.length };
}

function getEvidenceExcerpt(
  text: string, chapterId: number, title: string, id: string, position: number, matchLength: number, hasMention: boolean,
): WorkshopEvidenceExcerpt {
  const excerpt = excerptAround(text, position, matchLength, MAX_WORKSHOP_EXCERPT);
  const localStart = Math.max(0, position - excerpt.start);
  // Select the source sentence containing the hit (or the opening sentence for a manual pick).
  const before = excerpt.text.slice(0, localStart);
  const sentenceStart = before.search(/[^.!?…]+$/u);
  const end = excerpt.text.slice(localStart + matchLength).search(/[.!?…](?=\s|$)/u);
  const sentence = excerpt.text.slice(Math.max(0, sentenceStart), end < 0 ? undefined : localStart + matchLength + end + 1).trim();
  const summary = sentence && sentence.length <= MAX_SUMMARY_LENGTH
    ? sentence
    : excerptAround(excerpt.text, localStart, matchLength, MAX_SUMMARY_LENGTH).text;
  return { id, chapterId, title, text: excerpt.text, summary, hasMention };
}

type CharacterMatch = ReturnType<ReturnType<typeof createWorkshopCharacterMatcher>>[number];

interface RelationshipCandidate {
  firstBlock: number;
  lastBlock: number;
  start: number;
  end: number;
  signal: NonNullable<WorkshopEvidenceExcerpt['relationshipSignal']>;
}

function collectRelationshipSources(
  blocks: readonly string[], breaks: ReadonlySet<number>, chapterId: number, title: string,
  match: ReturnType<typeof createWorkshopCharacterMatcher>, characters: ReadonlyMap<number, WorkshopCharacter>,
): WorkshopEvidenceExcerpt[] {
  const matchesByBlock = blocks.map(match);
  const subjectsByBlock = matchesByBlock.map(hits => hits.filter(hit => hit.id === null));
  const byCounterpart = new Map<number, { interaction: RelationshipCandidate[]; 'co-mention': RelationshipCandidate[] }>();

  for (const index of blocks.keys()) {
    const subjects = subjectsByBlock[index];
    let nextSubject = 0;
    for (const hit of matchesByBlock[index]) {
      if (hit.id === null) continue;
      while (nextSubject < subjects.length && subjects[nextSubject].start < hit.start) nextSubject++;
      const previous = subjects[nextSubject - 1] ?? (!breaks.has(index) ? subjectsByBlock[index - 1]?.at(-1) : undefined);
      const next = subjects[nextSubject] ?? (!breaks.has(index + 1) ? subjectsByBlock[index + 1]?.[0] : undefined);
      const pairs: [CharacterMatch, number][] = [];
      if (previous) pairs.push([previous, subjects[nextSubject - 1] ? index : index - 1]);
      if (next) pairs.push([next, subjects[nextSubject] ? index : index + 1]);

      const pairsForHit: RelationshipCandidate[] = [];
      for (const [subject, subjectBlock] of pairs) {
        const firstBlock = Math.min(subjectBlock, index);
        const lastBlock = Math.max(subjectBlock, index);
        const firstText = blocks[firstBlock];
        const start = firstBlock === lastBlock ? Math.min(subject.start, hit.start) :
          firstBlock === index ? hit.start : subject.start;
        const lastHit = lastBlock === index ? hit : subject;
        const lastTextEnd = firstBlock === lastBlock ? Math.max(subject.end, hit.end) : lastHit.end;
        const joinedOffset = firstBlock === lastBlock ? 0 : firstText.length + 2;
        const end = joinedOffset + lastTextEnd;
        if (end - start > MAX_WORKSHOP_EXCERPT) continue;

        // Examine only the sentences around the two mentions. Nearby names
        // still count as leads when the text offers no interaction cue.
        const lastText = blocks[lastBlock];
        const focusStart = firstBlock === lastBlock ? start : lastHit.start;
        const before = lastText.slice(Math.max(0, focusStart - 100), focusStart).split(/[.!?…]/u).at(-1) ?? '';
        const after = lastText.slice(lastTextEnd, lastTextEnd + 100).split(/[.!?…]/u)[0];
        // In adjacent paragraphs, the second paragraph should contribute a
        // cue. A response in the first alone often belongs to an earlier beat.
        const focus = `${before}${lastText.slice(focusStart, lastTextEnd)}${after}`;
        const signal = INTERACTION_CUE.test(focus) ? 'interaction' : 'co-mention';
        pairsForHit.push({ firstBlock, lastBlock, start, end, signal });
      }
      const candidates = byCounterpart.get(hit.id) ?? { interaction: [], 'co-mention': [] };
      const hasInteraction = pairsForHit.some(pair => pair.signal === 'interaction');
      for (const pair of pairsForHit) {
        if (!hasInteraction || pair.signal === 'interaction') candidates[pair.signal].push(pair);
      }
      byCounterpart.set(hit.id, candidates);
    }
  }

  const sources = new Map<string, WorkshopEvidenceExcerpt>();
  for (const [id, candidates] of byCounterpart) {
    const character = characters.get(id);
    if (!character) continue;
    const selected = sampleCandidates(candidates.interaction, MAX_WORKSHOP_SOURCES);
    selected.push(...sampleCandidates(candidates['co-mention'], Math.max(1, MAX_WORKSHOP_SOURCES - selected.length)));
    const seen = new Set<string>();
    for (const { firstBlock, lastBlock, start, end, signal } of selected) {
      const text = firstBlock === lastBlock ? blocks[firstBlock] : `${blocks[firstBlock]}\n\n${blocks[lastBlock]}`;
      const source = getEvidenceExcerpt(text, chapterId, title,
        `${chapterId}-relationship-${id}-${firstBlock}-${lastBlock}-${start}-${end}`, start, end - start, true);
      const key = `${firstBlock}:${lastBlock}:${source.text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const existing = sources.get(key);
      const strongest = existing?.relationshipSignal === 'interaction' ? existing : { ...source, relationshipSignal: signal };
      sources.set(key, { ...strongest, counterparts: [...(existing?.counterparts ?? []), { ...character, relationshipSignal: signal }] });
    }
  }
  return [...sources.values()];
}

function sampleCandidates<T>(candidates: T[], limit: number): T[] {
  if (candidates.length <= limit) return [...candidates];
  if (limit === 1) return [candidates[0]];
  return Array.from({ length: limit }, (_, index) =>
    candidates[Math.round(index * (candidates.length - 1) / (limit - 1))]);
}

export function collectWorkshopEvidence({ chapters, names, characters = [], evidence }: WorkshopEvidenceRequest): WorkshopEvidenceChapter[] {
  const normalizedNames = [...new Set(names.map(name => normalizeChapterSearchBlock(name).toLowerCase()).filter(Boolean))];
  const patterns = normalizedNames.map(name => getCodexRegex(name));
  const query = evidence.mode === 'search' ? normalizeChapterSearchBlock(evidence.search).toLowerCase() : '';
  const characterMap = new Map(characters.map(character => [character.id, character]));
  const matcher = evidence.mode === 'mentions' && characters.length ? createWorkshopCharacterMatcher(names, characters) : undefined;
  return chapters.flatMap(({ id, title: chapterTitle, content }) => {
    const title = chapterTitle.trim() || 'Bab tanpa judul';
    const breaks = new Set<number>();
    const blocks = getSearchableHtmlBlocks(content, matcher ? index => breaks.add(index) : undefined);
    const sources: WorkshopEvidenceExcerpt[] = [];
    let mentions = 0;

    if (evidence.mode === 'search') {
      // Permit selecting text without a literal name. Search all blocks before applying the result cap.
      for (const [index, block] of blocks.entries()) {
        if (sources.length >= MAX_CHAPTER_CANDIDATES) break;
        const position = query ? block.toLowerCase().indexOf(query) : 0;
        if (position < 0) continue;
        const source = getEvidenceExcerpt(block, id, title, `${id}-passage-${index}-${position}`, position, query.length, false);
        sources.push({ ...source, hasMention: patterns.some(pattern => source.text.search(pattern) >= 0) });
      }
      return sources.length ? [{ chapterId: id, title, mentions, sources }] : [];
    }

    const occurrences: { index: number; position: number; matchLength: number }[] = [];
    for (const [index, block] of blocks.entries()) {
      const matches = new Map<number, number>();
      for (const pattern of patterns) {
        for (const match of block.matchAll(pattern)) {
          matches.set(match.index, Math.max(matches.get(match.index) ?? 0, match[0].length));
        }
      }
      mentions += matches.size;
      let previousPosition = -MAX_WORKSHOP_EXCERPT;
      for (const [position, matchLength] of [...matches].sort((a, b) => a[0] - b[0])) {
        if (position - previousPosition < MAX_WORKSHOP_EXCERPT * 0.7) continue;
        previousPosition = position;
        occurrences.push({ index, position, matchLength });
      }
    }

    if (occurrences.length) {
      const candidates = sampleCandidates(occurrences, MAX_CHAPTER_CANDIDATES);
      const relationshipSources = matcher ? collectRelationshipSources(blocks, breaks, id, title, matcher, characterMap) : undefined;
      return [{ chapterId: id, title, mentions, sources: candidates.map(({ index, position, matchLength }) =>
        getEvidenceExcerpt(blocks[index], id, title, `${id}-mention-${index}-${position}`, position, matchLength, true)),
        ...(relationshipSources?.length ? { relationshipSources } : {}),
      }];
    }
    return [];
  });
}
