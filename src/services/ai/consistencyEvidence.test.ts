import { expect, it } from 'vitest';
import { sanitizeFinding } from './resultParsing';

const context = {
  chapter: 'Ia menyimpan surat itu. Raka menggenggam pena.',
  timeline: 'Raka berangkat esok pagi.',
  knowledge: { bible: 'Surat ditulis pada malam hari.', codex: '[Raka] (character): Tangannya pernah terluka.', relationship: 'Raka (saudara) -> Mira' },
};
const finding = { quote: 'Raka menggenggam pena.', explanation: 'Periksa urutan adegan.' };

it.each([
  ['bible', context.knowledge.bible, 'Story Bible'],
  ['codex', 'Tangannya pernah terluka.', 'Codex · Raka'],
  ['relationship', context.knowledge.relationship, 'Relasi'],
  ['chapter', 'Ia menyimpan surat itu.', 'Bab yang diperiksa'],
  ['timeline', context.timeline, 'Linimasa'],
])('mencocokkan kutipan dari sumber %s', (sourceKind, sourceQuote, source) => {
  expect(sanitizeFinding({ ...finding, sourceKind, sourceQuote }, context)).toMatchObject({
    quoteMatched: true, comparisonEvidence: { source, quote: sourceQuote },
  });
});

it.each([
  ['timeline', context.knowledge.bible],
  ['chapter', finding.quote],
  ['codex', 'Tangannya sudah pulih.'],
])('tidak menganggap kutipan sebagai pembanding jika sumbernya salah atau sama dengan kutipan utama', (sourceKind, sourceQuote) => {
  expect(sanitizeFinding({ ...finding, sourceKind, sourceQuote }, context)?.comparisonEvidence).toBeUndefined();
});
