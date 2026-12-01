import { expect, test } from '@playwright/test';

const paragraph = '<p data-block="a08">Nara &amp; Aria <strong>menunggu <em>di dermaga</em></strong><br>sementara <a href="https://example.test/route">angin</a> bertiup.</p>';
const list = '<blockquote><p>Catatan perjalanan</p><ol><li><p>Jalan selatan</p><ul><li><p>Periksa peta.</p></li></ul></li></ol></blockquote>';

test('A08 cancels stale workers and applies the same matches with intact snapshots', async ({ page, context, baseURL }) => {
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await context.addInitScript(() => localStorage.setItem('ai_local_only', 'true'));
  await page.route('**/__seed_replace', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_replace');
  const sources = [
    '<p title="Nara &amp; Aria">Nara &amp; Aria berangkat.</p><p>Na<em>ra</em> &amp; Aria terpisah.</p>',
    '<blockquote><p>nara &amp; aria tiba.</p></blockquote><template>Nara &amp; Aria</template>',
    '<p title="Nara &amp; Aria">Bab lain utuh.</p>',
  ];
  await page.evaluate(async sources => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'A08', description: '', createdAt: 1, lastOpened: 1 });
    await db.chapters.bulkAdd(sources.map((content, order) => ({ id: order + 1, projectId: 1,
      title: `Bab ${order + 1}`, order, lastModified: 1, content })));
  }, sources);
  await page.addInitScript(() => {
    const WorkerConstructor = window.Worker;
    const stopped: string[] = [];
    const started: string[] = [];
    let failNext = true;
    Reflect.set(window, 'replaceWorkerAudit', { stopped, started });
    window.Worker = class extends WorkerConstructor {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (!String(url).includes('chapterReplacePreviewWorker')) return;
        let query: string;
        const send = this.postMessage.bind(this);
        const terminate = this.terminate.bind(this);
        this.postMessage = (request: { query: string }) => {
          query = request.query;
          started.push(query);
          if (query === 'terpisah') return;
          if (query === 'Nara' && failNext) { failNext = false; throw new Error('Simulated worker failure'); }
          send(request);
        };
        this.terminate = () => { if (query) stopped.push(query); terminate(); };
      }
    };
  });

  await page.goto('/');
  const parity = await page.evaluate(async () => {
    const previewPath = '/src/workers/chapterReplacePreview.ts';
    const writerPath = '/src/lib/findReplace.ts';
    const { scanChapterReplacePreview }: typeof import('../src/workers/chapterReplacePreview') = await import(previewPath);
    const { buildSearchRegex, replaceInHtml }: typeof import('../src/lib/findReplace') = await import(writerPath);
    const content = '<head><title>Nara</title></head><p>Nara &amp; <em>Aria</em><br> NARA</p>'
      + '<noscript><p>Nara</p></noscript><template>Nara</template><table>Nara<tr><td>Nara</td></tr></table>'
      + '<textarea>Nara &lt;tag&gt;</textarea><svg><text>Nara</text></svg>';
    return [
      { query: 'nara', options: { regex: false, caseSensitive: false } },
      { query: 'Nara & Aria', options: { regex: false, caseSensitive: true } },
      { query: 'Nara|NARA', options: { regex: true, caseSensitive: true } },
      { query: '^', options: { regex: true, caseSensitive: true } },
    ].map(({ query, options }) => {
      const preview = scanChapterReplacePreview({ query, options, chapters: [{ id: 1, title: 'Bab', content }] });
      const write = replaceInHtml(content, buildSearchRegex(query, options)!, '$&').count;
      return { preview: 'totalMatches' in preview ? preview.totalMatches : -1, write };
    });
  });
  expect(parity.map(row => row.preview)).toEqual(parity.map(row => row.write));
  expect(parity.map(row => row.preview).slice(0, 3)).toEqual([7, 0, 7]);
  await page.getByRole('button', { name: 'Ganti di Seluruh Naskah', exact: true }).click();
  const input = page.getByRole('textbox', { name: 'Cari teks', exact: true });
  const replaceAll = page.getByRole('button', { name: 'Ganti Semua', exact: true });
  await input.fill('Nara');
  await expect(page.getByRole('alert').filter({ hasText: 'Pratinjau tidak dapat dimuat.' })).toBeVisible();
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
  await expect(page.getByText('2 kecocokan di 2 bab', { exact: true })).toBeVisible();
  await expect(replaceAll).toBeEnabled();

  await input.fill('terpisah');
  await expect(replaceAll).toBeDisabled();
  await expect(page.getByText('2 kecocokan di 2 bab', { exact: true })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'replaceWorkerAudit').started)).toContain('terpisah');
  await input.fill('Nara & Aria');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'replaceWorkerAudit').stopped)).toContain('terpisah');
  await expect(page.getByText('2 kecocokan di 2 bab', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Lihat cuplikan', exact: true }).first().click();
  await expect(page.locator('mark')).toHaveText('Nara & Aria');
  await page.getByRole('textbox', { name: 'Ganti dengan', exact: true }).fill('Tim $5');
  await replaceAll.click();
  await expect(page.getByText('Mengganti 2 kecocokan di 2 bab.', { exact: true })).toBeVisible();
  await expect(page.getByText('Tidak ada hasil untuk "Nara & Aria".', { exact: true })).toBeVisible();

  const final = await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    return { chapters: (await db.chapters.toArray()).map(chapter => chapter.content),
      snapshots: (await db.snapshots.toArray()).map(({ chapterId, content }) => ({ chapterId, content })) };
  });
  expect(final.chapters).toEqual([
    sources[0].replace('Nara &amp; Aria berangkat.', 'Tim $5 berangkat.'),
    sources[1].replace('nara &amp; aria tiba.', 'Tim $5 tiba.'),
    sources[2],
  ]);
  expect(final.snapshots).toEqual(sources.slice(0, 2).map((content, index) => ({ chapterId: index + 1, content })));
});

