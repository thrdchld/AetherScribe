import { AhoCorasick } from '@/src/lib/ahoCorasick';
import { normalizeChapterSearchBlock } from '@/src/lib/globalSearch';
import type { WorkshopCounterpart } from '@/src/lib/workshopSources';

const RELATIONSHIP_QUESTION = /\b(?:(?:relasi|hubungan|interaksi|dinamika|ikatan|pertemanan|persahabatan|permusuhan|persaingan|aliansi)(?:nya|mu|ku)?|chemistry|relationships?|interactions?|dynamics?|interact(?:s|ed|ing)?|berinteraksi|berhubungan|berteman|bersahabat|bermusuhan|bersekutu|berpihak|berpacaran|berkonflik|saling|paling dekat|dekat dengan|dekat sama|seberapa (?:akrab|dekat)|siapa (?:teman|sahabat|musuh|sekutu)(?:nya)?|percaya (?:kepada|pada)|gets? along)\b/iu;

export function isWorkshopRelationshipQuestion(question: string): boolean {
  return RELATIONSHIP_QUESTION.test(normalizeChapterSearchBlock(question));
}

export function createWorkshopCharacterMatcher(subjectNames: readonly string[], characters: readonly WorkshopCounterpart[]) {
  const keywords = [{ id: null, terms: subjectNames }, ...characters.map(({ id, name, aliases }) =>
    ({ id, terms: [name, ...(aliases ?? [])] }))].flatMap(({ id, terms }) =>
    [...new Set(terms.map(term => normalizeChapterSearchBlock(term).toLowerCase()).filter(Boolean))]
      .map(word => ({ word, data: id })));
  const matcher = new AhoCorasick(keywords);
  return (text: string) => {
    const matches = matcher.search(text, true);
    const unambiguous: { start: number; end: number; id: number | null }[] = [];
    for (let index = 0; index < matches.length;) {
      const first = matches[index++];
      const id: number | null = first.data;
      let tied = false;
      while (matches[index]?.start === first.start && matches[index]?.end === first.end) {
        const match = matches[index++];
        tied ||= match.data !== id;
      }
      if (!tied) unambiguous.push({ start: first.start, end: first.end, id });
    }
    return unambiguous;
  };
}
