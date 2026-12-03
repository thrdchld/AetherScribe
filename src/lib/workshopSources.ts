export interface WorkshopSource {
  id: string;
  chapterId: number;
  title: string;
  text: string;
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
  manual?: { chapterId: number; text: string };
}

export const MAX_WORKSHOP_SOURCES = 8;
export const MAX_WORKSHOP_EXCERPT = 900;
