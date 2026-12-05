import { expect, test } from '@playwright/test';

import type { SessionMode } from '../src/types';

declare global {
  interface Window {
    outputRequests: number[];
    replyChunk: (text: string, reason?: string) => void;
    studioStreams: Record<string, (text: string, finish?: boolean) => void>;
  }
}

test('A02 keeps the session provider in Diskusi AI and Lokakarya until the writer chooses again', async ({ context, page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.route('**/api/ai/providers', route => route.fulfill({ json: { providers: ['openai'] } }));
  const requests: Array<{ provider: string; key: string | undefined }> = [];
  const quote = 'Surat biru diam di atas meja.';
  await page.route('**/api/ai/proxy', route => {
    requests.push({ provider: route.request().postDataJSON().provider, key: route.request().headers()['x-api-key'] });
    const frame = { choices: [{ delta: { content: quote }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.route('**/__seed_a02', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_a02');
  await page.evaluate(async () => {
    localStorage.setItem('aether_view_mode', 'brainstorm');
    localStorage.setItem('ai_key_storage', 'session');
    localStorage.setItem('ai_provider', 'groq');
    sessionStorage.setItem('ai_key_groq', 'synthetic-session-key');
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel A02', description: '', createdAt: 1, lastOpened: 1 });
    await db.chatSessions.add({ projectId: 1, title: 'Sesi A02', kind: 'studio', lastMessageAt: 2, messages: [] });
  });
  await page.goto('/');
  await page.getByText('Sesi A02', { exact: true }).click();
  const chooser = page.getByTitle('Pilih provider AI');
  await expect(chooser).toHaveText('Groq');
  const draft = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
  const send = page.getByRole('button', { name: 'Kirim Ide' });
  await draft.fill('Apa isi surat itu?');
  await send.click();
  const reply = page.locator('.markdown-body p').filter({ hasText: quote });
  await expect(reply).toBeVisible();
  await reply.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
  });
  await page.getByRole('button', { name: 'Bawa ke Lokakarya' }).click();
  await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill('Kembangkan benda ini.');
  await page.getByRole('button', { name: 'Kirim pesan' }).click();
  await expect.poll(() => requests).toEqual([
    { provider: 'groq', key: 'synthetic-session-key' },
    { provider: 'groq', key: 'synthetic-session-key' },
  ]);
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();

  await draft.fill('Draf setelah kunci dihapus.');
  await page.evaluate(() => {
    sessionStorage.removeItem('ai_key_groq');
    window.dispatchEvent(new Event('storage'));
  });
  await expect(page.getByText('Penyedia pilihan tidak tersedia.', { exact: false })).toBeVisible();
  await expect(chooser).toHaveText('Groq');
  await expect(send).toBeDisabled();
  await draft.press('Enter');
  await expect(draft).toHaveValue('Draf setelah kunci dihapus.');
  expect(requests).toHaveLength(2);
  await chooser.click();
  await page.getByRole('button', { name: 'Openai', exact: true }).click();
  await send.click();
  await expect.poll(() => requests[2]).toEqual({ provider: 'openai', key: undefined });
});

test('Diskusi AI sends the response instructions for the active conversation mode', async ({ context, page, baseURL }) => {
  const cases: { title: string; mode?: SessionMode; question: string; instructions: string[] }[] = [
    {
      title: 'Sesi prosa',
      mode: 'prose-review',
      question: 'What effect does this line have? “Nara sangat takut. Ia takut sekali.”',
      instructions: ['quote the exact words from the manuscript', 'effect on the reader', 'one short example revision', 'ask the author to attach or paste it'],
    },
    {
      title: 'Sesi plot',
      mode: 'plot-check',
      question: 'Apakah Nara sampai terlalu cepat kalau gerbang tutup saat senja?',
      instructions: [
        'Identify the source of each finding', 'Cite a passage only if its text is available',
        'Open with exactly one verdict for the main question', 'Konsisten: the available evidence',
        'Kontradiksi: the available evidence', 'Belum bisa dipastikan: a decisive fact',
        'Keep the opening and conclusion aligned', 'Never infer the order of events from chapter numbers alone',
        'For open-ended plot questions, answer in a format that suits the question',
      ],
    },
    {
      title: 'Sesi ide',
      mode: 'brainstorm',
      question: 'Usulkan cara Nara masuk setelah gerbang tutup. Answer in English.',
      instructions: ['Answer direct questions directly', 'Use established lore when relevant', 'label new ideas as proposals'],
    },
    {
      title: 'Sesi lama',
      question: 'Apa yang bisa dilakukan Nara?',
      instructions: ['label new ideas as proposals'],
    },
  ];
  const requests: { system: string; user: string }[] = [];
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'brainstorm');
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
  });
  await page.route('**/api/ai/proxy', route => {
    const { messages } = route.request().postDataJSON().body;
    requests.push({ system: messages[0].content, user: messages.at(-1).content });
    const frame = { choices: [{ delta: { content: 'Balasan simulasi.' }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.route('**/__seed_discussion_modes', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_discussion_modes');
  await page.evaluate(async sessions => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
    await db.chatSessions.bulkAdd(sessions.map(({ title, mode }, index) => ({
      projectId: 1, kind: 'studio', title, mode, smartAutoEnabled: false, lastMessageAt: index + 1, messages: [],
    })));
  }, cases.map(({ title, mode }) => ({ title, mode })));
  await page.goto('/');

  for (const [index, { title, question, instructions }] of cases.entries()) {
    await page.getByText(title, { exact: true }).click();
    await page.getByPlaceholder('Sampaikan ide liar Anda di sini...').fill(question);
    await page.getByRole('button', { name: 'Kirim Ide' }).click();
    await expect(page.getByText('Balasan simulasi.', { exact: true })).toBeVisible();
    expect(requests).toHaveLength(index + 1);
    expect(requests[index].user).toContain(question);
    expect(requests[index].system).toContain("language of the author's question unless the author explicitly requests another language");
    expect(requests[index].system).toContain('preserve the language and structure of that reply');
    expect(requests[index].system).toContain('Choose the Markdown structure that suits the question');
    for (const instruction of instructions) expect(requests[index].system).toContain(instruction);
    if (cases[index].mode !== 'plot-check') expect(requests[index].system).not.toContain('Open with exactly one verdict');
  }
});

test('Diskusi AI uses the current question for Smart Auto and shows the sent excerpt', async ({ context, page, baseURL }) => {
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'brainstorm');
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
  });
  let prompt = '';
  let sentCount = 0;
  await page.route('**/api/ai/proxy', route => {
    prompt = route.request().postDataJSON().body.messages.at(-1).content;
    const frame = { choices: [{ delta: { content: `Konteks ${++sentCount} diterima.` }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.route('**/__seed_smart_auto', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_smart_auto');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
    await db.chapters.bulkAdd([
      { id: 1, projectId: 1, title: 'Bab dua adegan', order: 1, lastModified: 1,
        content: '<p>Mercusuar menyala di ujung teluk.</p><hr><p>Perpustakaan menyimpan peta tua.</p>', summary: 'Peta ditemukan.' },
      { id: 2, projectId: 1, title: 'Bab observatorium', order: 2, lastModified: 1,
        content: '<p>' + 'Observatorium memantau langit. '.repeat(140) + '</p>' },
    ]);
    await db.chatSessions.add({ id: 1, projectId: 1, kind: 'studio', mode: 'plot-check', title: 'Sesi Smart Auto',
      activeChapterId: 1, smartAutoEnabled: true, lastMessageAt: 1, messages: [] });
  });
  await page.goto('/');
  await page.getByText('Sesi Smart Auto', { exact: true }).click();
  const composer = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
  await expect(page.getByText('Cuplikan otomatis', { exact: true })).toBeVisible();
  await composer.fill('Mercusuar');
  await expect(page.getByText('Scene 1', { exact: true })).toBeVisible();
  await composer.evaluate(element => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(element, 'Perpustakaan');
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await composer.press('Enter');
  await expect(page.getByText('Konteks 1 diterima.', { exact: true })).toBeVisible();
  expect(prompt).toContain('Perpustakaan menyimpan peta tua.');
  expect(prompt).not.toContain('Mercusuar menyala di ujung teluk.');
  await page.getByText('Konteks permintaan', { exact: true }).click();
  const firstSource = page.getByText('Naskah · Bab dua adegan', { exact: true });
  await firstSource.click();
  const sent = firstSource.locator('..').locator('pre');
  await expect(sent).toContainText('Perpustakaan menyimpan peta tua.');
  expect(prompt).toContain((await sent.textContent())!);

  await composer.fill('Mercusuar');
  await expect(page.getByText('Scene 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Bab dua adegan', exact: true }).click();
  await page.getByRole('button', { name: 'Bab observatorium', exact: true }).click();
  await composer.press('Enter');
  await expect(page.getByText('Konteks 2 diterima.', { exact: true })).toBeVisible();
  await page.getByText('Konteks permintaan', { exact: true }).last().click();
  const source = page.getByText('Naskah · Bab observatorium', { exact: true });
  await source.click();
  const excerpt = await source.locator('..').locator('pre').textContent();
  expect(excerpt).toContain('Observatorium memantau langit.');
  expect(excerpt).toContain('Bab dua adegan: Peta ditemukan.');
  expect(excerpt!.length).toBeGreaterThan(3000);
  expect(prompt).toContain(excerpt);
});

test('Diskusi AI sends Linimasa by choice and reuses the recorded attachment', async ({ context, page, baseURL }) => {
  const question = 'Bab 12: Raka kehilangan tangan kiri. Bab 15: Raka memegang busur dengan tangan kiri. Apakah ini kontradiksi?';
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'brainstorm');
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
  });
  const prompts: string[] = [];
  await page.route('**/api/ai/proxy', route => {
    prompts.push(route.request().postDataJSON().body.messages.at(-1).content);
    const frame = { choices: [{ delta: { content: `Balasan kronologi ${prompts.length}.` }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.route('**/__seed_plot_timeline', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_plot_timeline');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.bulkAdd([1, 2].map(id => ({ id, name: `Novel ${id}`, description: '', createdAt: 1, lastOpened: 3 - id })));
    await db.timeline.bulkAdd([
      { id: 1, projectId: 1, title: 'Raka terluka', eventDate: 'Hari 10', description: 'Raka kehilangan tangan kiri di Bab 12.', type: 'plot', order: 1 },
      { id: 2, projectId: 2, title: 'Rahasia novel lain', description: 'Proyek lain.', type: 'plot', order: 1 },
      { id: 3, projectId: 1, title: 'Raka berlatih memanah', eventDate: 'Hari 3', description: 'Bab 15 adalah kilas balik.', type: 'plot', order: 0 },
    ]);
    await db.chatSessions.bulkAdd(['Tanpa tanggal', 'Kilas balik', 'Sesudah cedera'].map((title, index) => ({
      projectId: 1, kind: 'studio', mode: 'plot-check', title, lastMessageAt: index + 1, messages: [],
    })));
  });
  await page.goto('/');
  await page.getByText('Tanpa tanggal', { exact: true }).click();
  const composer = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
  await composer.fill(question);
  await composer.press('Enter');
  await expect(page.getByText('Balasan kronologi 1.')).toBeVisible();
  expect(prompts[0]).toBe(`USER MESSAGE: ${question}`);
  await page.getByText('Konteks permintaan', { exact: true }).click();
  await expect(page.getByText('Tidak ada cuplikan atau ringkasan bab yang dikirim.')).toBeVisible();

  await page.getByText('Kilas balik', { exact: true }).click();
  await composer.fill(question);
  await page.getByTitle('Lampirkan Lore', { exact: true }).click();
  await page.getByRole('button', { name: 'Lampirkan Linimasa' }).click();
  await composer.press('Enter');
  await expect(page.getByText('Balasan kronologi 2.')).toBeVisible();
  await page.getByText('Konteks permintaan', { exact: true }).click();
  const source = page.locator('summary').filter({ hasText: /^Linimasa$/ });
  await source.click();
  const attached = await source.locator('..').locator('pre').textContent();
  expect(attached).toContain('Raka terluka');
  expect(attached).toContain('[Hari 3] Raka berlatih memanah');
  expect(attached).toContain('[Hari 10] Raka terluka');
  expect(prompts[1]).toContain(attached);
  expect(prompts[1]).not.toMatch(/@linimasa|Rahasia novel lain/);

  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.timeline.update(3, { eventDate: 'Hari 14', order: 2, description: 'Bab 15 berlangsung setelah cedera. Raka masih kehilangan tangan kirinya dan tidak mengenakan prostesis.' });
  });
  await page.getByRole('button', { name: 'Buat Ulang', exact: true }).click();
  await expect(page.getByText('Balasan kronologi 3.')).toBeVisible();
  expect(prompts[2]).toBe(prompts[1]);

  await page.getByText('Sesudah cedera', { exact: true }).click();
  await composer.fill(question);
  await page.getByTitle('Lampirkan Lore', { exact: true }).click();
  await page.getByRole('button', { name: 'Lampirkan Linimasa' }).click();
  await composer.press('Enter');
  await expect(page.getByText('Balasan kronologi 4.')).toBeVisible();
  expect(prompts[3]).toContain('[Hari 14] Raka berlatih memanah');
  expect(prompts[3]).toContain('Raka masih kehilangan tangan kirinya dan tidak mengenakan prostesis.');
  expect(prompts[3]).not.toContain('[Hari 3]');
});

test('Diskusi AI sends several chapter references and preserves the exact excerpts on retry', async ({ context, page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'brainstorm');
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
  });
  const prompts: string[] = [];
  await page.route('**/api/ai/proxy', route => {
    prompts.push(route.request().postDataJSON().body.messages.at(-1).content);
    const frame = { choices: [{ delta: { content: `Balasan rujukan ${prompts.length}.` }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.route('**/__seed_chapter_references', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_chapter_references');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
    await db.chapters.bulkAdd([
      { id: 12, title: 'Bab 12 Cedera', content: '<p>Tangan kiri Raka putus.</p>' },
      { id: 14, title: 'Bab 14 Penyembuhan', content: '<p>Tangan kiri Raka sudah pulih.</p>' },
      { id: 15, title: 'Bab 15 Latihan', content: '<p>Raka kembali menggenggam busur.</p>' },
      { id: 16, title: 'Bab 16 Kosong', content: '' },
      ...[17, 18, 19, 20, 21, 22].map(id => ({ id, title: `Bab ${id} Panjang`, content: `<p>${'Raka berjalan melalui hutan. '.repeat(150)}</p>` })),
    ].map((chapter, order) => ({ ...chapter, projectId: 1, order, lastModified: 1 })));
    await db.chatSessions.add({ projectId: 1, kind: 'studio', mode: 'plot-check', title: 'Bukti Raka', activeChapterId: 15,
      smartAutoEnabled: true, lastMessageAt: 1, messages: [{ role: 'model', content: 'Mari berdiskusi.', timestamp: 1 }] });
  });
  await page.goto('/');
  const openSession = async () => {
    await page.getByRole('complementary').getByRole('button', { name: 'Diskusi AI' }).click();
    await page.getByText('Bukti Raka', { exact: true }).click();
  };
  await openSession();
  const composer = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
  await composer.fill('Apakah perubahan kondisi tangan kiri Raka konsisten?');
  await page.getByRole('button', { name: 'Bab 15 Latihan', exact: true }).click();
  await page.getByRole('button', { name: 'Tambah bab rujukan' }).click();
  const search = page.getByRole('searchbox', { name: 'Cari bab rujukan' });
  await search.fill('penyembuhan');
  await page.getByRole('checkbox', { name: 'Bab 14 Penyembuhan' }).check();
  await search.clear();
  for (const title of ['Bab 15 Latihan', 'Bab 12 Cedera', 'Bab 16 Kosong', ...[17, 18, 19, 20, 21, 22].map(id => `Bab ${id} Panjang`)]) {
    await page.getByRole('checkbox', { name: title, exact: true }).check();
  }
  await page.getByRole('button', { name: 'Selesai', exact: true }).click();
  const chips = page.getByRole('group', { name: 'Bab rujukan' });
  await chips.getByRole('button', { name: 'Lepas rujukan Bab 22 Panjang' }).click();
  await expect(chips.getByRole('button')).toHaveCount(9);
  await page.reload();
  await openSession();
  await expect(chips.getByRole('button')).toHaveCount(9);
  await expect(page.getByRole('button', { name: 'Bab 15 Latihan', exact: true })).toHaveAccessibleDescription('Bab ini jadi rujukan');
  await page.getByRole('button', { name: 'Kirim Ide' }).click();
  await expect(page.getByText('Balasan rujukan 1.')).toBeVisible();
  await expect(chips).toHaveCount(0);
  expect(prompts[0]).toMatch(/\[BAB RUJUKAN: Bab 12 Cedera\][\s\S]*\[BAB RUJUKAN: Bab 14 Penyembuhan\][\s\S]*\[BAB RUJUKAN: Bab 15 Latihan\]/);
  expect(prompts[0].match(/Raka kembali menggenggam busur\./g)).toHaveLength(1);
  expect(prompts[0]).not.toMatch(/BAB RUJUKAN: Bab (16|21|22)/);
  const references = prompts[0].slice('DRAFT:\n"""\n'.length, prompts[0].indexOf('\n"""\n\nUSER MESSAGE:'));
  expect(references.length).toBeLessThanOrEqual(12_000);
  await page.getByText('Konteks permintaan', { exact: true }).click();
  for (const title of ['Bab 12 Cedera', 'Bab 14 Penyembuhan', 'Bab 15 Latihan']) {
    const source = page.getByText(`Naskah · ${title}`, { exact: true });
    await source.click();
    expect(prompts[0]).toContain(await source.locator('..').locator('pre').textContent());
  }
  await expect(page.getByText('Bab 16 Kosong · Tidak ada teks untuk dilampirkan')).toBeVisible();
  await expect(page.getByText('Bab 21 Panjang · Melebihi batas lampiran')).toBeVisible();
  const longSource = page.getByText('Naskah · Bab 17 Panjang', { exact: true });
  await longSource.click();
  await expect(longSource.locator('..')).toContainText('Cuplikan dipotong');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.chapters.update(14, { content: '<p>Penyembuhan dibatalkan.</p>' });
  });
  await page.getByRole('button', { name: 'Buat Ulang' }).click();
  await expect(page.getByText('Balasan rujukan 2.')).toBeVisible();
  expect(prompts[1]).toBe(prompts[0]);
});

test('Nova archives a deleted chapter conversation in the editor history', async ({ context, page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'write');
    localStorage.setItem('ai_local_only', 'true');
  });
  await page.route('**/__seed_nova_archive', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_nova_archive');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
    await db.chapters.bulkAdd([
      { id: 1, projectId: 1, title: 'Bab aktif', content: '<p>Naskah yang sedang ditulis.</p>', order: 0, lastModified: 1 },
      { id: 2, projectId: 1, title: 'Bab asal', content: '<p>Naskah bab asal.</p>', order: 1, lastModified: 1 },
    ]);
    await db.chatSessions.bulkAdd([
      { projectId: 1, chapterId: 2, kind: 'scribble', title: 'Percakapan adegan', lastMessageAt: 2, messages: [
        { id: 'a', role: 'user', content: 'Apa alasan Aruna?', timestamp: 1 },
        { id: 'b', role: 'model', content: 'Aruna menjaga pintu gerbang.', timestamp: 2 },
      ] },
      { projectId: 1, kind: 'scribble', title: 'Lore proyek', lastMessageAt: 3, messages: [] },
    ]);
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Asisten AI', exact: true }).and(page.locator('[aria-pressed]')).click();
  const history = page.getByRole('region', { name: 'Riwayat Nova' });
  await page.getByRole('button', { name: 'Riwayat', exact: true }).click();
  await history.getByRole('button', { name: 'Semua bab' }).click();
  await history.getByRole('button', { name: /Percakapan adegan.*Bab asal/ }).click();
  await expect(history.getByRole('button', { name: 'Lanjutkan di Bab asal' })).toBeVisible();

  await page.evaluate(async () => {
    const path = '/src/services/chapterOperations.ts';
    const { changeChapters }: typeof import('../src/services/chapterOperations') = await import(path);
    await changeChapters(1, 'delete', 2);
  });
  await expect(history.getByText('Bab dihapus · Bab asal', { exact: true })).toBeVisible();
  await expect(history.getByText('Aruna menjaga pintu gerbang.', { exact: true })).toBeVisible();
  await expect(history.getByRole('button', { name: /Lanjutkan di/ })).toHaveCount(0);
  await expect(page.locator('.tiptap')).toHaveText('Naskah yang sedang ditulis.');
  await history.getByRole('button', { name: 'Kembali ke riwayat' }).click();
  await expect(history.getByRole('button', { name: /Percakapan adegan.*Bab dihapus.*Bab asal/ })).toBeVisible();
  await history.getByRole('button', { name: 'Bab ini', exact: true }).click();
  await expect(history.getByText('Percakapan adegan', { exact: true })).toHaveCount(0);

  const workspace = page.getByRole('navigation', { name: 'Ruang Kerja' });
  await workspace.getByRole('button', { name: 'Dunia & Lore', exact: true }).click();
  await workspace.getByRole('button', { name: 'Codex', exact: true }).click();
  await page.getByRole('main').getByRole('button', { name: 'Asisten AI', exact: true }).click();
  await page.getByRole('main').getByRole('button', { name: 'Riwayat', exact: true }).click();
  const codexHistory = page.getByRole('main').getByRole('region', { name: 'Riwayat Nova' });
  await expect(codexHistory.getByRole('button', { name: 'Lore proyek', exact: true })).toBeVisible();
  await expect(codexHistory.getByText('Percakapan adegan', { exact: true })).toHaveCount(0);
});

test('Nova protects the same conversation across tabs and allows another session to answer', async ({ context, page, baseURL }) => {
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await context.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'codex');
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
  });
  await context.route('**/__seed_nova_tabs', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_nova_tabs');
  const sessionId = await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
    return db.chatSessions.add({ projectId: 1, kind: 'scribble', title: 'Topik bersama', lastMessageAt: 1,
      messages: [{ role: 'user', content: 'Topik bersama', timestamp: 1 }, { role: 'model', content: 'Balasan lama', timestamp: 2 }] });
  });
  const release = Promise.withResolvers<void>();
  const requests: string[] = [];
  await context.route('**/api/ai/proxy', async route => {
    const question: string = route.request().postDataJSON().body.messages.at(-1).content;
    requests.push(question);
    const first = question.endsWith('Pertanyaan A');
    if (first) await release.promise;
    const reply = first ? 'Balasan A' : question.endsWith('Topik terpisah') ? 'Balasan terpisah' : 'Balasan B';
    const frame = { choices: [{ delta: { content: reply }, finish_reason: 'stop' }] };
    await route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify(frame) + '\n\n' });
  });
  const second = await context.newPage();
  try {
    for (const tab of [page, second]) {
      await tab.goto('/');
      await tab.getByRole('main').getByRole('button', { name: 'Asisten AI', exact: true }).click();
      await expect(tab.getByText('Balasan lama', { exact: true })).toBeVisible();
    }
    const firstInput = page.getByPlaceholder('Tanyakan apa saja tentang lore-mu...');
    const secondInput = second.getByPlaceholder('Tanyakan apa saja tentang lore-mu...');
    await firstInput.fill('Pertanyaan A');
    await firstInput.press('Enter');
    await expect.poll(() => requests.length).toBe(1);

    await secondInput.fill('Pertanyaan B');
    await secondInput.press('Enter');
    await expect(second.getByText('Nova sedang menjawab di tab lain. Coba lagi setelah balasannya selesai.')).toBeVisible();
    await expect(secondInput).toHaveValue('Pertanyaan B');
    expect(requests).toHaveLength(1);

    await second.getByRole('button', { name: 'Percakapan baru', exact: true }).click();
    await secondInput.fill('Topik terpisah');
    await secondInput.press('Enter');
    await expect(second.getByText('Balasan terpisah', { exact: true })).toBeVisible();
    await second.getByRole('button', { name: 'Riwayat', exact: true }).click();
    await second.getByRole('region', { name: 'Riwayat Nova' }).getByRole('button', { name: 'Topik bersama', exact: true }).click();
    await expect(secondInput).toHaveValue('Pertanyaan B');

    release.resolve();
    await expect(page.getByText('Balasan A', { exact: true })).toBeVisible();
    await expect(second.getByText('Balasan A', { exact: true })).toBeVisible();
    await secondInput.press('Enter');
    await expect(second.getByText('Balasan B', { exact: true })).toBeVisible();
    const stored = await page.evaluate(async id => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      return (await db.chatSessions.get(id))?.messages.map(message => message.content);
    }, sessionId);
    expect(stored).toEqual(['Topik bersama', 'Balasan lama', 'Pertanyaan A', 'Balasan A', 'Pertanyaan B', 'Balasan B']);
  } finally {
    release.resolve();
  }
});

