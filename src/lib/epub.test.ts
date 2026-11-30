import { describe, it, expect } from 'vitest';
import { escapeXml } from './exportProse';
import {
  buildContainerXml,
  buildContentOpf,
  buildTocNcx,
  buildChapterXhtml,
  buildEpub,
  EpubOptions,
} from './epub';

const opts: EpubOptions = {
  title: 'Naga & "Pedang"',
  identifier: '1234-abcd',
  language: 'id',
  author: 'Penulis <X>',
  chapters: [
    { title: 'Bab Satu', html: '<p>Halo dunia.</p>' },
    { title: 'Bab Dua', html: '<p>Lanjutan.</p>' },
  ],
};

describe('escapeXml', () => {
  it('meng-escape karakter spesial XML', () => {
    expect(escapeXml('a & b < c > "d" \'e\'')).toBe('a &amp; b &lt; c &gt; &quot;d&quot; &apos;e&apos;');
  });
});

describe('buildContainerXml', () => {
  it('menunjuk ke content.opf', () => {
    expect(buildContainerXml()).toContain('full-path="OEBPS/content.opf"');
  });
});

describe('buildContentOpf', () => {
  const opf = buildContentOpf(opts, [
    { ...opts.chapters[0], id: 'chap1', file: 'chap1.xhtml' },
    { ...opts.chapters[1], id: 'chap2', file: 'chap2.xhtml' },
  ]);
  it('memuat judul ter-escape, identifier urn:uuid, dan creator', () => {
    expect(opf).toContain('<dc:title>Naga &amp; &quot;Pedang&quot;</dc:title>');
    expect(opf).toContain('urn:uuid:1234-abcd');
    expect(opf).toContain('<dc:creator>Penulis &lt;X&gt;</dc:creator>');
  });
  it('mendaftarkan ncx + semua bab di manifest & spine', () => {
    expect(opf).toContain('href="toc.ncx"');
    expect(opf).toContain('<item id="chap1" href="chap1.xhtml"');
    expect(opf).toContain('<itemref idref="chap2"/>');
  });
});

describe('buildTocNcx', () => {
  it('membuat navPoint per bab dengan playOrder berurutan', () => {
    const ncx = buildTocNcx(opts, [
      { ...opts.chapters[0], id: 'chap1', file: 'chap1.xhtml' },
      { ...opts.chapters[1], id: 'chap2', file: 'chap2.xhtml' },
    ]);
    expect(ncx).toContain('playOrder="1"');
    expect(ncx).toContain('playOrder="2"');
    expect(ncx).toContain('<text>Bab Satu</text>');
  });
});

describe('buildChapterXhtml', () => {
  it('menyisipkan judul sebagai h1 dan badan', () => {
    const x = buildChapterXhtml('Bab Satu', '<p>Halo.</p>');
    expect(x).toContain('<h1>Bab Satu</h1>');
    expect(x).toContain('<p>Halo.</p>');
    expect(x).toContain('xmlns="http://www.w3.org/1999/xhtml"');
  });

  it('rebuilds prose while keeping permitted formatting and link destinations', () => {
    const x = buildChapterXhtml('Bab é & 海\u0001', [
      '<p class="layout" style="color: red; text-align: center;">',
      '<span data-comment-id="draft" data-note="Catatan privat"><b>Tebal</b> <i>Miring</i></span>',
      '<br><a href="https://example.com/story?a=1&amp;b=2" target="_blank">Web</a>',
      ' <a href="../notes.html">Catatan</a></p>',
      '<ol start="3"><li><p>Café 海 😀</p><ul><li>Rincian</li></ul></li></ol>',
      '<p><u>Garis</u> <s>Coret</s></p><hr>',
      '<p hidden>Paragraf tersembunyi</p><figure><img src="/asset.png"></figure>',
      '<svg><title>Judul gambar</title></svg>',
    ].join(''));
    expect(x).toContain('<h1>Bab é &amp; 海</h1>');
    expect(x).toContain('<p style="text-align: center"><strong>Tebal</strong> <em>Miring</em><br />');
    expect(x).toContain('<a href="https://example.com/story?a=1&amp;b=2">Web</a> Catatan');
    expect(x).toContain('<ol start="3"><li><p>Café 海 😀</p><ul><li>Rincian</li></ul></li></ol>');
    expect(x).toContain('<span style="text-decoration: underline">Garis</span>');
    expect(x).toContain('<span style="text-decoration: line-through">Coret</span>');
    expect(x).toContain('<hr />');
    for (const removed of ['\u0001', 'class=', 'color:', 'data-comment', 'Catatan privat', 'target=', 'notes.html',
      'Paragraf tersembunyi', 'asset.png', '<svg', 'Judul gambar']) expect(x).not.toContain(removed);
  });
});

describe('buildEpub', () => {
  it('menghasilkan arsip ZIP yang diawali signature PK', () => {
    const bytes = buildEpub(opts);
    expect(bytes[0]).toBe(0x50); // 'P'
    expect(bytes[1]).toBe(0x4b); // 'K'
    expect(bytes.byteLength).toBeGreaterThan(100);
  });
});
