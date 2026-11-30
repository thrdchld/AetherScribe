import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const importedHtml = [
  '<h2>Subjudul</h2>',
  '<p class="custom" style="text-align: center; color: red">',
  '<span data-comment-id="rev1" data-note="PRIVATE_NOTE"><strong>Tebal</strong> <em>Miring</em></span>',
  '<br>Café 海 😀 &amp; naskah. <a href="https://example.com/buku?x=1&amp;y=2">Rujukan</a></p>',
  '<ol start="3"><li><p>Langkah</p><ul><li>Rincian</li></ul></li></ol>',
  '<blockquote><p>Kutipan</p></blockquote>',
  '<p hidden>HIDDEN_NOTE</p><figure><img src="/__export_fixture_image.png" alt="Gambar luar"></figure>',
  '<button>CONTROL_LABEL</button>',
].join('');

function storedZipEntry(archive: Buffer, name: string) {
  let offset = 0;
  while (offset + 30 <= archive.length && archive.readUInt32LE(offset) === 0x04034b50) {
    const size = archive.readUInt32LE(offset + 18);
    const nameLength = archive.readUInt16LE(offset + 26);
    const extraLength = archive.readUInt16LE(offset + 28);
    const start = offset + 30 + nameLength + extraLength;
    if (archive.toString('utf8', offset + 30, offset + 30 + nameLength) === name) {
      expect(archive.readUInt16LE(offset + 8)).toBe(0);
      return archive.toString('utf8', start, start + size);
    }
    offset = start + size;
  }
  throw new Error(`ZIP entry missing: ${name}`);
}

for (const format of ['PDF', 'EPUB']) {
  test(`A04 exports sanitized prose from an imported novel as ${format}`, async ({ page, context, baseURL }) => {
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    let resourceRequests = 0;
    await page.route('**/__export_fixture_image.png', route => {
      resourceRequests++;
      return route.fulfill({ status: 204 });
    });
    await page.route('**/__seed_manuscript_export', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_manuscript_export');
    const imported = await page.evaluate(async content => {
      const path = '/src/services/backupService.ts';
      const { backupService }: typeof import('../src/services/backupService') = await import(path);
      return backupService.importProjectData({
        version: 13, timestamp: 1, scope: 'project', imageMode: 'full',
        data: {
          projects: [{ id: 1, name: 'Novel & Arsip', description: '', createdAt: 1, lastOpened: 1 }],
          chapters: [
            { id: 1, projectId: 1, title: 'Bab pembuka', content: '<p>EXCLUDED_CHAPTER</p>', order: 0, lastModified: 1 },
            { id: 2, projectId: 1, title: 'Bab impor', content, order: 1, lastModified: 1 },
          ],
          codex: [],
        },
      });
    }, importedHtml);
    await page.goto('/');
    await page.getByRole('button', { name: 'Ekspor Proyek' }).click();
    await expect(page.getByRole('heading', { name: 'Ekspor Naskah' })).toBeVisible();
    await page.getByRole('button', { name: 'Kosongkan', exact: true }).click();
    await page.getByRole('button', { name: /^Bab impor/ }).click();
    await page.getByRole('button', { name: format, exact: true }).click();
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: `Buat Ekspor ${format}`, exact: true }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toMatch(new RegExp(`\\.${format.toLowerCase()}$`));
    const archive = await readFile(await download.path());
    let body: string;

    if (format === 'EPUB') {
      body = storedZipEntry(archive, 'OEBPS/chap1.xhtml');
      expect(body).toContain('<strong>Tebal</strong> <em>Miring</em>');
      expect(body).toContain('<br />Café 海 😀 &amp; naskah.');
      expect(body).toContain('<ol start="3"><li><p>Langkah</p><ul><li>Rincian</li></ul></li></ol>');
      expect(body).toContain('<a href="https://example.com/buku?x=1&amp;y=2">Rujukan</a>');
      expect(body).toContain('style="text-align: center"');
      expect(body).not.toMatch(/class=|color:|data-comment|<img|<button/);
      expect(await page.evaluate(xhtml => {
        const xml = new DOMParser().parseFromString(xhtml, 'application/xhtml+xml');
        return xml.querySelector('parsererror') === null && xml.documentElement.localName === 'html';
      }, body)).toBe(true);
    } else {
      body = archive.toString('latin1');
      expect(body).toMatch(/^%PDF-/);
      for (const text of ['Subjudul', 'Tebal', 'Miring', '3. ', 'Langkah', 'Rincian', 'Kutipan']) {
        expect(body).toContain(`(${text}) Tj`);
      }
      const fontAt = (text: string) => body.slice(0, body.indexOf(`(${text}) Tj`)).match(/\/F\d+ 11 Tf/g)?.at(-1);
      expect(fontAt('Tebal')).toBe('/F10 11 Tf'); // jsPDF Times-Bold
      expect(fontAt('Miring')).toBe('/F11 11 Tf'); // jsPDF Times-Italic
    }
    expect(body).not.toMatch(/PRIVATE_NOTE|HIDDEN_NOTE|CONTROL_LABEL|EXCLUDED_CHAPTER|__export_fixture_image/);
    expect(resourceRequests).toBe(0);
    expect(await page.evaluate(async projectId => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      return (await db.chapters.where('projectId').equals(projectId).sortBy('order')).at(1)?.content;
    }, imported.projectId)).toBe(importedHtml);
  });
}