test('Nova Codex reuses an optional chapter excerpt and highlights it in the source editor', async ({ context, page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'codex');
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
  });
  const inquiries: string[] = [];
  await page.route('**/api/ai/proxy', route => {
    inquiries.push(route.request().postDataJSON().body.messages.at(-1).content);
    const count = inquiries.length;
    const frame = { choices: [{ delta: { content: count === 1 ? 'Balasan lore' : count === 2 ? 'Balasan naskah' : 'bersambung.' },
      finish_reason: count === 2 ? 'length' : 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify(frame) + '\n\n' });
  });
  await page.route('**/__seed_nova_excerpt', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_nova_excerpt');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
    await db.chapters.bulkAdd([
      { id: 1, projectId: 1, title: 'Bab aktif', content: '<p>Cuplikan bab lain.</p>', order: 0, lastModified: 1 },
      { id: 2, projectId: 1, title: 'Bab sumber', content: '<p><em>Aruna</em>, sang penjaga, membawa <strong>segel perak</strong>.</p><p>Penjaga menutup gerbang.</p>', order: 1, lastModified: 1 },
    ]);
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
  await page.setViewportSize({ width: 390, height: 780 });
  const open = page.getByRole('main').getByRole('button', { name: 'Asisten AI', exact: true });
  await open.click();
  const input = page.getByPlaceholder('Tanyakan apa saja tentang lore-mu...');
  await input.fill('Apa yang diketahui tentang Aruna?');
  await input.press('Enter');
  await expect(page.getByText('Balasan lore', { exact: true })).toBeVisible();
  expect(inquiries[0]).not.toContain('BAB RUJUKAN');
  const picker = page.getByRole('button', { name: 'Tambah bab rujukan', exact: true });
  await picker.click();
  await expect(input).toBeInViewport({ ratio: 1 });
  await page.getByRole('searchbox', { name: 'Cari bab rujukan' }).fill('sumber');
  await page.getByRole('list', { name: 'Daftar bab rujukan' }).getByRole('button', { name: 'Bab sumber' }).click();
  await input.fill('Apa yang dibawa Aruna?');
  await input.press('Enter');
  await expect(page.getByText('Balasan naskah', { exact: true })).toBeVisible();
  await expect(picker).toBeEnabled();
  await page.getByRole('button', { name: 'Lanjutkan jawaban' }).click();
  await expect(page.getByText('Balasan naskah bersambung.', { exact: true })).toBeVisible();
  for (const inquiry of inquiries.slice(1)) {
    expect(inquiry).toContain('[BAB RUJUKAN: Bab sumber]');
    expect(inquiry).toContain('Aruna, sang penjaga, membawa segel perak.');
    expect(inquiry).not.toContain('Cuplikan bab lain.');
  }
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.chapters.update(2, { title: 'Bab sumber baru' });
  });
  await page.getByRole('button', { name: 'Tutup asisten' }).click();
  await open.click();
  const original = page.locator('summary').getByText('Konteks permintaan', { exact: true });
  await original.first().click();
  await expect(page.getByRole('button', { name: 'Sorot di editor' })).toHaveCount(0);
  await original.first().click();
  await original.last().click();
  await page.getByText('Naskah · Bab sumber', { exact: true }).click();
  await expect(page.locator('pre').getByText(/Aruna, sang penjaga, membawa segel perak\./)).toBeVisible();
  await page.getByRole('button', { name: 'Sorot di editor', exact: true }).click();
  const editor = page.locator('.tiptap[contenteditable="true"]');
  await expect(editor).toContainText('Aruna, sang penjaga, membawa segel perak.');
  const highlighted = editor.locator('[data-nova-manuscript-highlight]');
  const firstParagraphHighlights = editor.locator('p').first().locator('[data-nova-manuscript-highlight]');
  await expect.poll(async () => (await firstParagraphHighlights.allTextContents()).join(''))
    .toBe('Aruna, sang penjaga, membawa segel perak.');
  await expect(editor.locator('p').nth(1).locator('[data-nova-manuscript-highlight]')).toHaveText('Penjaga menutup gerbang.');
  await expect(highlighted).toHaveCount(0, { timeout: 7000 });

  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    const session = await db.chatSessions.where('projectId').equals(1).and(row => row.kind === 'scribble' && row.chapterId === undefined).first();
    const reference = session?.messages.find(message => message.requestSnapshot?.chapterReferences?.length)
      ?.requestSnapshot?.chapterReferences?.[0];
    if (!session?.id || !reference?.text) throw new Error('Cuplikan uji tidak tersedia');
    reference.text = reference.text.replace('Aruna,', 'Aruna ,').replace('segel perak.', 'segel perak .');
    await db.chatSessions.update(session.id, { messages: session.messages });
  });
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.reload();
  await open.click();
  await original.last().click();
  await page.getByText('Naskah · Bab sumber', { exact: true }).click();
  await expect(page.locator('pre').getByText(/Aruna , sang penjaga, membawa segel perak \./)).toBeVisible();
  await page.getByRole('button', { name: 'Sorot di editor', exact: true }).click();
  await expect.poll(async () => (await firstParagraphHighlights.allTextContents()).join(''))
    .toBe('Aruna, sang penjaga, membawa segel perak.');

  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.chapters.update(2, { content: '<p>Bab telah disunting.</p>', lastModified: Date.now() });
  });
  await page.reload();
  await open.click();
  await original.last().click();
  await page.getByText('Naskah · Bab sumber', { exact: true }).click();
  await expect(page.locator('pre').getByText(/Aruna , sang penjaga, membawa segel perak \./)).toBeVisible();
  await page.getByRole('button', { name: 'Sorot di editor', exact: true }).click();
  await expect(editor).toContainText('Bab telah disunting.');
  await expect(page.getByText(/Cuplikan ini sudah berubah/)).toBeVisible();
  await expect(highlighted).toHaveCount(0);
});

