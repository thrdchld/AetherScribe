import { describe, expect, it } from 'vitest';
import { MAX_WORKSHOP_EXCERPT, MAX_WORKSHOP_SOURCES } from '@/src/lib/workshopSources';
import { isWorkshopRelationshipQuestion, selectWorkshopEvidence } from '@/src/lib/workshopSourcesSelection';
import { collectWorkshopEvidence } from '@/src/workers/workshopSources';

const chapter = (id: number, content: string, title = `Bab ${id}`) => ({ id, title, content });

describe('workshop manuscript evidence', () => {
  it('finds name and alias in visible text and extracts the surrounding action verbatim', () => {
    const results = collectWorkshopEvidence({
      chapters: [chapter(1, [
        '<p>Surat itu masih basah. <strong>Pipit</strong> menyembunyikan peta &amp; kompas. Pintu pun terbuka.</p>',
        '<p>Rana mengantar kapal melewati badai.</p>',
        '<p hidden>Rana gagal.</p><p>Sarana sedang tutup.</p>',
      ].join(''))],
      names: ['Rana', 'Pipit'],
      evidence: { mode: 'mentions' },
    });
    expect(results[0].mentions).toBe(2);
    expect(results[0].sources.map(source => source.summary)).toEqual([
      'Pipit menyembunyikan peta & kompas.', 'Rana mengantar kapal melewati badai.',
    ]);
    expect(results[0].sources.every(source => source.text.includes(source.summary))).toBe(true);
  });

  it('leaves a pronoun-only chapter out of the automatic scan and makes its late text searchable manually', () => {
    const chapters = [chapter(1, '<p>Cuaca teduh.</p>'.repeat(20) + '<p>Ia menyerahkan cincin kepada penjaga.</p>')];
    const names = ['Rana'];
    expect(collectWorkshopEvidence({ chapters, names, evidence: { mode: 'mentions' } })).toEqual([]);
    const [manual] = collectWorkshopEvidence({ chapters, names, evidence: { mode: 'search', search: 'menyerahkan cincin' } });
    expect(manual.sources).toMatchObject([{ text: 'Ia menyerahkan cincin kepada penjaga.', hasMention: false }]);
  });

  it('retains the mention inside a bounded excerpt from a long paragraph', () => {
    const sentence = 'Pipit merebut takhta.';
    const [result] = collectWorkshopEvidence({
      chapters: [chapter(1, `<p>${'Langit kelabu. '.repeat(200)}${sentence} ${'Kabut kembali. '.repeat(200)}</p>`)],
      names: ['Pipit'],
      evidence: { mode: 'mentions' },
    });
    const [source] = result.sources;
    expect(source.text.length).toBeLessThanOrEqual(MAX_WORKSHOP_EXCERPT);
    expect(source.text).toContain(sentence);
    expect(source.summary).toBe(sentence);
  });

  it('bounds each request, prioritizes relevant late chapters and keeps a mentioned active chapter', () => {
    const chapters = Array.from({ length: 11 }, (_, index) =>
      chapter(index + 1, index === 10 ? '<p>Rana merebut takhta.</p>' : '<p>Rana menatap sungai.</p>'));
    const names = ['Rana'];
    const candidates = collectWorkshopEvidence({ chapters, names, evidence: { mode: 'mentions' } });
    const sources = selectWorkshopEvidence(candidates, [], undefined, 10, 'Bagaimana Rana merebut takhta?', names);
    expect(sources).toHaveLength(MAX_WORKSHOP_SOURCES);
    expect(sources.slice(0, 2).map(source => source.chapterId)).toEqual([10, 11]);
  });

  it('honors narrowed chapter scope and keeps an explicit manual quote over the same chapter’s automatic quote', () => {
    const chapters = [chapter(1, '<p>Rana menyamar.</p><p>Ia membuka peti.</p>'), chapter(2, '<p>Rana pulang.</p>')];
    const names = ['Rana'];
    const candidates = collectWorkshopEvidence({ chapters, names, evidence: { mode: 'mentions' } });
    const [manual] = collectWorkshopEvidence({ chapters: [chapters[0]], names, evidence: { mode: 'search', search: 'membuka peti' } });
    expect(selectWorkshopEvidence(candidates, manual.sources, [1], 2, '', names)).toEqual(manual.sources);
  });
});

