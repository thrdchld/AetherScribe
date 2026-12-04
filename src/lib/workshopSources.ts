export type WorkshopRelationshipSignal = 'interaction' | 'co-mention';

export interface WorkshopCounterpart {
  id: number;
  name: string;
  aliases?: readonly string[];
  relationshipSignal?: WorkshopRelationshipSignal;
}

export interface WorkshopCharacter extends WorkshopCounterpart {
  aliases: readonly string[];
}

export interface WorkshopSource {
  id: string;
  chapterId: number;
  title: string;
  text: string;
  counterparts?: WorkshopCounterpart[];
  relationshipSignal?: WorkshopRelationshipSignal;
}

export interface WorkshopChapterSources {
  chapterId: number;
  title: string;
  mentions: number;
  sources: WorkshopSource[];
}

export interface WorkshopScanRequest {
  chapters: { id: number; title: string; content: string }[];
  names: string[];
  characters?: readonly WorkshopCharacter[];
  manual?: { chapterId: number; text: string };
}

export interface WorkshopEvidenceExcerpt extends WorkshopSource {
  summary: string;
  hasMention: boolean;
}

export interface WorkshopEvidenceChapter extends WorkshopChapterSources {
  sources: WorkshopEvidenceExcerpt[];
  relationshipSources?: WorkshopEvidenceExcerpt[];
}

export interface WorkshopEvidenceRequest extends WorkshopScanRequest {
  evidence: { mode: 'mentions' } | { mode: 'search'; search: string };
}

export const MAX_WORKSHOP_SOURCES = 8;
export const MAX_WORKSHOP_EXCERPT = 900;