for (const width of [1280, 390]) {
  test(`Diskusi AI keeps the composer compact with all attachments at ${width}px`, async ({ context, page, baseURL }, testInfo) => {
    await page.setViewportSize({ width, height: 850 });
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    await page.addInitScript(() => {
      localStorage.setItem('aether_view_mode', 'brainstorm');
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('ollama_enabled', 'true');
      localStorage.setItem('ai_provider', 'ollama');
    });
    let prompt = '';
    await page.route('**/api/ai/proxy', route => {
      prompt = route.request().postDataJSON().body.messages.at(-1).content;
      const frame = { choices: [{ delta: { content: 'Konteks lengkap diterima.' }, finish_reason: 'stop' }] };
      return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
    });
    await page.route('**/__seed_composer_layout', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_composer_layout');
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
      await db.chapters.bulkAdd([
        [12, 'Bab 12 - Gerbang Utara', 'Raka kehilangan tangan kirinya.'],
        [14, 'Bab 14 Penyembuhan', 'Tangan Raka pulih.'],
        [15, 'Bab 15 - Lapangan Latihan', 'Raka menggenggam busur.'],
      ].map(([id, title, text], order) => ({ id: Number(id), title: String(title), content: `<p>${text}</p>`, order, projectId: 1, lastModified: 1 })));
      await db.codex.add({ id: 1, projectId: 1, name: 'Raka', category: 'character', description: 'Penjaga gerbang.', tags: [], aliases: [] });
      await db.timeline.add({ projectId: 1, title: 'Raka sembuh', description: 'Penyembuh memulihkan tangan Raka.', order: 0, type: 'plot' });
      await db.chatSessions.add({ projectId: 1, title: 'Uji kolom obrolan', activeChapterId: 12, kind: 'studio', mode: 'plot-check',
        lastMessageAt: 1, messages: [], draft: {
          input: '@chapter-excerpt @linimasa ', attachedCodexIds: [1], attachedChapterIds: [12, 14, 15], revision: 'draft-1',
        } });
    });
    await page.goto('/');
    if (width === 390) await page.getByRole('complementary').getByRole('button', { name: 'Diskusi AI' }).click();
    await page.getByText('Uji kolom obrolan', { exact: true }).click();

    const composer = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
    const tray = page.getByRole('group', { name: 'Lampiran pesan' });
    const toolbar = page.getByRole('group', { name: 'Kontrol pesan' });
    const chapter = toolbar.getByRole('button', { name: 'Bab 12 - Gerbang Utara', exact: true });
    const send = toolbar.getByRole('button', { name: 'Kirim Ide' });
    const timeline = tray.getByRole('button', { name: 'Lepas Linimasa' });
    await expect(composer).toHaveValue('');
    await expect(tray.getByRole('button')).toHaveCount(6);
    await timeline.click();
    await expect(timeline).toHaveCount(0);
    await page.getByTitle('Lampirkan Lore', { exact: true }).click();
    await page.getByRole('button', { name: 'Lampirkan Linimasa' }).click();
    await composer.pressSequentially('Apakah Raka sudah pulih?');
    await expect(composer).toHaveValue('Apakah Raka sudah pulih?');
    await expect(tray.getByText('Scene 1', { exact: true })).toBeVisible();
    await expect(tray.getByRole('button')).toHaveCount(6);
    const chapterBox = await chapter.boundingBox();
    const sendBox = await send.boundingBox();
    expect(Math.abs((chapterBox!.y + chapterBox!.height / 2) - (sendBox!.y + sendBox!.height / 2))).toBeLessThan(3);
    const frame = toolbar.locator('..');
    if (width === 1280) {
      const tooltip = toolbar.getByText('Rincian Pemakaian Token', { exact: true }).locator('..');
      const themeButton = page.getByRole('button', { name: 'Toggle Theme' });
      await expect(tooltip).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      await themeButton.click();
      await expect(tooltip).toHaveCSS('background-color', 'rgb(30, 41, 59)');
      await themeButton.click();
      await expect(tooltip).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    }
    const frameBox = await frame.boundingBox();
    expect(frameBox!.x).toBeGreaterThanOrEqual(0);
    expect(frameBox!.x + frameBox!.width).toBeLessThanOrEqual(width);
    expect(sendBox!.x + sendBox!.width).toBeLessThanOrEqual(width);
    expect(await frame.evaluate(el => el.scrollWidth)).toBe(await frame.evaluate(el => el.clientWidth));
    await tray.evaluate(el => { el.scrollTop = 0; });
    const trayBox = await tray.boundingBox();
    for (const chip of await tray.getByRole('button').all()) {
      const box = await chip.boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(trayBox!.y + trayBox!.height);
    }
    await frame.screenshot({ path: testInfo.outputPath(`composer-${width}.png`), animations: 'disabled', style: '[role="status"] { visibility: hidden }' });

    await send.click();
    await expect(page.getByText('Konteks lengkap diterima.', { exact: true })).toBeVisible();
    expect(prompt).toContain('Apakah Raka sudah pulih?');
    expect(prompt).toContain('Penjaga gerbang.');
    expect(prompt).toContain('Penyembuh memulihkan tangan Raka.');
    expect(prompt).toContain('[BAB RUJUKAN: Bab 14 Penyembuhan]');
  });
}

