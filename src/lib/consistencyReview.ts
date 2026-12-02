export const MAX_CONSISTENCY_CHARS = 48_000;

export interface ConsistencySources {
  bible: string;
  codex: string;
  relationship: string;
}

export function describeChapterScope(length: number): string {
  if (length < 50) return 'Terlalu pendek untuk diperiksa (minimal 50 karakter)';
  if (length > MAX_CONSISTENCY_CHARS) return `48.000 karakter pertama dari ${length.toLocaleString('id-ID')}`;
  return `Seluruh teks · ${length.toLocaleString('id-ID')} karakter`;
}
