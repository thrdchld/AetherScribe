import {
  MAX_WORKSHOP_SOURCES, type WorkshopCharacter, type WorkshopEvidenceChapter, type WorkshopEvidenceExcerpt,
} from '@/src/lib/workshopSources';
import { createWorkshopCharacterMatcher, isWorkshopRelationshipQuestion } from '@/src/lib/workshopRelationships';
import { getCodexRegex } from '@/src/lib/utils';

export { isWorkshopRelationshipQuestion } from '@/src/lib/workshopRelationships';

const COMMON_QUESTION_WORDS = new Set([
  'atau', 'bagai', 'bagaimana', 'dalam', 'dapat', 'dari', 'dengan', 'dimana', 'dimanakah', 'untuk', 'yang',
  'gimana', 'jelaskan', 'kapan', 'kenapa', 'mengenai', 'menurut', 'saja', 'secara', 'seperti', 'siapa', 'tentang',
  'could', 'explain', 'have', 'what', 'when', 'where', 'which', 'will', 'with', 'would', 'about',
]);

export function selectWorkshopEvidence(
  chapters: WorkshopEvidenceChapter[],
  manual: readonly WorkshopEvidenceExcerpt[],
  restriction: readonly number[] | undefined,
  activeChapterId: number | null,
  question: string,
  names: readonly string[],
  characters?: readonly WorkshopCharacter[],
  matchQuestionCharacters?: ReturnType<typeof createWorkshopCharacterMatcher>,
): WorkshopEvidenceExcerpt[] {
  const words = question.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  const nameWords = new Set(names.flatMap(name => name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []));
  const keywords = [...new Set(words.filter(word => !nameWords.has(word) && !COMMON_QUESTION_WORDS.has(word)))].slice(0, 18);
  const patterns = keywords.map(word => getCodexRegex(word));
  const allows = (chapterId: number) => !restriction || restriction.includes(chapterId);
  const selection = new Map<number, WorkshopEvidenceExcerpt>();
  for (const source of manual) {
    if (allows(source.chapterId)) selection.set(source.chapterId, source);
  }
  const available = chapters.filter(chapter => allows(chapter.chapterId) && !selection.has(chapter.chapterId));
  const rank = (source: WorkshopEvidenceExcerpt) => patterns.reduce((total, pattern) =>
    total + (source.summary.search(pattern) >= 0 ? 2 : source.text.search(pattern) >= 0 ? 1 : 0), 0);

  if (isWorkshopRelationshipQuestion(question)) {
    const candidates = available.flatMap(chapter => chapter.relationshipSources ?? []);
    const match = matchQuestionCharacters ?? createWorkshopCharacterMatcher(names, characters ??
      [...new Map(chapters.flatMap(chapter => chapter.relationshipSources ?? [])
        .flatMap(source => source.counterparts ?? []).map(character => [character.id, character])).values()]);
    const targets = new Set(match(question).flatMap(({ id }) => id === null ? [] : [id]));
    const ranked = candidates
      .flatMap(source => {
        const counterparts = source.counterparts?.filter(character => !targets.size || targets.has(character.id)) ?? [];
        if (!counterparts.length) return [];
        const interaction = counterparts.some(character =>
          (character.relationshipSignal ?? source.relationshipSignal) === 'interaction');
        return [{ source, counterparts, score: rank(source), interaction }];
      })
      .sort((a, b) => Number(b.interaction) - Number(a.interaction) || b.score - a.score ||
        Number(b.source.chapterId === activeChapterId) - Number(a.source.chapterId === activeChapterId));

    if (ranked.length || targets.size) {
      const results = [...selection.values()];
      const seen = new Set<string>();
      const covered = new Set<number>();
      const add = ({ source, counterparts }: typeof ranked[number]) => {
        const key = `${source.chapterId}:${source.text}`;
        if (seen.has(key) || results.length >= MAX_WORKSHOP_SOURCES) return;
        seen.add(key);
        for (const { id } of counterparts) covered.add(id);
        results.push(source);
      };
      for (const interaction of [true, false]) {
        const sameSignal = ranked.filter(candidate => candidate.interaction === interaction);
        for (const candidate of sameSignal) {
          if (candidate.counterparts.some(({ id }) => !covered.has(id))) add(candidate);
        }
        for (const candidate of sameSignal) add(candidate);
      }
      return results.slice(0, MAX_WORKSHOP_SOURCES);
    }
  }

  const ranked = available.flatMap(chapter => {
    const best = chapter.sources.map(source => ({ source, score: rank(source) })).sort((a, b) => b.score - a.score)[0];
    if (!best) return [];
    return [{ ...best, mentions: chapter.mentions, active: chapter.chapterId === activeChapterId }];
  }).sort((a, b) => Number(b.active) - Number(a.active) || b.score - a.score || b.mentions - a.mentions);

  const active = ranked.find(candidate => candidate.active);
  if (active) selection.set(active.source.chapterId, active.source);
  for (const { source } of ranked) {
    if (selection.size >= MAX_WORKSHOP_SOURCES) break;
    selection.set(source.chapterId, source);
  }
  return [...selection.values()].slice(0, MAX_WORKSHOP_SOURCES);
}