test('Diskusi AI restores separate drafts and retries a saved unanswered question after reload', async ({ context, page, baseURL }) => {
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'brainstorm');
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
    const fetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (input === '/api/ai/proxy' && String(init?.body).includes('Pertanyaan arsip') && !sessionStorage.getItem('studio-held')) {
        sessionStorage.setItem('studio-held', 'true');
        return new Promise<Response>(() => {});
      }
      return fetch(input, init);
    };
  });
  const retryPrompts: string[] = [];
  await page.route('**/api/ai/proxy', route => {
    retryPrompts.push(route.request().postDataJSON().body.messages.at(-1).content);
    const frame = { choices: [{ delta: { content: 'Arsip ditemukan.' }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.route('**/__seed_studio_drafts', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_studio_drafts');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
    await db.codex.bulkAdd([
      { id: 1, projectId: 1, category: 'item', name: 'Arsip Garam', description: 'Catatan lama.', aliases: [], tags: [] },
      { id: 2, projectId: 1, category: 'location', name: 'Menara Hujan', description: 'Menara batu.', aliases: [], tags: [] },
    ]);
    await db.chatSessions.bulkAdd(['Diskusi Arsip', 'Diskusi Menara'].map((title, index) => ({
      id: index + 1, projectId: 1, kind: 'studio', mode: 'brainstorm', title, lastMessageAt: 1,
      messages: [{ role: 'model', content: `Pembuka ${title}`, timestamp: 1, isWelcome: true }],
    })));
  });
  await page.goto('/');
  const open = (title: string) => page.getByText(title, { exact: true }).click();
  const composer = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
  const send = page.getByRole('button', { name: 'Kirim Ide' });
  const addLore = async (name: string) => {
    await page.getByTitle('Lampirkan Lore', { exact: true }).click();
    await page.getByRole('button').filter({ has: page.getByText(name, { exact: true }) }).click();
  };
  const readSessions = () => page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    return db.chatSessions.toArray();
  });
  await open('Diskusi Arsip');
  await composer.fill('Pertanyaan arsip');
  await addLore('Arsip Garam');
  await open('Diskusi Menara');
  await composer.fill('Draf menara');
  await addLore('Menara Hujan');
  await expect.poll(async () => (await readSessions()).map(s => s.draft?.attachedCodexIds)).toEqual([[1], [2]]);
  await page.reload();
  await open('Diskusi Menara');
  await expect(composer).toHaveValue('Draf menara');
  await expect(page.getByRole('button', { name: 'Lepas lampiran Menara Hujan' })).toBeVisible();
  await open('Diskusi Arsip');
  await expect(composer).toHaveValue('Pertanyaan arsip');
  await expect(page.getByRole('button', { name: 'Lepas lampiran Arsip Garam' })).toBeVisible();

  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    db.chatSessions.hook('updating', modifications => {
      if (Object.keys(modifications).some(key => key === 'messages' || key.startsWith('messages.'))) {
        throw new Error('Simpan pesan sengaja gagal.');
      }
    });
  });
  await send.click();
  await expect(page.getByText('Simpan pesan sengaja gagal.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('studio-held'))).toBeNull();
  expect((await readSessions())[0]).toMatchObject({
    draft: { input: 'Pertanyaan arsip', attachedCodexIds: [1] }, messages: [{ role: 'model' }],
  });
  await page.reload();
  await open('Diskusi Arsip');
  await expect(composer).toHaveValue('Pertanyaan arsip');
  await send.click();
  await page.waitForFunction(() => sessionStorage.getItem('studio-held') === 'true');
  await expect(composer).toHaveValue('');
  const [saved, other] = await readSessions();
  expect(saved.draft).toBeUndefined();
  expect(saved.messages.at(-1)?.content).toBe('Pertanyaan arsip');
  expect(other.draft).toMatchObject({ input: 'Draf menara', attachedCodexIds: [2] });
  await page.reload();
  await open('Diskusi Arsip');
  await page.getByRole('button', { name: 'Coba Lagi' }).click();
  await expect(page.getByText('Arsip ditemukan.', { exact: true })).toBeVisible();
  expect(retryPrompts).toHaveLength(1);
  expect(retryPrompts[0]).toContain('[Lore - Arsip Garam: Catatan lama.]');
  expect((await readSessions())[0].messages.filter(message => message.role === 'user')).toHaveLength(1);
});