test('A08 measures complex chapter preview in Chromium', async ({ page, context, baseURL }, testInfo) => {
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await context.addInitScript(() => localStorage.setItem('ai_local_only', 'true'));
  await page.route('**/__seed_replace', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_replace');
  const html = await page.evaluate(async ({ paragraph, list }) => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'A08', description: '', createdAt: 1, lastOpened: 1 });
    const block = (paragraph + list).repeat(80);
    const chapters = Array.from({ length: 200 }, (_, order) => ({ projectId: 1, title: `Bab ${order + 1}`, order, lastModified: 1,
      content: (order === 0 ? '<p>AUJI_TERBIT AUJI_TENGGELAM AUJI_TENGGELAM</p>' : '') + block }));
    await db.chapters.bulkAdd(chapters);
    return chapters.reduce((sum, chapter) => sum + chapter.content.length, 0);
  }, { paragraph, list });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ganti di Seluruh Naskah', exact: true }).click();
  const input = page.getByRole('textbox', { name: 'Cari teks', exact: true });
  await input.fill('AUJI_TERBIT');
  await expect(page.getByText('1 kecocokan di 1 bab', { exact: true })).toBeVisible();

  const measurements = [];
  for (const query of ['AUJI_TENGGELAM', 'AUJI_TERBIT', 'AUJI_TENGGELAM']) {
    const expected = query.endsWith('TENGGELAM') ? '2 kecocokan di 1 bab' : '1 kecocokan di 1 bab';
    const done = page.evaluate(({ query, expected }) => new Promise<{ elapsed: number; delay: number; tasks: number[] }>(resolve => {
      const input = document.querySelector<HTMLInputElement>('input[aria-label="Cari teks"]')!;
      const onInput = () => {
        if (input.value !== query) return;
        input.removeEventListener('input', onInput);
        const start = performance.now();
        const tasks: number[] = [];
        const observer = new PerformanceObserver(list => tasks.push(...list.getEntries().map(entry => entry.duration)));
        observer.observe({ type: 'longtask' });
        const delay = new Promise<number>(resolveDelay => setTimeout(() => resolveDelay(performance.now() - start - 310), 310));
        const output = new MutationObserver(async () => {
          if (!document.body.innerText.includes(expected)) return;
          output.disconnect();
          const elapsed = performance.now() - start;
          const overrun = await delay;
          // Give the observer one turn to deliver the scan's long-task entry.
          setTimeout(() => { observer.disconnect(); resolve({ elapsed, delay: overrun, tasks }); }, 0);
        });
        output.observe(document.body, { childList: true, subtree: true, characterData: true });
      };
      input.addEventListener('input', onInput);
      (window as Window & { a08MeasureReady?: string }).a08MeasureReady = query;
    }), { query, expected });
    await page.waitForFunction(query => (window as Window & { a08MeasureReady?: string }).a08MeasureReady === query, query);
    await input.fill(query);
    measurements.push(await done);
  }
  await testInfo.attach('preview-metrics', { body: JSON.stringify({ html, measurements }), contentType: 'application/json' });
});
