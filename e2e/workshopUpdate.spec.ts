import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context, page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'codex');
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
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
});

test('updates an existing Codex description from writer-approved manuscript evidence', async ({ page }) => {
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

for (const width of [1280, 390]) {
  test(`keeps discussion separate from manual edits to Raka at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    const reply = 'Coba jelajahi alasan Raka menjaga gerbang.';
    const legacyBlock = '\n\n```codex-draft\n{"name":"Nama dari AI","description":"Usulan AI"}\n```';
    const prompts: string[] = [];
    await page.route('**/api/ai/proxy', route => {
      prompts.push(JSON.stringify(route.request().postDataJSON().body.messages));
      const frame = { choices: [{ delta: { content: reply + legacyBlock }, finish_reason: 'stop' }] };
      return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
    });
    await page.goto('/');
    if (width < 768) await page.getByRole('complementary').getByRole('button', { name: 'Codex', exact: true }).click();
    const readEntry = () => page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      return db.codex.get(1);
    });
    const openDiscussion = async () => {
      await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Raka', exact: true }) }).click();
      await page.getByRole('button', { name: 'Kembangkan Raka di Lokakarya', exact: true }).click();
    };
    const showForm = async () => {
      if (width < 768) await page.getByRole('button', { name: 'Draf Entitas', exact: true }).click();
    };
    const original = await readEntry();
    await openDiscussion();
    await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill('Bagaimana cara mengembangkan Raka?');
    await page.getByRole('button', { name: 'Kirim pesan' }).click();
    await expect(page.getByText(reply, { exact: true })).toBeVisible();
    expect(prompts[0]).toContain('Raka kehilangan tangan kiri.');
    expect(prompts[0]).toContain('Sang Penjaga pulih.');
    expect(prompts[0]).toContain('Raka (Sekutu) -> Mira');
    expect(prompts[0]).not.toContain('Ia kembali memegang busurnya.');
    expect(prompts[0]).not.toContain('Asal-usul tersembunyi.');
    await showForm();
    const description = page.getByRole('textbox', { name: /Deskripsi/ });
    await expect(description).toHaveValue(original!.description);
    await expect(page.getByRole('button', { name: 'Tarik dari diskusi' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Simpan perubahan' })).toBeDisabled();
    await page.getByRole('button', { name: 'Kembali', exact: true }).click();
    expect(await readEntry()).toEqual(original);

    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.chapters.update(12, { content: '<p>Raka menyerahkan lentera.</p>', lastModified: 2 });
    });
    await openDiscussion();
    await expect(page.getByText(reply, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Regenerasi' }).click();
    await expect.poll(() => prompts.length).toBe(2);
    expect(prompts[1]).toContain('Raka kehilangan tangan kiri.');
    expect(prompts[1]).not.toContain('Raka menyerahkan lentera.');
    await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill('Bagaimana dengan motifnya?');
    await page.getByRole('button', { name: 'Kirim pesan' }).click();
    await expect(page.getByText(reply, { exact: true })).toHaveCount(2);
    expect(prompts.at(-1)).toContain(reply);
    expect(prompts.at(-1)).not.toContain('Nama dari AI');
    expect(prompts.at(-1)).toContain('Raka menyerahkan lentera.');
    await showForm();
    const manual = 'Raka memilih tetap berjaga.';
    await description.fill(manual);
    await page.getByRole('button', { name: 'Simpan perubahan' }).click();
    await page.getByRole('button', { name: 'Batal', exact: true }).click();
    expect(await readEntry()).toEqual(original);
    await page.getByRole('button', { name: 'Simpan perubahan' }).click();
    await page.getByRole('button', { name: 'Terapkan & Simpan' }).click();
    await expect.poll(async () => (await readEntry())?.description).toBe(manual);
    expect(await readEntry()).toMatchObject({ name: 'Raka', secret: original!.secret, aliases: original!.aliases, tags: original!.tags });
  });
}

test('discussion can use the profile when the entry has no manuscript mentions', async ({ page }) => {
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.codex.add({ id: 3, projectId: 1, name: 'Tara', category: 'character', description: 'Arsiparis kota.', aliases: [], tags: [] });
  });
  let prompt = '';
  await page.route('**/api/ai/proxy', route => {
    prompt = route.request().postDataJSON().body.messages.at(-1).content;
    const frame = { choices: [{ delta: { content: 'Mulailah dari tugasnya sebagai arsiparis.' }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.goto('/');
  await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Tara', exact: true }) }).click();
  await page.getByRole('button', { name: 'Kembangkan Tara di Lokakarya' }).click();
  await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill('Bagaimana mengembangkan Tara?');
  await page.getByRole('button', { name: 'Kirim pesan' }).click();
  await expect(page.getByText('Mulailah dari tugasnya sebagai arsiparis.', { exact: true })).toBeVisible();
  expect(prompt).toContain('Arsiparis kota.');
  expect(prompt).not.toContain('Raka kehilangan tangan kiri.');
});

test('relationship discussion distinguishes recorded edges from scene evidence and preserves both on retry', async ({ page }) => {
  const offer = 'Raka menyerahkan peta kepada Si Kelabu dan memintanya memilih jalan.';
  const distant = 'Nara mengawasi perahu dari dermaga seberang.';
  await page.evaluate(async ({ offer, distant }) => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.codex.bulkAdd([
      { id: 3, projectId: 1, name: 'Jati', category: 'character', description: '', aliases: ['Si Kelabu'], tags: [] },
      { id: 4, projectId: 1, name: 'Nara', category: 'character', description: '', aliases: [], tags: [] },
    ]);
    await db.chapters.add({ id: 20, projectId: 1, order: 3, title: 'Penyeberangan',
      content: `<p>${offer}</p><hr><p>${distant}</p>`, lastModified: 1 });
  }, { offer, distant });
  const prompts: { role: string; content: string }[][] = [];
  await page.route('**/api/ai/proxy', route => {
    prompts.push(route.request().postDataJSON().body.messages);
    const frame = { choices: [{ delta: { content: 'Mari periksa adegan penyerahan peta.' }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.goto('/');
  await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Raka', exact: true }) }).click();
  await page.getByRole('button', { name: 'Kembangkan Raka di Lokakarya' }).click();
  await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill('Bagaimana hubungan Raka dengan karakter lain?');
  await page.getByRole('button', { name: 'Kirim pesan' }).click();
  await expect(page.getByText('Mari periksa adegan penyerahan peta.')).toBeVisible();
  const request = prompts[0].at(-1)!.content;
  expect(request).toContain('Raka (Sekutu) -> Mira');
  expect(request).toContain(offer);
  expect(request).toContain('Jati');
  expect(request).not.toContain(distant);
  expect(prompts[0].some(message => message.content.includes('Support each observed interaction'))).toBe(true);
  const records = page.locator('summary').filter({ hasText: 'Relasi tercatat saat dikirim' });
  await records.click();
  await expect(records.locator('..').getByText('Raka (Sekutu) -> Mira', { exact: true })).toBeVisible();
  await page.locator('summary').filter({ hasText: 'Bab yang dipakai' }).click();
  await expect(page.locator('blockquote').filter({ hasText: offer }).last()).toBeVisible();
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    if (await db.relationships.count() !== 1) throw new Error('Diskusi mengubah relasi Codex.');
    await db.relationships.clear();
  });
  await page.getByRole('button', { name: 'Regenerasi' }).click();
  await expect.poll(() => prompts.length).toBe(2);
  expect(prompts[1].at(-1)!.content).toEqual(request);
  await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill('Bagaimana hubungan Raka dengan Nara?');
  await page.getByRole('button', { name: 'Kirim pesan' }).click();
  await expect.poll(() => prompts.length).toBe(3);
  const withoutEvidence = prompts[2].at(-1)!.content;
  expect(withoutEvidence).toContain('Belum ada relasi langsung yang tercatat.');
  expect(withoutEvidence).not.toContain('Raka (Sekutu) -> Mira');
  expect(withoutEvidence).not.toContain(offer);
  expect(withoutEvidence).not.toContain(distant);
  await expect(page.getByText('Tanpa cuplikan bab dalam cakupan saat dikirim.')).toBeVisible();
});

for (const width of [1280, 390]) {
  test(`browses sources locally and sends selected chapters at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    const prompts: string[] = [];
    await page.route('**/api/ai/proxy', route => {
      prompts.push(route.request().postDataJSON().body.messages.at(-1).content);
      const frame = { choices: [{ delta: { content: 'Periksa tindakan Raka setelah pulih.' }, finish_reason: 'stop' }] };
      return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
    });
    await page.goto('/');
    if (width < 768) await page.getByRole('complementary').getByRole('button', { name: 'Codex', exact: true }).click();
    await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Raka', exact: true }) }).click();
    await page.getByRole('button', { name: 'Kembangkan Raka di Lokakarya' }).click();
    const toggle = page.locator('summary').filter({ hasText: 'Kemunculan di naskah' });
    await toggle.click();
    await expect(page.getByText(/2 bab memuat nama atau alias/)).toBeVisible();
    const evidence = page.locator('details').filter({ has: toggle });
    const alias = evidence.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Bab 14', exact: true }) });
    await expect(alias.getByText('Ringkasan dari kutipan')).toBeVisible();
    await expect(alias.getByText('Setelah dirawat, Sang Penjaga pulih.', { exact: true }).first()).toBeVisible();
    await evidence.getByText('Batasi bab sumber', { exact: true }).click();
    await evidence.getByLabel('Batasi pada bab pilihan').check();
    await evidence.getByRole('checkbox', { name: /Bab 12/ }).uncheck();
    await evidence.getByText('Telusuri semua bab yang menyebut entitas', { exact: true }).click();
    const occurrence = evidence.locator('summary').filter({ hasText: 'Bab 12 · 1 kemunculan' });
    await occurrence.click();
    await occurrence.locator('..').getByText('Lihat kutipan (1)').click();
    await expect(occurrence.locator('..').locator('blockquote')).toHaveText('Raka kehilangan tangan kiri.');
    await evidence.getByText('Tambahkan bab rujukan', { exact: true }).click();
    await evidence.getByRole('combobox', { name: 'Bab rujukan', exact: true }).selectOption('15');
    await evidence.getByLabel('Cari dalam bab').fill('busurnya');
    await evidence.getByRole('button', { name: 'Pakai kutipan' }).click();
    expect(prompts).toHaveLength(0);
    await toggle.click();
    await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill('Apa yang dilakukan Raka setelah pulih?');
    await page.getByRole('button', { name: 'Kirim pesan' }).click();
    await expect(page.getByText('Periksa tindakan Raka setelah pulih.')).toBeVisible();
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('Sang Penjaga pulih.');
    expect(prompts[0]).toContain('Ia kembali memegang busurnya.');
    expect(prompts[0]).not.toContain('Raka kehilangan tangan kiri.');
    const citation = page.locator('summary').filter({ hasText: 'Bab yang dipakai' });
    await expect(citation).toContainText('Bab 14');
    await expect(citation).toContainText('Bab 15');
    await citation.click();
    await expect(page.locator('details[open] blockquote').filter({ hasText: 'Ia kembali memegang busurnya.' }).last()).toBeVisible();
  });
}