test('Diskusi AI keeps partial text if continuing a disconnected stream fails', async ({ context, page, baseURL }) => {
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'brainstorm');
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
  });
  const prompts: { role: string; content: string }[][] = [];
  await page.route('**/api/ai/proxy', route => {
    prompts.push(route.request().postDataJSON().body.messages);
    const content = ['Teks awal.', 'Sambungan sementara.', 'Sambungan selesai.'][prompts.length - 1];
    const frame = { choices: [{ delta: { content }, finish_reason: prompts.length === 3 ? 'stop' : null }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.route('**/__seed_studio_partial', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_studio_partial');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
    await db.chatSessions.add({ id: 1, projectId: 1, kind: 'studio', title: 'Sesi terputus', lastMessageAt: 1,
      messages: [{ role: 'model', content: 'Pembuka sesi.', timestamp: 1, isWelcome: true }] });
  });
  await page.goto('/');
  const session = page.getByText('Sesi terputus', { exact: true });
  const continueReply = page.getByRole('button', { name: 'Lanjutkan jawaban' });
  await session.click();
  const question = 'Bahas adegan yang terputus';
  await page.getByPlaceholder('Sampaikan ide liar Anda di sini...').fill(question);
  await page.getByRole('button', { name: 'Kirim Ide' }).click();
  await expect(continueReply).toBeEnabled();
  expect(prompts).toHaveLength(1);
  await page.reload();
  await session.click();
  await expect(page.getByText('Teks awal.', { exact: true })).toBeVisible();
  await continueReply.click();
  await expect(page.getByText('Respons terputus sebelum selesai.', { exact: true })).toBeVisible();
  await expect(page.getByText('Teks awal.', { exact: true })).toBeVisible();
  await expect(page.getByText('Sambungan sementara.', { exact: true })).toHaveCount(0);
  await continueReply.click();
  await expect(page.getByText('Teks awal. Sambungan selesai.', { exact: true })).toBeVisible();
  await expect(continueReply).toHaveCount(0);
  expect(prompts).toHaveLength(3);
  expect(prompts[1]).toEqual(prompts[2]);
  expect(prompts[2]).toContainEqual({ role: 'assistant', content: 'Teks awal.' });
  await expect(page.getByText(question, { exact: true })).toHaveCount(1);
});

for (const width of [1280, 390]) {
  test(`Diskusi AI continues replies across conversations and shows their status at ${width}px`, async ({ context, page, baseURL }) => {
    await page.setViewportSize({ width, height: 850 });
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    await page.addInitScript(() => {
      localStorage.setItem('aether_view_mode', 'brainstorm');
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('ollama_enabled', 'true');
      localStorage.setItem('ai_provider', 'ollama');
      window.studioStreams = {};
      const nativeFetch = window.fetch.bind(window);
      window.fetch = (input, init) => {
        if (input !== '/api/ai/proxy') return nativeFetch(input, init);
        const prompt = JSON.parse(String(init?.body)).body.messages.at(-1).content;
        const key = prompt.endsWith('Pertanyaan mercusuar') ? 'mercury' : 'harbor';
        return Promise.resolve(new Response(new ReadableStream({
          start(controller) {
            window.studioStreams[key] = (content, finish) => {
              const frame = { choices: [{ delta: { content }, finish_reason: finish ? 'stop' : undefined }] };
              controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(frame)}\n\n`));
              if (finish) controller.close();
            };
          },
        })));
      };
    });
    await page.route('**/__seed_background_chats', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_background_chats');
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
      await db.chapters.add({ id: 1, projectId: 1, title: 'Bab', content: '<p>Naskah</p>', order: 0, lastModified: 1 });
      await db.chatSessions.bulkAdd(['Mercusuar', 'Pelabuhan'].map((title, index) => ({
        id: index + 1, projectId: 1, title, kind: 'studio', lastMessageAt: index,
        messages: [{ role: 'model', content: `Riwayat ${title}.`, timestamp: index }],
      })));
    });
    await page.goto('/');
    if (width < 768) await page.getByRole('complementary').getByRole('button', { name: 'Diskusi AI' }).click();
    const first = page.getByRole('button', { name: /^Mercusuar / });
    const second = page.getByRole('button', { name: /^Pelabuhan / });
    const composer = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
    const list = async () => {
      if (width < 768) await page.getByRole('button', { name: 'Kembali ke daftar percakapan' }).click();
    };
    await first.click();
    await expect(page.getByText('Riwayat Mercusuar.', { exact: true })).toBeVisible();
    await composer.fill('Pertanyaan mercusuar');
    await page.getByRole('button', { name: 'Kirim Ide' }).click();
    await list();
    await expect(first.getByText('Sedang menjawab')).toBeVisible();
    await second.click();
    await expect(page.getByText('Riwayat Pelabuhan.', { exact: true })).toBeVisible();
    await expect(page.getByText('Pertanyaan mercusuar', { exact: true })).toHaveCount(0);
    await page.waitForFunction(() => typeof window.studioStreams.mercury === 'function');
    await page.evaluate(() => window.studioStreams.mercury('Lampu menyala.'));
    await composer.fill('Pertanyaan pelabuhan');
    await page.getByRole('button', { name: 'Kirim Ide' }).click();
    await page.waitForFunction(() => typeof window.studioStreams.harbor === 'function');
    await page.evaluate(() => window.studioStreams.harbor('Kapal berlabuh.', true));
    await expect(page.getByText('Kapal berlabuh.', { exact: true })).toBeVisible();
    await list();
    await expect(first.getByText('Sedang menjawab')).toBeVisible();
    await first.click();
    await expect(page.getByText('Lampu menyala.', { exact: true })).toBeVisible();
    await expect(page.getByText('Kapal berlabuh.', { exact: true })).toHaveCount(0);
    await list();
    await second.click();
    await page.evaluate(() => window.studioStreams.mercury(' Pelaut melihatnya.', true));
    await list();
    await expect(first.getByText('Balasan baru')).toBeVisible();
    await expect(first.getByText('Sedang menjawab')).toHaveCount(0);
    await first.click();
    await expect(page.getByText('Lampu menyala. Pelaut melihatnya.', { exact: true })).toBeVisible();
    await list();
    await expect(first.getByText('Balasan baru')).toHaveCount(0);
  });
}

for (const width of [1280, 390]) {
  test.describe(`Kutipan Diskusi AI pada ${width}px`, () => {
    test.use({ viewport: { width, height: 850 }, hasTouch: width < 768 });

    test('membawa seleksi ke Lokakarya dan kembali ke sesi yang sama', async ({ context, page, baseURL }) => {
      const quote = 'Jati mengembalikan Surat Biru kepada Nara.';
      const editorial = 'Menurut Anda, Nada dialognya bisa diperhalus.';
      const prompts: string[] = [];
      await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
      await page.route('**/api/ai/proxy', route => {
        prompts.push(route.request().postDataJSON().body.messages.at(-1).content);
        const frame = { choices: [{ delta: { content: 'Kita bisa mulai dari fungsi surat.' }, finish_reason: 'stop' }] };
        return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
      });
      await page.addInitScript(() => {
        localStorage.setItem('aether_view_mode', 'brainstorm');
        localStorage.setItem('ai_local_only', 'true');
        localStorage.setItem('ollama_enabled', 'true');
        localStorage.setItem('ai_provider', 'ollama');
      });
      await page.route('**/__seed_quote', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
      await page.goto('/__seed_quote');
      await page.evaluate(async editorial => {
        const path = '/src/db.ts';
        const { db }: typeof import('../src/db') = await import(path);
        await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
        await db.chapters.add({ id: 1, projectId: 1, title: 'Bab awal', content: '<p>Naskah</p>', order: 0, lastModified: 1 });
        await db.chatSessions.add({ projectId: 1, title: 'Sesi kutipan', kind: 'studio', lastMessageAt: 2, messages: [
          { role: 'user', content: 'Tolong tinjau adegan ini.', timestamp: 1 },
          { role: 'model', content: `Jati mengembalikan **Surat Biru** kepada Nara.\n\n${editorial}`, timestamp: 2 },
        ] });
      }, editorial);

      await page.goto('/');
      if (width < 768) await page.getByRole('complementary').getByRole('button', { name: 'Diskusi AI' }).click();
      await page.getByText('Sesi kutipan', { exact: true }).click();
      const reply = page.locator('.markdown-body p').filter({ hasText: quote });
      const bring = page.getByRole('button', { name: 'Bawa ke Lokakarya' });
      await expect(reply).toBeInViewport();
      await expect(page.getByText('Belum di Codex:')).toHaveCount(0);
      await expect(bring).toHaveCount(0);
      const draft = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
      await draft.fill('Draf pertanyaan berikutnya');
      const openWorkshopFromQuote = async () => {
        await reply.evaluate(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          window.getSelection()?.removeAllRanges();
          window.getSelection()?.addRange(range);
        });
        await expect(bring).toBeVisible();
        if (width < 768) await bring.tap();
        else await bring.click();
      };
      const codexEntries = () => page.evaluate(async () => {
        const path = '/src/db.ts';
        const { db }: typeof import('../src/db') = await import(path);
        return db.codex.toArray();
      });
      await openWorkshopFromQuote();
      await expect(page.getByRole('heading', { name: 'Lokakarya Codex' })).toBeVisible();
      await expect(page.locator('blockquote')).toHaveText(quote);
      expect(prompts).toEqual([]);

      if (width < 768) await page.getByRole('button', { name: 'Draf Entitas' }).tap();
      const name = page.getByPlaceholder('misal: Aldric');
      await expect(name).toBeInViewport();
      await expect(name).toHaveValue('');
      await name.fill('Surat Biru');
      if (width < 768) await page.getByRole('button', { name: 'Diskusi', exact: true }).tap();
      await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill('Kembangkan benda ini.');
      await page.getByRole('button', { name: 'Kirim pesan' }).click();
      await expect(page.getByText('Kita bisa mulai dari fungsi surat.')).toBeVisible();
      expect(prompts).toHaveLength(1);
      expect(prompts[0]).toContain(quote);
      expect(prompts[0]).toContain('Nama: Surat Biru');
      expect(prompts[0]).not.toContain(editorial);

      await page.getByRole('button', { name: 'Kembali', exact: true }).click();
      await expect(reply).toBeInViewport();
      await expect(draft).toHaveValue('Draf pertanyaan berikutnya');
      await expect(bring).toHaveCount(0);
      expect(await codexEntries()).toEqual([]);

      await openWorkshopFromQuote();
      await expect(page.getByText('Kita bisa mulai dari fungsi surat.')).toBeVisible();
      if (width < 768) await page.getByRole('button', { name: 'Draf Entitas' }).tap();
      await name.fill('Surat Biru');
      const description = 'Surat yang dikembalikan oleh Jati kepada Nara.';
      await page.getByPlaceholder('Hasil diskusi muncul di sini', { exact: false }).fill(description);
      await page.getByRole('button', { name: 'Simpan ke Codex' }).click();
      await expect(page.getByRole('heading', { name: 'Profil entitas' })).toBeVisible();
      await expect(page.getByRole('switch', { name: 'Isi draf otomatis' })).toBeChecked();
      await page.getByRole('button', { name: 'Kembali', exact: true }).click();
      await expect(draft).toBeVisible();
      expect(await codexEntries()).toEqual([expect.objectContaining({ name: 'Surat Biru', description })]);
    });
  });
}

for (const width of [1280, 390]) {
  test(`Diskusi AI preserves scroll and reopens incomplete replies at ${width}px`, async ({ context, page, baseURL }) => {
    await page.setViewportSize({ width, height: 850 });
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    await page.addInitScript(() => {
      localStorage.setItem('aether_view_mode', 'brainstorm');
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('ollama_enabled', 'true');
      localStorage.setItem('ai_provider', 'ollama');
      window.outputRequests = [];
      const fetch = window.fetch.bind(window);
      window.fetch = (input, init) => {
        if (input !== '/api/ai/proxy') return fetch(input, init);
        const tokens = JSON.parse(String(init?.body)).body.max_tokens;
        window.outputRequests.push(tokens);
        if (tokens > 4500) return Promise.resolve(new Response(JSON.stringify({ error: 'max_tokens must be at most 4500' }), { status: 400 }));
        return Promise.resolve(new Response(new ReadableStream({
          start(controller) {
            window.replyChunk = (content, reason) => {
              const frame = { choices: [{ delta: { content }, finish_reason: reason }] };
              controller.enqueue(new TextEncoder().encode('data: ' + JSON.stringify(frame) + '\n\n'));
              if (reason) controller.close();
            };
          },
        })));
      };
    });

    await page.route('**/__seed_chat', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_chat');
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
      await db.chapters.add({ id: 1, projectId: 1, title: 'Bab uji', content: '<p>Naskah</p>', order: 0, lastModified: 1 });
      await db.chatSessions.add({ projectId: 1, activeChapterId: 1, title: 'Sesi uji', kind: 'studio', lastMessageAt: 1,
        messages: [{ role: 'model', content: 'Pesan lama.\n\n'.repeat(70), timestamp: 1 }] });
    });
    await page.goto('/');
    const openSession = async () => {
      if (width < 768) await page.getByRole('complementary').getByRole('button', { name: 'Diskusi AI' }).click();
      await page.getByText('Sesi uji', { exact: true }).click();
    };
    await openSession();
    await page.getByRole('button', { name: 'Bab uji', exact: true }).click();
    await page.getByRole('button', { name: 'Umum · tanpa bab terpilih', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Umum · tanpa bab terpilih', exact: true })).toBeVisible();
    await expect(page.getByText('Pesan lama.', { exact: true }).last()).toBeAttached();
    const composer = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
    const emptyHeight = await composer.evaluate(el => el.clientHeight);
    expect(emptyHeight).toBeLessThanOrEqual(65);
    await composer.fill('Baris panjang\n'.repeat(20));
    expect(await composer.evaluate(el => el.clientHeight)).toBeGreaterThan(emptyHeight);
    expect(await composer.evaluate(el => el.clientHeight)).toBeLessThanOrEqual(160);
    await composer.fill('Bahas bab ini');
    await page.getByRole('button', { name: 'Kirim Ide' }).click();
    await expect(page.getByText('Sedang menulis jawaban...')).toBeVisible();
    await page.waitForFunction(() => typeof window.replyChunk === 'function');
    const box = page.locator('div.overflow-y-auto').filter({ has: page.locator('.markdown-body') }).last();
    await page.evaluate(() => window.replyChunk('Awal balasan.'));
    await expect(page.getByText('Awal balasan.', { exact: true })).toBeVisible();
    await expect(page.getByText('Sedang menulis jawaban...')).toHaveCount(0);
    expect(await box.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(3);
    await box.evaluate(el => { el.scrollTop = 100; });
    await expect.poll(() => box.evaluate(el => el.scrollTop)).toBe(100);
    if (width === 1280) {
      const navigation = page.getByRole('navigation', { name: 'Ruang Kerja' });
      await navigation.getByRole('button', { name: 'Menulis', exact: true }).click();
      await navigation.getByRole('button', { name: 'Editor', exact: true }).click();
      await expect(composer).not.toBeVisible();
      await page.evaluate(() => window.replyChunk(' Terpotong', 'length'));
      await expect.poll(() => page.evaluate(async () => {
        const path = '/src/db.ts';
        const { db }: typeof import('../src/db') = await import(path);
        const session = await db.chatSessions.where('projectId').equals(1).first();
        return session?.messages.at(-1)?.content;
      })).toBe('Awal balasan. Terpotong');
      await navigation.getByRole('button', { name: 'Asisten AI', exact: true }).click();
      await navigation.getByRole('button', { name: 'Diskusi AI', exact: true }).click();
      await expect(composer).toBeVisible();
    } else {
      await page.evaluate(() => window.replyChunk(' Terpotong', 'length'));
    }
    await expect(page.getByText('Jawaban mencapai batas panjang.')).toBeAttached();
    expect(await box.evaluate(el => el.scrollTop)).toBe(100);
    await page.reload();
    await openSession();
    await expect(page.getByRole('button', { name: 'Umum · tanpa bab terpilih', exact: true })).toBeVisible();
    await expect(page.getByText('Jawaban mencapai batas panjang.')).toBeVisible();
    await expect(page.getByText('Awal balasan. Terpotong')).toBeVisible();
    const resume = page.getByRole('button', { name: 'Lanjutkan jawaban' });
    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    await menu.click();
    const length = page.getByRole('combobox', { name: /Panjang jawaban/ });
    await expect(length).toHaveValue('4096');
    for (const preset of ['2048', '8192']) {
      await length.selectOption(preset);
      await expect(length).toHaveValue(preset);
    }
    await length.selectOption('custom');
    await page.getByLabel('Jumlah token khusus').fill('6000');
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(length.locator('option:checked')).toContainText('6.000');
    expect(await page.evaluate(() => window.outputRequests)).toEqual([]);
    await menu.click();
    await resume.click();
    await page.waitForFunction(() => typeof window.replyChunk === 'function');
    expect(await page.evaluate(() => window.outputRequests)).toEqual([6000, 4500]);
    await page.evaluate(() => window.replyChunk('lalu selesai.', 'stop'));
    await expect(page.getByText('Awal balasan. Terpotong lalu selesai.')).toBeVisible();
    await expect(resume).toHaveCount(0);
    await menu.click();
    await expect(page.getByText('Batas model 4.500 token')).toBeVisible();
    await page.reload();
    await openSession();
    await expect(page.getByText('Awal balasan. Terpotong lalu selesai.')).toBeVisible();
    await menu.click();
    await expect(page.getByLabel('Jumlah token khusus')).toHaveValue('6000');
  });
}

for (const attachment of ['summary', 'excerpt'] as const) {
  test(`Diskusi AI sends the selected Codex entry and reuses the original ${attachment}`, async ({ context, page, baseURL }) => {
    if (attachment === 'excerpt') await page.setViewportSize({ width: 390, height: 850 });
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    await page.addInitScript(() => {
      localStorage.setItem('aether_view_mode', 'brainstorm');
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('ollama_enabled', 'true');
      localStorage.setItem('ai_provider', 'ollama');
    });
    const userPrompts: string[] = [];
    await page.route('**/api/ai/proxy', route => {
      const { messages } = route.request().postDataJSON().body;
      userPrompts.push(messages.at(-1).content);
      const frame = { choices: [{ delta: { content: `Balasan ${userPrompts.length} selesai.` }, finish_reason: 'stop' }] };
      return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify(frame) + '\n\n' });
    });

    await page.route('**/__seed_attachments', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_attachments');
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
      await db.chapters.bulkAdd([
        { id: 1, projectId: 1, title: 'Bab awal', content: '<p>Cuplikan asli dermaga.</p>', summary: 'Ringkasan asli mercusuar.', order: 0, lastModified: 1 },
        { id: 2, projectId: 1, title: 'Bab lain', content: '<p>Cuplikan baru lembah.</p>', summary: 'Ringkasan baru gunung.', order: 1, lastModified: 1 },
      ]);
      await db.codex.bulkAdd([
        { id: 1, projectId: 1, category: 'character', name: 'Ratu', description: 'Penguasa istana utara.', aliases: [], tags: [] },
        { id: 2, projectId: 1, category: 'character', name: 'Ratu Senja', description: 'Penjaga gerbang senja.', aliases: [], tags: [] },
      ]);
      await db.chatSessions.add({ id: 1, projectId: 1, activeChapterId: 2, title: 'Sesi lampiran', kind: 'studio', mode: 'plot-check',
        smartAutoEnabled: false, lastMessageAt: 2, messages: [{ role: 'model', content: 'Mari berdiskusi.', timestamp: 2 }] });
    });
    await page.goto('/');
    const session = page.getByText('Sesi lampiran', { exact: true });
    const openSession = async () => {
      if (attachment === 'excerpt') await page.getByRole('complementary').getByRole('button', { name: 'Diskusi AI' }).click();
      await session.click();
    };
    await openSession();
    const composer = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
    const loreMenu = page.getByTitle('Lampirkan Lore', { exact: true });
    const selectCodex = (name: string) => page.getByRole('button').filter({ has: page.getByText(name, { exact: true }) });
    const attachmentLabel = attachment === 'summary' ? 'ringkasan' : 'cuplikan';
    const activeChapter = (name: string) => page.getByRole('button', { name, exact: true });
    const chapterAttachment = page.getByRole('button', { name: `Sertakan ${attachmentLabel} untuk pesan ini`, exact: true });
    const noChapterAttachment = page.getByText('Cuplikan belum disertakan', { exact: true });
    const chips = page.getByRole('group', { name: 'Lampiran Codex' });

    await composer.fill('Bahas petunjuk ini.');
    await loreMenu.click();
    await selectCodex('Ratu').click();
    await chips.getByRole('button', { name: 'Lepas lampiran Ratu', exact: true }).click();
    await loreMenu.click();
    await selectCodex('Ratu Senja').click();
    await expect(chips).toHaveText('Ratu Senja');
    await expect(composer).toHaveValue('Bahas petunjuk ini.');
    await activeChapter('Bab lain').click();
    await activeChapter('Bab awal').click();
    await expect(noChapterAttachment).toBeVisible();
    await activeChapter('Bab awal').click();
    await chapterAttachment.click();
    await expect(page.getByText(`${attachment === 'summary' ? 'Ringkasan' : 'Cuplikan'} untuk pesan ini`, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Kirim Ide' }).click();
    await expect(page.getByText('Balasan 1 selesai.', { exact: true })).toBeVisible();
    await expect(page.getByText('Ratu Senja', { exact: true })).toBeVisible();
    await expect(chips).toHaveCount(0);
    await expect(noChapterAttachment).toBeVisible();
    expect(userPrompts).toHaveLength(1);
    expect(userPrompts[0]).toContain('[Lore - Ratu Senja: Penjaga gerbang senja.]');
    expect(userPrompts[0]).not.toContain('Penguasa istana utara.');
    expect(userPrompts[0]).toContain(attachment === 'summary' ? 'Ringkasan asli mercusuar.' : 'Cuplikan asli dermaga.');
    await page.getByText('Konteks permintaan', { exact: true }).click();
    const attachmentSource = page.getByText('Pertanyaan dan lampiran · Ratu Senja', { exact: true });
    await attachmentSource.click();
    expect(userPrompts[0]).toContain(await attachmentSource.locator('..').locator('pre').textContent());
    const history = page.getByText('Percakapan · 1 pesan', { exact: true });
    await history.click();
    await expect(history.locator('..')).toContainText('Mari berdiskusi.');

    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.codex.update(2, { name: 'Ratu Fajar', description: 'Versi Codex yang baru.' });
      await db.chatSessions.update(1, { activeChapterId: 2 });
    });
    await page.reload();
    await openSession();
    await expect(page.getByRole('button', { name: 'Bab lain', exact: true })).toBeVisible();
    await expect(page.getByText('Ratu Senja', { exact: true })).toBeVisible();
    await page.getByText('Konteks permintaan', { exact: true }).click();
    await attachmentSource.click();
    await expect(attachmentSource.locator('..').locator('pre')).toContainText('Penjaga gerbang senja.');
    await composer.fill('Draf yang belum dikirim.');
    await activeChapter('Bab lain').click();
    await chapterAttachment.click();
    await page.getByRole('button', { name: 'Buat Ulang', exact: true }).click();
    await expect(page.getByText('Balasan 2 selesai.', { exact: true })).toBeVisible();
    expect(userPrompts).toEqual([userPrompts[0], userPrompts[0]]);
    await expect(composer).toHaveValue('Draf yang belum dikirim.');
    await expect(page.getByText(`${attachment === 'summary' ? 'Ringkasan' : 'Cuplikan'} untuk pesan ini`, { exact: true })).toBeVisible();
    await activeChapter('Bab lain').click();
    await activeChapter('Bab awal').click();
    await expect(composer).toHaveValue('Draf yang belum dikirim.');
    await expect(noChapterAttachment).toBeVisible();
  });
}

for (const width of [1280, 390]) {
  test(`Diskusi AI restores session drafts while searching older titles at ${width}px`, async ({ context, page, baseURL }) => {
    await page.setViewportSize({ width, height: 850 });
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    await page.addInitScript(() => {
      localStorage.setItem('aether_view_mode', 'brainstorm');
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('ollama_enabled', 'true');
      localStorage.setItem('ai_provider', 'ollama');
    });
    const prompts: string[] = [];
    await page.route('**/api/ai/proxy', route => {
      prompts.push(route.request().postDataJSON().body.messages.at(-1).content);
      const frame = { choices: [{ delta: { content: 'Draf terkirim.' }, finish_reason: 'stop' }] };
      return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify(frame) + '\n\n' });
    });
    await page.route('**/__seed_drafts', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_drafts');
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.bulkAdd([
        { id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 2 },
        { id: 2, name: 'Novel lain', description: '', createdAt: 1, lastOpened: 1 },
      ]);
      await db.chatSessions.bulkAdd([
        ...Array.from({ length: 51 }, (_, i) => ({
          projectId: 1, title: i === 50 ? 'Arsip lama Sesi 51' : `Sesi ${i + 1}`,
          lastMessageAt: 51 - i, messages: [],
        })),
        { projectId: 1, title: 'Arsip lama Nova', kind: 'scribble', lastMessageAt: 100, messages: [] },
        { projectId: 1, title: 'Arsip lama Workshop', kind: 'workshop', lastMessageAt: 100, messages: [] },
        { projectId: 2, title: 'Arsip lama proyek lain', kind: 'studio', lastMessageAt: 100, messages: [] },
      ]);
      await db.codex.add({
        projectId: 1, category: 'character', name: 'Sagara', description: 'Penjaga pelabuhan.', aliases: [], tags: [],
      });
    });
    await page.goto('/');
    if (width === 390) await page.getByRole('complementary').getByRole('button', { name: 'Diskusi AI' }).click();

    const rows = page.getByTitle('Klik dua kali untuk ganti nama');
    const latest = rows.filter({ hasText: /^Sesi 1$/ });
    const older = rows.filter({ hasText: /^Arsip lama Sesi 51$/ });
    const search = page.getByPlaceholder('Cari percakapan...');
    const composer = page.getByPlaceholder('Sampaikan ide liar Anda di sini...');
    const chips = page.getByRole('group', { name: 'Lampiran Codex' });
    const expectHeader = async (title: string) => {
      await expect(page.getByRole('heading', { level: 3, name: title, exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Menu', exact: true })).toHaveCount(1);
    };
    const showHistory = async () => {
      if (width === 390) await page.getByRole('button', { name: 'Kembali ke daftar percakapan' }).click();
    };

    await expect(rows).toHaveCount(50);
    await expect(older).toHaveCount(0);
    await latest.click();
    await expectHeader('Sesi 1');
    await composer.fill('Draf sesi terbaru');
    await page.getByTitle('Lampirkan Lore', { exact: true }).click();
    await page.getByRole('button').filter({ has: page.getByText('Sagara', { exact: true }) }).click();
    await expect(chips).toHaveText('Sagara');
    await showHistory();
    await search.fill('  ARSIP LAMA  ');
    await expect(rows).toHaveText(['Arsip lama Sesi 51']);
    await older.click();
    await expectHeader('Arsip lama Sesi 51');
    await expect(composer).toHaveValue('');
    await expect(chips).toHaveCount(0);
    await composer.fill('Draf sesi lama');
    await showHistory();
    await search.clear();
    await expect(rows).toHaveCount(50);
    await latest.click();
    await expectHeader('Sesi 1');
    await expect(composer).toHaveValue('Draf sesi terbaru');
    await expect(chips).toHaveText('Sagara');
    await page.getByRole('button', { name: 'Kirim Ide' }).click();
    await expect(page.getByText('Draf terkirim.', { exact: true })).toBeVisible();
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('Draf sesi terbaru');
    expect(prompts[0]).toContain('Penjaga pelabuhan.');
    await showHistory();
    await search.fill('arsip lama');
    await older.click();
    await expectHeader('Arsip lama Sesi 51');
    await expect(composer).toHaveValue('Draf sesi lama');
    await showHistory();
    await search.clear();
    await rows.filter({ hasText: /^Draf sesi terbaru$/ }).click();
    await expectHeader('Draf sesi terbaru');
    await expect(composer).toHaveValue('');
    await expect(chips).toHaveCount(0);
  });
}

test('Nova Assistant reloads saved messages when the editor panel reopens', async ({ context, page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'write');
    localStorage.setItem('ai_local_only', 'false');
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
  });
  await page.route('**/api/ai/providers', route => route.fulfill({ json: { providers: ['google', 'openrouter'] } }));
  const limits: number[] = [];
  const novaQuestions: string[] = [];
  await page.route('**/api/ai/proxy', route => {
    const payload = route.request().postDataJSON().body;
    limits.push(payload.max_tokens);
    novaQuestions.push(payload.messages.at(-1).content);
    const first = limits.length === 1;
    const frame = { choices: [{ delta: { content: first ? 'Balasan Nova' : 'tersimpan.' }, finish_reason: first ? 'length' : 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify(frame) + '\n\n' });
  });
  await page.route('**/__seed_nova', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_nova');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
    await db.chapters.add({ id: 1, projectId: 1, title: 'Bab uji', content: '<p>Penyembuh memulihkan tangan Raka.</p><p>Ia kembali berlatih memanah.</p><p>' + 'Mira mengamati dari kejauhan. '.repeat(70) + '</p>', order: 0, lastModified: 1 });
    await db.chapters.add({ id: 2, projectId: 1, title: 'Bab Rujukan', content: '<p>Penyembuh Raka menggunakan ramuan dari hutan.</p>', order: 1, lastModified: 1 });
    await db.codex.add({ id: 1, projectId: 1, name: 'Raka', category: 'character', description: 'Penjaga Gerbang Utara.', tags: [], aliases: [] });
    await db.chapters.bulkAdd(Array.from({ length: 50 }, (_, index) => ({
      id: index + 3, projectId: 1, title: `Bab ${index + 3} Perjalanan`, content: '', order: index + 2, lastModified: 1,
    })));
    await db.chatSessions.add({ projectId: 1, chapterId: 1, kind: 'studio', title: 'Sesi lain', lastMessageAt: 1,
      messages: [{ role: 'user', content: 'Pesan Studio', timestamp: 1 }] });
  });

  await page.goto('/');
  const open = page.getByRole('button', { name: 'Asisten AI', exact: true }).and(page.locator('[aria-pressed]'));
  await open.click();
  await expect(page.getByText(/Halo! Saya Scribble Assistant/)).toBeVisible();
  await expect(page.getByText('Pesan Studio')).toHaveCount(0);
  const input = page.getByPlaceholder('Tanyakan apa saja tentang lore-mu...');
  const settings = page.getByRole('button', { name: 'Atur panjang jawaban' });
  const close = page.getByRole('button', { name: 'Tutup asisten' });
  const header = page.locator('header').filter({ has: page.getByRole('heading', { name: 'Nova Assistant' }) });
  const providers = header.getByRole('group', { name: 'Penyedia AI' });
  const expectHeaderLayout = async () => {
    await expect(providers.getByRole('button', { name: 'OpenRouter' })).toBeVisible();
    await expect(close).toBeInViewport({ ratio: 1 });
    const headerBox = (await header.boundingBox())!;
    const closeBox = (await close.boundingBox())!;
    expect(closeBox.x + closeBox.width).toBeLessThan(headerBox.x + headerBox.width);
    expect(closeBox.y).toBeCloseTo((await settings.boundingBox())!.y, 0);
    expect((await providers.boundingBox())!.y).toBeGreaterThanOrEqual(closeBox.y + closeBox.height);
  };
  await expectHeaderLayout();
  const help = header.getByRole('button', { name: 'Cara kerja Nova' });
  const helpTitle = header.getByRole('heading', { name: 'Cara kerja Nova' });
  await expect(helpTitle).toHaveCount(0);
  await expect(input).toHaveAccessibleDescription('Ketik @ untuk merujuk Codex atau Buku Cerita.');
  await help.click();
  await expect(helpTitle).toBeVisible();
  await expect(header.getByText(/lalu pilih entri Codex atau aturan Buku Cerita/)).toBeVisible();
  await help.press('Escape');
  await expect(helpTitle).toHaveCount(0);

  await settings.click();
  const length = page.getByRole('combobox', { name: /Panjang jawaban/ });
  await expect(length).toHaveValue('4096');
  await length.selectOption('8192');
  await expect(length).toHaveValue('8192');
  await settings.click();
  await page.locator('.tiptap p').filter({ hasText: 'Penyembuh memulihkan tangan Raka.' }).click();
  const addReference = page.getByRole('button', { name: 'Tambah bab rujukan', exact: true });
  const referenceHint = 'Sertakan cuplikan bab lain untuk membantu Nova menjawab pertanyaan ini.';
  await expect(page.getByText(referenceHint, { exact: true })).toBeVisible();
  await expect(addReference).toHaveAccessibleDescription(referenceHint);
  const search = page.getByRole('searchbox', { name: 'Cari bab rujukan' });
  const chapterList = page.getByRole('list', { name: 'Daftar bab rujukan' });
  await addReference.click();
  await expect(search).toBeFocused();
  await expect(chapterList.getByRole('button', { name: 'Bab uji', exact: true })).toHaveCount(0);
  expect(await chapterList.evaluate(list => list.scrollHeight > list.clientHeight)).toBe(true);
  await search.fill('tidak cocok');
  await expect(page.getByText('Bab tidak ditemukan.', { exact: true })).toBeVisible();
  await search.press('Escape');
  await expect(addReference).toBeFocused();
  await addReference.click();
  await search.fill('52');
  await search.press('Enter');
  await expect(page.getByRole('button', { name: 'Bab 52 Perjalanan', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Hapus bab rujukan' }).click();
  await addReference.click();
  await search.fill('rujukan');
  await chapterList.getByRole('button', { name: 'Bab Rujukan', exact: true }).click();
  await expect(search).toHaveCount(0);
  await input.fill('Ide adegan dari Nova');
  await input.press('Enter');
  await expect(page.getByText('Balasan Nova', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salin', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Masukkan ke editor', exact: true })).toHaveCount(0);
  await expect(page.getByText('Belum di Codex:', { exact: true })).toHaveCount(0);
  await expect(addReference).toBeEnabled();
  expect(novaQuestions[0]).toContain('Penyembuh memulihkan tangan Raka.');
  expect(novaQuestions[0]).toContain('[BAB RUJUKAN: Bab Rujukan]');
  expect(novaQuestions[0]).toContain('Penyembuh Raka menggunakan ramuan dari hutan.');
  await page.getByRole('button', { name: 'Tutup asisten' }).click();
  await expect(input).toHaveCount(0);
  await open.click();
  await expect(page.getByText('Ide adegan dari Nova')).toBeVisible();
  await expect(page.getByText('Jawaban mencapai batas panjang.')).toBeVisible();
  const highlight = page.locator('[data-nova-manuscript-highlight]');
  await expect(highlight).toHaveCount(0);
  await page.locator('summary').getByText('Konteks permintaan', { exact: true }).click();
  await page.getByText('Naskah · Bab Rujukan', { exact: true }).click();
  await expect(page.locator('pre').getByText('Penyembuh Raka menggunakan ramuan dari hutan.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sorot di editor' })).toHaveCount(0);
  await page.getByText('Naskah · Bab uji', { exact: true }).click();
  await expect(page.locator('pre').getByText('Penyembuh memulihkan tangan Raka.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Sorot di editor' }).click();
  await expect(page.locator('pre').getByText(/Mira mengamati[\s\S]*\.\.\./)).toBeVisible();
  const highlightedParagraphs = page.locator('.tiptap p').filter({ has: highlight });
  await expect(highlightedParagraphs).toHaveCount(3);
  await expect.poll(async () => (await highlightedParagraphs.nth(0).locator(highlight).allTextContents()).join(''))
    .toBe('Penyembuh memulihkan tangan Raka.');
  await expect(highlightedParagraphs.nth(1).locator(highlight)).toHaveText('Ia kembali berlatih memanah.');
  await expect(highlight).toHaveCount(0, { timeout: 7000 });
  await settings.click();
  await expect(length).toHaveValue('8192');
  await length.selectOption('2048');
  await expect(length).toHaveValue('2048');
  await settings.click();
  await page.getByRole('button', { name: 'Lanjutkan jawaban' }).click();
  await expect(page.getByText('Balasan Nova tersimpan.')).toBeVisible();
  expect(limits).toEqual([8192, 2048]);
  expect(novaQuestions[1]).toContain('Penyembuh Raka menggunakan ramuan dari hutan.');
  await page.reload();
  if (!(await input.isVisible())) await open.click();
  await expect(page.getByText('Balasan Nova tersimpan.')).toBeVisible();
  await input.fill('Pertanyaan berikutnya tentang @Ra');
  await expect(page.getByRole('button', { name: /Raka.*character/ })).toBeVisible();
  await input.press('Enter');
  await expect(input).toHaveValue('Pertanyaan berikutnya tentang @codex:Raka ');
  await input.press('Enter');
  await expect.poll(() => novaQuestions.length).toBe(3);
  expect(novaQuestions[2]).not.toContain('[BAB RUJUKAN: Bab Rujukan]');
  expect(novaQuestions[2]).toContain('Penjaga Gerbang Utara.');

  await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
  await page.setViewportSize({ width: 390, height: 700 });
  await addReference.click();
  await expect(input).toBeInViewport({ ratio: 1 });
  await expect(chapterList).toBeInViewport({ ratio: 1 });
  expect(await chapterList.evaluate(list => list.scrollHeight > list.clientHeight)).toBe(true);
  const listBounds = (await chapterList.boundingBox())!;
  expect(listBounds.y + listBounds.height).toBeLessThanOrEqual((await input.boundingBox())!.y);
  await input.click();
  await expect(search).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 700 });
  await expectHeaderLayout();
  await close.click();
  await expect(input).toHaveCount(0);
});

for (const mode of ['write', 'codex'] as const) {
  test(`Nova saves conversation history, sends graph relationships and shows request context in ${mode}`, async ({ context, page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    await page.addInitScript(view => {
      localStorage.setItem('aether_view_mode', view);
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('ollama_enabled', 'true');
      localStorage.setItem('ai_provider', 'ollama');
      localStorage.setItem('ai_context_depth', 'balanced');
    }, mode);
    const prompts: string[] = [];
    const questions: string[] = [];
    await page.route('**/api/ai/proxy', route => {
      const messages: { role: string; content: string }[] = route.request().postDataJSON().body.messages;
      prompts.push(messages.filter(message => message.role === 'system').map(message => message.content).join('\n'));
      questions.push(messages.at(-1)?.content ?? '');
      const reply = questions.length === 1
        ? 'Balasan topik baru\n\nMenurutku Aldric menarik, dan konflik batin Aldric bisa jadi inti cerita.'
        : 'Balasan dengan rujukan Codex';
      return route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: reply }, finish_reason: 'stop' }] }) + '\n\n',
      });
    });
    await page.route('**/__seed_nova_history', route =>
      route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_nova_history');
    await page.evaluate(async view => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
      await db.chapters.add({ id: 1, projectId: 1, title: 'Bab uji', content: '<p>Naskah</p>', order: 0, lastModified: 1 });
      await db.codex.bulkAdd([
        { id: 1, projectId: 1, name: 'Aruna', category: 'character', description: 'Penjaga istana.', tags: [], aliases: [] },
        { id: 2, projectId: 1, name: 'Bima', category: 'character', description: 'Pengelana dari utara.', tags: [], aliases: [] },
      ]);
      await db.relationships.add({
        projectId: 1, sourceId: 1, targetId: 2, type: 'Mentor',
        description: 'Membimbing penggunaan segel perak.',
      });
      const chapterId = view === 'write' ? 1 : undefined;
      await db.chatSessions.bulkAdd([
        {
          projectId: 1, chapterId, title: 'Legacy Scribble', lastMessageAt: 2, messages: [
            { role: 'model', content: 'Saya memantau draf Anda secara real-time.', timestamp: 0, isWelcome: true },
            { role: 'user', content: 'Pertanyaan lama Nova', timestamp: 1 },
            { role: 'model', content: 'Balasan lama Nova', timestamp: 2 },
          ],
        },
        {
          projectId: 1, chapterId: chapterId === undefined ? 1 : undefined, kind: 'scribble',
          title: 'Sesi lingkup lain', lastMessageAt: 3, messages: [],
        },
      ]);
    }, mode);
    await page.goto('/');
    if (mode === 'codex') {
      await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
      await page.setViewportSize({ width: 390, height: 844 });
    }
    const open = mode === 'write'
      ? page.getByRole('button', { name: 'Asisten AI', exact: true }).and(page.locator('[aria-pressed]'))
      : page.getByRole('main').getByRole('button', { name: 'Asisten AI', exact: true });
    await open.click();
    const close = page.getByRole('button', { name: 'Tutup asisten' });
    const input = page.getByPlaceholder('Tanyakan apa saja tentang lore-mu...');
    const history = page.getByRole('region', { name: 'Riwayat Nova' });
    const historyToggle = page.getByRole('button', { name: 'Riwayat', exact: true });
    const newConversation = page.getByRole('button', { name: 'Percakapan baru', exact: true });
    const question = 'Apa hubungan Aruna dengan Bima?';

    await expect(page.getByText('Balasan lama Nova', { exact: true })).toBeVisible();
    if (mode === 'codex') await expect(page.getByText(/Halo! Saya Nova.*Codex proyek ini/)).toBeVisible();
    await input.fill('Draf di sesi lama');
    await newConversation.click();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('');
    if (mode === 'codex') {
      await expect(page.getByText(/Halo! Saya Nova.*Codex proyek ini/)).toBeVisible();
      await expect(page.getByText(/memantau draf/)).toHaveCount(0);
      await expect(input).toHaveAccessibleDescription('Ketik @ untuk merujuk Codex atau Buku Cerita.');
      const help = page.getByRole('button', { name: 'Cara kerja Nova' });
      await help.click();
      await expect(page.getByText(/Sebut nama tokoh, lokasi, atau faksi/)).toBeVisible();
      await expect(page.getByText(/pilih entri Codex atau aturan Buku Cerita/)).toBeVisible();
      await expect(page.getByText(/untuk memeriksa sumber yang dikirim/)).toBeVisible();
      await expect(input).toBeInViewport({ ratio: 1 });
      await expect(page.getByText('Ketik @ untuk merujuk Codex atau Buku Cerita.', { exact: true })).toBeInViewport({ ratio: 1 });
      await help.press('Escape');
      await expect(help).toHaveAttribute('aria-expanded', 'false');

      const example = 'Apa hubungan [tokoh pertama] dengan [tokoh kedua]?';
      await page.getByRole('button', { name: example, exact: true }).click();
      await expect(input).toBeFocused();
      await expect(input).toHaveValue(example);
      expect(await input.evaluate(element => {
        const field = element as HTMLTextAreaElement;
        return field.value.substring(field.selectionStart, field.selectionEnd);
      })).toBe('[tokoh pertama]');
      expect(questions).toHaveLength(0);
    }
    await input.fill(question);
    await input.press('Enter');
    await expect(page.getByText('Balasan topik baru', { exact: true })).toBeVisible();
    const contexts = page.locator('details').filter({ has: page.getByText('Konteks permintaan', { exact: true }) });
    await expect(contexts).toHaveCount(1);
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('RELATIONSHIP GRAPH:');
    const relation = 'Aruna (Mentor) -> Bima: Membimbing penggunaan segel perak.';
    expect(prompts[0]).toContain(relation);

    if (mode === 'codex') {
      await expect(page.getByText(/Menurutku Aldric menarik/)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Salin', exact: true })).toHaveCount(0);
      await expect(page.getByText('Belum di Codex:', { exact: true })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Buat entri dengan AI' })).toBeVisible();
      const firstContext = contexts.first();
      await firstContext.getByText('Konteks permintaan', { exact: true }).click();
      await firstContext.getByText('Codex', { exact: true }).click();
      await expect(firstContext.locator('pre').getByText('[Aruna]: Penjaga istana.', { exact: false })).toBeVisible();
      await firstContext.getByText('Relasi', { exact: true }).click();
      await expect(firstContext.locator('pre').getByText(relation, { exact: true })).toBeVisible();
      await expect(firstContext.getByText('Pertanyaan dengan rujukan yang diperluas')).toHaveCount(0);
      await firstContext.getByText('Konteks permintaan', { exact: true }).click();

      await input.fill('Apa hubungan Bima dengan @Aru');
      await page.getByRole('button', { name: /Aruna.*character/ }).click();
      await expect(input).toHaveValue('Apa hubungan Bima dengan @codex:Aruna ');
      await input.press('Enter');
      await expect(page.getByText('Balasan dengan rujukan Codex', { exact: true })).toBeVisible();
      expect(prompts).toHaveLength(2);
      expect(prompts[1]).toContain(relation);
      const expanded = 'Apa hubungan Bima dengan [Lore - Aruna: Penjaga istana.]';
      expect(questions[1]).toContain(expanded);

      await close.click();
      await open.click();
      await expect(contexts).toHaveCount(2);
      const mentionContext = contexts.last();
      await mentionContext.getByText('Konteks permintaan', { exact: true }).click();
      await mentionContext.getByText('Pertanyaan dengan rujukan yang diperluas', { exact: true }).click();
      await expect(mentionContext.locator('pre').getByText(expanded, { exact: true })).toBeVisible();
      await mentionContext.getByText('Relasi', { exact: true }).click();
      await expect(mentionContext.locator('pre').getByText(relation, { exact: true })).toBeVisible();
    }

    await historyToggle.click();
    await expect(history.getByRole('button', { name: question, exact: true })).toHaveAttribute('aria-current', 'true');
    await expect(history.getByText('Sesi lingkup lain')).toHaveCount(0);
    await history.getByRole('button', { name: 'Pertanyaan lama Nova', exact: true }).click();
    await expect(input).toHaveValue('Draf di sesi lama');
    await close.click();
    await open.click();
    await expect(page.getByText('Balasan lama Nova', { exact: true })).toBeVisible();

    await historyToggle.click();
    await history.getByRole('button', { name: `Opsi untuk ${question}` }).click();
    await history.getByRole('button', { name: 'Hapus percakapan' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Hapus percakapan Nova?' });
    await confirm.getByRole('button', { name: 'Batal' }).click();
    await expect(history.getByRole('button', { name: question, exact: true })).toBeVisible();
    await history.getByRole('button', { name: 'Hapus percakapan' }).click();
    await confirm.getByRole('button', { name: 'Hapus percakapan' }).click();
    await expect(history.getByRole('button', { name: question, exact: true })).toHaveCount(0);
    await historyToggle.click();
    await expect(page.getByText('Balasan lama Nova', { exact: true })).toBeVisible();
  });
}

for (const width of [1280, 390]) {
  test(`Nova cross-chapter history previews in place and resumes the exact session at ${width}px`, async ({ context, page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    await page.addInitScript(() => {
      localStorage.setItem('aether_view_mode', 'write');
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('ollama_enabled', 'true');
      localStorage.setItem('ai_provider', 'ollama');
    });
    const requests: { role: string; content: string }[][] = [];
    await page.route('**/api/ai/proxy', route => {
      requests.push(route.request().postDataJSON().body.messages);
      return route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: 'Balasan lanjutan dari Bab 3' }, finish_reason: 'stop' }] }) + '\n\n',
      });
    });
    await page.route('**/__seed_nova_cross_chapter', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_nova_cross_chapter');
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.bulkAdd([1, 2].map(id => ({ id, name: `Novel ${id}`, description: '', createdAt: 1, lastOpened: 3 - id })));
      await db.chapters.bulkAdd([
        { id: 8, projectId: 1, title: 'Bab 8', content: '<p>Naskah tempat menulis sekarang.</p>', order: 0, lastModified: 1 },
        { id: 3, projectId: 1, title: 'Bab 3', content: '<p>Naskah sumber tentang istana.</p>', order: 1, lastModified: 1 },
        { id: 4, projectId: 2, title: 'Bab proyek lain', content: '', order: 0, lastModified: 1 },
      ]);
      await db.chatSessions.bulkAdd([
        { id: 1, projectId: 1, chapterId: 8, kind: 'scribble', title: 'Dialog penutup', lastMessageAt: 2, messages: [] },
        { id: 2, projectId: 1, chapterId: 3, kind: 'scribble', title: 'Motivasi tokoh', lastMessageAt: 3, messages: [
          { role: 'user', content: 'Mengapa tokoh pergi?', timestamp: 1 },
          { role: 'model', content: 'Aruna meninggalkan istana.', timestamp: 2 },
        ] },
        { id: 3, projectId: 1, chapterId: 3, kind: 'scribble', title: 'Sesi terakhir Bab 3', lastMessageAt: 4, messages: [] },
        { id: 4, projectId: 1, kind: 'scribble', title: 'Riwayat Codex', lastMessageAt: 5, messages: [] },
        { id: 5, projectId: 1, chapterId: 3, kind: 'studio', title: 'Riwayat Diskusi AI', lastMessageAt: 6, messages: [] },
        { id: 6, projectId: 2, chapterId: 4, kind: 'scribble', title: 'Riwayat novel lain', lastMessageAt: 7, messages: [] },
      ]);
      localStorage.setItem('aether_nova_conversation:[1,3]', '3');
    });
    await page.goto('/');
    const editor = page.locator('.tiptap[contenteditable="true"]');
    await page.getByRole('complementary').getByText('Bab 8', { exact: true }).click();
    await expect(editor).toHaveText('Naskah tempat menulis sekarang.');
    if (width < 768) {
      await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
      await page.setViewportSize({ width, height: 844 });
    }
    await editor.evaluate(element => {
      const { editor } = element as HTMLElement & { editor: import('@tiptap/core').Editor };
      editor.commands.setTextSelection({ from: 1, to: 7 });
    });
    await page.getByRole('button', { name: 'Asisten AI', exact: true }).and(page.locator('[aria-pressed]')).click();
    await page.getByRole('button', { name: 'Riwayat', exact: true }).click();
    const history = page.getByRole('region', { name: 'Riwayat Nova' });
    await expect(history.getByRole('button', { name: 'Bab ini', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(history.getByRole('button', { name: 'Dialog penutup', exact: true })).toBeVisible();
    await expect(history.getByText('Motivasi tokoh')).toHaveCount(0);
    await history.getByRole('button', { name: 'Semua bab', exact: true }).click();
    await expect(history.getByRole('button', { name: /Motivasi tokoh.*Bab 3/ })).toBeVisible();
    await expect(history.getByText(/Riwayat Codex|Riwayat Diskusi AI|Riwayat novel lain/)).toHaveCount(0);
    const search = history.getByRole('searchbox', { name: 'Cari percakapan Nova' });
    await search.fill('motivasi');
    await expect(history.getByRole('button', { name: /Motivasi tokoh.*Bab 3/ })).toBeVisible();
    await expect(history.getByText('Dialog penutup')).toHaveCount(0);
    await search.fill('ARUNA');
    await history.getByRole('button', { name: /Motivasi tokoh.*Bab 3/ }).click();
    await expect(history.getByText('Aruna meninggalkan istana.', { exact: true })).toBeVisible();
    await expect(history.getByRole('textbox')).toHaveCount(0);
    await expect(editor).toHaveText('Naskah tempat menulis sekarang.');
    expect(await editor.evaluate(element => {
      const { editor } = element as HTMLElement & { editor: import('@tiptap/core').Editor };
      const { from, to } = editor.state.selection;
      return { from, to };
    })).toEqual({ from: 1, to: 7 });
    expect(requests).toHaveLength(0);

    await history.getByRole('button', { name: 'Kembali ke riwayat' }).click();
    await expect(search).toHaveValue('ARUNA');
    await history.getByRole('button', { name: /Motivasi tokoh.*Bab 3/ }).click();
    await history.getByRole('button', { name: 'Lanjutkan di Bab 3' }).click();
    await expect(editor).toHaveText('Naskah sumber tentang istana.');
    await expect(page.getByText('Aruna meninggalkan istana.', { exact: true })).toBeVisible();
    const input = page.getByPlaceholder('Tanyakan apa saja tentang lore-mu...');
    await input.fill('Apa yang terjadi sesudah itu?');
    await input.press('Enter');
    await expect(page.getByText('Balasan lanjutan dari Bab 3', { exact: true })).toBeVisible();
    expect(requests[0].map(message => message.content).join('\n')).toContain('Naskah sumber tentang istana.');
    expect(requests[0].map(message => message.content)).toContain('Aruna meninggalkan istana.');
    expect(requests[0].map(message => message.content).join('\n')).not.toContain('Naskah tempat menulis sekarang.');
  });
}

for (const failure of ['error', 'interrupted'] as const) {
  test(`Nova retries only the latest failed turn (${failure}) without duplicating the question`, async ({ context, page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    await page.addInitScript(() => {
      localStorage.setItem('aether_view_mode', 'write');
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('ollama_enabled', 'true');
      localStorage.setItem('ai_provider', 'ollama');
    });
    const requests: { role: string; content: string }[][] = [];
    await page.route('**/api/ai/proxy', route => {
      requests.push(route.request().postDataJSON().body.messages);
      const frame = { choices: [{ delta: { content: 'Balasan pengganti selesai.' }, finish_reason: 'stop' }] };
      return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify(frame) + '\n\n' });
    });
    await page.route('**/__seed_nova_retry', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_nova_retry');
    await page.evaluate(async failure => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.add({ id: 1, name: 'Novel', description: '', createdAt: 1, lastOpened: 1 });
      await db.chapters.add({ id: 1, projectId: 1, title: 'Bab uji', content: '<p>Naskah</p>', order: 0, lastModified: 1 });
      await db.chatSessions.add({
        projectId: 1, chapterId: 1, title: 'Chapter 1 Scribble', kind: 'scribble', lastMessageAt: 4,
        messages: [
          { id: '1', role: 'user', content: 'Pertanyaan lama', timestamp: 1 },
          { id: '2', role: 'model', content: 'Kesalahan lama', isError: true, timestamp: 2 },
          { id: '3', role: 'user', content: 'Pertanyaan terbaru', timestamp: 3 },
          { id: '4', role: 'model', content: 'Balasan gagal terbaru', timestamp: 4,
            ...(failure === 'error' ? { isError: true } : { finishStatus: 'interrupted' as const }) },
        ],
      });
    }, failure);
    await page.goto('/');
    const open = page.getByRole('button', { name: 'Asisten AI', exact: true }).and(page.locator('[aria-pressed]'));
    await open.click();
    const retry = page.getByRole('button', { name: 'Coba Lagi', exact: true });
    const input = page.getByPlaceholder('Tanyakan apa saja tentang lore-mu...');
    await expect(page.getByText('Kesalahan lama', { exact: true })).toBeVisible();
    await expect(retry).toHaveCount(1);
    await expect(page.getByText('Balasan gagal terbaru', { exact: true }).locator('../..').getByRole('button', { name: 'Coba Lagi' })).toBeVisible();
    await input.fill('Draf lain yang belum dikirim');
    await retry.click();
    await expect(page.getByText('Balasan pengganti selesai.', { exact: true })).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(requests[0].filter(message => message.role === 'user').map(message => message.content)).toEqual([
      'Pertanyaan lama', expect.stringMatching(/USER MESSAGE: Pertanyaan terbaru$/),
    ]);
    await expect(input).toHaveValue('Draf lain yang belum dikirim');
    await expect(page.getByText('Pertanyaan terbaru', { exact: true })).toHaveCount(1);
    await expect(page.getByText('Balasan gagal terbaru', { exact: true })).toHaveCount(0);
    await expect(retry).toHaveCount(0);
    await page.getByRole('button', { name: 'Tutup asisten' }).click();
    await open.click();
    await expect(page.getByText('Balasan pengganti selesai.', { exact: true })).toBeVisible();
    await expect(page.getByText('Kesalahan lama', { exact: true })).toBeVisible();
    await expect(retry).toHaveCount(0);
  });
}