describe('workshop relationship evidence', () => {
  const names = ['Rana', 'Pipit', 'Si Biru'];
  const characters = [
    { id: 10, name: 'Bima', aliases: ['Kapten', 'Si Biru'] },
    { id: 20, name: 'Nara', aliases: ['Elang', 'Si Biru'] },
    { id: 30, name: 'Giri', aliases: [] },
  ];
  const scan = (...chapters: ReturnType<typeof chapter>[]) =>
    collectWorkshopEvidence({ chapters, names, characters, evidence: { mode: 'mentions' } });

  it.each([
    'Bagaimana hubungannya dengan Bima?', 'Apakah relasinya berubah?', 'Seberapa akrab mereka?',
    'Siapa sekutu Rana?', 'How did their interactions change?',
  ])('recognizes the relationship question %s', question => {
    expect(isWorkshopRelationshipQuestion(question)).toBe(true);
  });

  it('keeps ordinary questions on the usual chapter and mention ranking', () => {
    const candidates = scan(
      chapter(1, '<p>Rana merebut takhta.</p><p>Rana membela Bima dari penyerang.</p>'),
      chapter(2, '<p>Rana memeluk Nara.</p>'),
    );
    const question = 'Bagaimana Rana merebut takhta?';
    expect(isWorkshopRelationshipQuestion(question)).toBe(false);
    const [source] = selectWorkshopEvidence(candidates, [], undefined, 1, question, names, characters);
    expect(source.summary).toBe('Rana merebut takhta.');
    expect(source.counterparts).toBeUndefined();
  });

  it('finds a targeted alias scene beyond ordinary sampling and ranks action ahead of an active chapter’s co-mention', () => {
    const filler = '<p>Rana melihat sungai.</p>';
    const handoff = '<p>Pipit menyerahkan peta.</p><p>Kapten menerimanya dengan tangan bergetar.</p>';
    const candidates = scan(
      chapter(1, '<p>Rana dan Bima tercatat di daftar tamu.</p>'),
      chapter(2, '<p>Nara memeluk Rana.</p>'),
      chapter(3, filler.repeat(40) + handoff + filler.repeat(40)),
    );
    expect(candidates[2].sources).toHaveLength(12);
    expect(candidates[2].sources.every(source => !source.text.includes('Kapten'))).toBe(true);
    const result = selectWorkshopEvidence(candidates, [], undefined, 1, 'Seberapa akrab Rana dengan Kapten?', names, characters);
    expect(result.map(({ chapterId, relationshipSignal }) => [chapterId, relationshipSignal])).toEqual([
      [3, 'interaction'], [1, 'co-mention'],
    ]);
    expect(result.every(source => source.counterparts?.some(({ id }) => id === 10))).toBe(true);
    expect(result[0].text).toBe('Pipit menyerahkan peta.\n\nKapten menerimanya dengan tangan bergetar.');
    expect(result[0].counterparts).toMatchObject([{ id: 10, name: 'Bima' }]);
  });

  it.each(['<hr>', '<p>* * *</p>', '<p>---</p>', '<h2>Senja berikutnya</h2>'])(
    'does not connect adjacent paragraphs across %s or assert a shared alias',
    boundary => {
      const candidates = scan(
        chapter(1, `<p>Rana menyerahkan peta.</p>${boundary}<p>Kapten menerimanya.</p>`),
        chapter(2, '<p>Rana menyapa Si Biru.</p>'),
        chapter(3, '<p>Si Biru menyapa Bima.</p>'),
      );
      expect(candidates.every(candidate => !candidate.relationshipSources)).toBe(true);
    },
  );

  it('returns allowed manual picks only for a known target with no scoped pair', () => {
    const chapters = [
      chapter(1, '<p>Rana memeluk Bima.</p><p>Ia menyembunyikan kunci.</p>'),
      chapter(2, '<p>Rana menemani Giri.</p>'),
    ];
    const candidates = scan(...chapters);
    const [manual] = collectWorkshopEvidence({ chapters: [chapters[0]], names, evidence: { mode: 'search', search: 'kunci' } });
    const question = 'Bagaimana hubungannya dengan Giri?';
    expect(selectWorkshopEvidence(candidates, manual.sources, [1], 2, question, names, characters))
      .toEqual(manual.sources);
    expect(selectWorkshopEvidence(candidates, [], [1], 2, question, names, characters)).toEqual([]);
  });

  it('covers distinct counterparts early and merges matching names in identical excerpts', () => {
    const candidates = scan(
      ...Array.from({ length: 9 }, (_, index) => chapter(index + 1, '<p>Rana membantu Bima.</p>')),
      chapter(10, '<p>Rana merangkul Nara dan Giri.</p>'),
    );
    const selected = selectWorkshopEvidence(candidates, [], undefined, 1, 'Bagaimana hubungan Rana dengan karakter lain?', names, characters);
    expect(selected).toHaveLength(MAX_WORKSHOP_SOURCES);
    expect(selected[1].counterparts?.map(({ name }) => name)).toEqual(['Nara', 'Giri']);
    expect(selected.every(source => source.text.length <= MAX_WORKSHOP_EXCERPT && Boolean(source.summary))).toBe(true);
  });

  it('retains both names inside a bounded excerpt and rejects mentions too far apart', () => {
    const filler = 'Hujan masih turun. '.repeat(55);
    const candidates = scan(
      chapter(1, `<p>${filler}Rana menggandeng Kapten. ${filler}</p>`),
      chapter(2, `<p>Rana membuka jendela. ${filler}Kapten tiba.</p>`),
    );
    expect(candidates[1].relationshipSources).toBeUndefined();
    const source = candidates[0].relationshipSources?.[0];
    expect(source?.text.length).toBeLessThanOrEqual(MAX_WORKSHOP_EXCERPT);
    expect(source?.text).toContain('Rana menggandeng Kapten.');
  });
});
