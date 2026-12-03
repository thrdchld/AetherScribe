import { expect, test } from '@playwright/test';

test('updates an existing Codex description from writer-approved manuscript evidence', async ({ context, page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'codex');
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
  });

  const requests: Array<{
    cuplikan: { id: string; title: string; text: string }[];
    relasiTercatat: string;
    rahasiaPenulis?: string;
  }> = [];
  await page.route('**/api/ai/proxy', route => {
    const messages = route.request().postDataJSON().body.messages;
    const payload = JSON.parse(messages.at(-1).content) as (typeof requests)[number];
    requests.push(payload);
    const healing = payload.cuplikan.find(source => source.title === 'Bab 14');
    const manual = payload.cuplikan.find(source => source.title === 'Bab 15');
    return route.fulfill({ json: { choices: [{ message: { content: JSON.stringify([
      { sourceId: healing?.id, quote: 'Sang Penjaga pulih.', text: 'Raka pulih setelah dirawat penyembuh.' },
      { sourceId: manual?.id, quote: 'Ia kembali memegang busurnya.', text: 'Raka kembali memegang busur.' },
      { sourceId: healing?.id, quote: 'Ia berubah menjadi naga.', text: 'Raka berubah menjadi naga.' },
    ]) } }] } });
  });

  await page.route('**/__seed_workshop_update', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_workshop_update');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
    await db.codex.bulkAdd([
      { id: 1, projectId: 1, name: 'Raka', category: 'character', description: 'Raka menjaga gerbang.', secret: 'Asal-usul tersembunyi.', aliases: ['Sang Penjaga'], tags: ['gerbang'] },
      { id: 2, projectId: 1, name: 'Mira', category: 'character', description: 'Mira membantu Raka.', aliases: [], tags: [] },
    ]);
    await db.relationships.add({ projectId: 1, sourceId: 1, targetId: 2, type: 'Sekutu' });
    await db.chapters.bulkAdd([
      { id: 12, projectId: 1, title: 'Bab 12', content: '<p>Raka kehilangan tangan kiri.</p>', order: 0, lastModified: 1 },
      { id: 14, projectId: 1, title: 'Bab 14', content: '<p>Setelah dirawat, <em>Sang Penjaga</em> pulih.</p>', order: 1, lastModified: 1 },
      { id: 15, projectId: 1, title: 'Bab 15', content: '<p>Ia kembali memegang busurnya.</p>', order: 2, lastModified: 1 },
    ]);
  });

  await page.goto('/');
  await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Raka', exact: true }) }).click();
  await page.getByTitle('Perbarui dari naskah (Lokakarya Codex)').click();
  await expect(page.getByRole('heading', { name: 'Lokakarya Codex · Raka' })).toBeVisible();
  await page.getByRole('button', { name: 'Kumpulkan informasi dari naskah' }).click();
  await expect(page.getByText(/2 bab ditemukan dari nama dan alias/)).toBeVisible();
  expect(requests).toHaveLength(0);

  await page.getByText('Tambahkan cuplikan manual', { exact: true }).click();
  await page.getByLabel('Bab cuplikan manual').selectOption('15');
  await page.getByLabel('Teks cuplikan manual').fill('Ia kembali memegang busurnya.');
  await page.getByRole('button', { name: 'Tambahkan cuplikan', exact: true }).click();
  await expect(page.getByText(/3 dari maksimal 8 cuplikan dipilih dari 3 bab/)).toBeVisible();
  await page.getByRole('button', { name: 'Analisis cuplikan terpilih' }).click();
  await expect(page.getByText('Sang Penjaga pulih.', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Teks usulan 2', { exact: true })).toHaveValue('Raka kembali memegang busur.');
  await expect(page.getByLabel('Teks usulan 3', { exact: true })).toHaveCount(0);
  expect(requests[0].cuplikan.map(source => source.title)).toEqual(['Bab 12', 'Bab 14', 'Bab 15']);
  expect(requests[0].relasiTercatat).toContain('Raka (Sekutu) -> Mira');
  expect(requests[0].rahasiaPenulis).toBeUndefined();
  const save = page.getByRole('button', { name: 'Simpan ke Codex' });
  await expect(save).toBeDisabled();
  await page.getByLabel('Teks usulan 1', { exact: true }).fill('Tangan kiri Raka pulih.');
  await page.getByLabel('Masukkan usulan 1 ke draf').check();
  await page.getByText('Pratinjau deskripsi yang akan disimpan').click();
  await expect(page.getByText(/Raka menjaga gerbang\.\s*Tangan kiri Raka pulih\./)).toBeVisible();
  await save.click();
  await expect(page.getByText('Deskripsi entri Codex diperbarui.')).toBeVisible();

  const entries = await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    return db.codex.toArray();
  });
  expect(entries).toHaveLength(2);
  expect(entries.find(entry => entry.id === 1)).toMatchObject({
    description: 'Raka menjaga gerbang.\n\nTangan kiri Raka pulih.',
    aliases: ['Sang Penjaga'],
    tags: ['gerbang'],
    secret: 'Asal-usul tersembunyi.',
  });
});
