import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';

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

function zipEntry(archive: Buffer, name: string) {
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  expect(end).toBeGreaterThanOrEqual(0);
  let entry = archive.readUInt32LE(end + 16);
  while (entry < end && archive.readUInt32LE(entry) === 0x02014b50) {
    const nameLength = archive.readUInt16LE(entry + 28);
    if (archive.toString('utf8', entry + 46, entry + 46 + nameLength) === name) {
      const method = archive.readUInt16LE(entry + 10);
      const size = archive.readUInt32LE(entry + 20);
      const local = archive.readUInt32LE(entry + 42);
      const start = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28);
      const data = archive.subarray(start, start + size);
      expect([0, 8]).toContain(method);
      return (method === 8 ? inflateRawSync(data) : data).toString('utf8');
    }
    entry += 46 + nameLength + archive.readUInt16LE(entry + 30) + archive.readUInt16LE(entry + 32);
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
      body = zipEntry(archive, 'OEBPS/chap1.xhtml');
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

test('A09 exports the latest edit in four formats by reading one of 500 chapters', async ({ page, context, baseURL }, testInfo) => {
  test.setTimeout(60_000);
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.route('**/__seed_manuscript_export', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_manuscript_export');
  await page.evaluate(async content => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.bulkAdd([
      { id: 1, name: 'Novel Uji Ekspor', description: '', createdAt: 1, lastOpened: 2 },
      { id: 2, name: 'Novel Lain', description: '', createdAt: 1, lastOpened: 1 },
    ]);
    await db.chapters.bulkAdd([
      { id: 1, projectId: 1, title: 'Bab terpilih', content, order: 250, lastModified: 1 },
      ...Array.from({ length: 499 }, (_, index) => ({ id: index + 2, projectId: 1, title: `Bab lain ${index + 1}`,
        content: '<p>EXCLUDED_CHAPTER</p>'.repeat(100), order: index < 250 ? index : index + 1, lastModified: 1 })),
      { id: 501, projectId: 2, title: 'Bab proyek lain', content: '<p>EXCLUDED_PROJECT</p>', order: 0, lastModified: 1 },
    ]);
    const blob = new Blob([new Uint8Array(256 * 1024)], { type: 'image/png' });
    await db.maps.bulkAdd(Array.from({ length: 24 }, (_, index) => ({
      projectId: 1, name: `Peta ${index + 1}`, width: 10, height: 10, createdAt: 1, imageBlob: blob,
    })));
  }, importedHtml);
  await page.goto('/');
  const editor = page.locator('.tiptap[contenteditable="true"]');
  await expect(editor).toBeVisible();
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    // Keep the native editor save queued until the export explicitly flushes it.
    const schedule: Window['setTimeout'] = window.setTimeout.bind(window);
    Reflect.set(window, 'setTimeout', (handler: TimerHandler, delay?: number, ...args: unknown[]) =>
      schedule(handler, delay === 1_500 ? 60_000 : delay, ...args));
    const read = db.chapters.bulkGet.bind(db.chapters);
    const transaction = db.transaction.bind(db);
    const reads: number[][] = [];
    const scopes: string[][] = [];
    let release: (() => void) | undefined;
    const gate = new Promise<void>(resolve => { release = resolve; });
    Reflect.set(window, 'exportProbe', { reads, scopes, release });
    db.chapters.bulkGet = ids => { reads.push([...ids]); return read(ids); };
    Reflect.set(db, 'transaction', (mode: string, ...args: unknown[]) => {
      const [tables] = args;
      if (mode === 'r' && Array.isArray(tables) && tables.includes(db.projects)) {
        scopes.push(tables.map(table => table.name));
        if (scopes.length === 1) return gate.then(() => Reflect.apply(transaction, db, [mode, ...args]));
      }
      return Reflect.apply(transaction, db, [mode, ...args]);
    });
  });

  const trigger = page.getByRole('button', { name: 'Ekspor Proyek' });
  const dialog = page.getByRole('dialog', { name: 'Ekspor Naskah' });
  const metrics = [];
  for (const [index, format] of ['Markdown', 'PDF', 'Word', 'EPUB'].entries()) {
    const extension = ['md', 'pdf', 'docx', 'epub'][index];
    const edit = `LAST_EDIT_${extension.toUpperCase()}`;
    await editor.press('End');
    await page.keyboard.insertText(` ${edit}`);
    expect(await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      return (await db.chapters.get(1))?.content;
    })).not.toContain(edit);
    await trigger.click();
    await dialog.getByRole('button', { name: 'Kosongkan', exact: true }).click();
    await dialog.getByRole('button', { name: /^Bab terpilih/ }).click();
    await dialog.getByRole('button', { name: format, exact: true }).click();

    const started = Date.now();
    const pending = page.waitForEvent('download');
    await dialog.getByRole('button', { name: `Buat Ekspor ${extension.toUpperCase()}`, exact: true }).click();
    if (!index) {
      await expect(dialog).toHaveAttribute('aria-busy', 'true');
      await expect(dialog.getByRole('button', { name: 'Tutup', exact: true })).toBeDisabled();
      await page.keyboard.press('Escape');
      await page.keyboard.press('Tab');
      await expect(dialog).toBeFocused();
      await page.evaluate(() => Reflect.get(window, 'exportProbe').release());
    }
    const download = await pending;
    expect(download.suggestedFilename()).toBe(`Novel Uji Ekspor.${extension}`);
    const bytes = await readFile(await download.path());
    const body = extension === 'epub' ? zipEntry(bytes, 'OEBPS/chap1.xhtml') :
      extension === 'docx' ? zipEntry(bytes, 'word/document.xml') : bytes.toString(extension === 'pdf' ? 'latin1' : 'utf8');
    expect(body).toContain(edit);
    expect(body).not.toMatch(/EXCLUDED_CHAPTER|EXCLUDED_PROJECT/);
    metrics.push({ format, bytes: bytes.length, ms: Date.now() - started });
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
  const { reads, scopes } = await page.evaluate(() => {
    const { reads, scopes } = Reflect.get(window, 'exportProbe');
    return { reads, scopes };
  });
  expect(scopes).toEqual(Array.from({ length: 4 }, () => ['projects', 'chapters']));
  expect(reads).toEqual(Array.from({ length: 4 }, () => [1]));
  await testInfo.attach('export-metrics', { body: JSON.stringify(metrics), contentType: 'application/json' });
});
