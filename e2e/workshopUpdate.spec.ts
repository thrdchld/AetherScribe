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

for (const width of [1280, 390]) {
  test(`scrolls to the end of a long workshop home at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.chatSessions.bulkAdd(Array.from({ length: 20 }, (_, index) => ({
        projectId: 1, kind: 'workshop' as const, title: 'Lokakarya: Entri baru', lastMessageAt: 20 - index,
        messages: [{ role: 'user' as const, content: `Rancang tokoh ${index + 1}`, timestamp: 20 - index }],
      })));
    });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Ruang Kerja' });
    await expect(page.getByRole('heading', { name: 'Kamus Data (Codex)' })).toBeVisible();
    if (width < 768 && !await nav.evaluate(element => element.getBoundingClientRect().right > 0)) {
      await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
    }
    await nav.getByRole('button', { name: 'Lokakarya', exact: true }).click();
    const first = page.getByRole('button', { name: 'Buka draf Rancang tokoh 1', exact: true });
    const last = page.getByRole('button', { name: 'Buka draf Rancang tokoh 20', exact: true });
    await expect(first).toBeInViewport();
    await expect(last).not.toBeInViewport();
    const initialTop = await first.evaluate(element => element.getBoundingClientRect().top);
    if (width === 390) {
      const client = await page.context().newCDPSession(page);
      for (let gesture = 0; gesture < 6; gesture += 1) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 190, y: 620 }] });
        for (const y of [590, 490, 390, 290, 190, 120]) {
          await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 190, y }] });
        }
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
      await client.detach();
      await expect.poll(() => first.evaluate(element => element.getBoundingClientRect().top)).toBeLessThan(initialTop);
    } else {
      await page.mouse.move(width - 90, 600);
      await page.mouse.wheel(0, 4000);
    }
    await expect(last).toBeInViewport({ ratio: 1 });
    await last.click();
    await expect(page.getByRole('region', { name: 'Riwayat obrolan' }).getByText('Rancang tokoh 20', { exact: true })).toBeVisible();
    if (width === 390) {
      await page.getByRole('button', { name: 'Kembali', exact: true }).click();
      await page.getByRole('button', { name: 'Hapus draf Rancang tokoh 1', exact: true }).click();
      await page.getByRole('alertdialog', { name: 'Hapus draf?' }).getByRole('button', { name: 'Hapus draf', exact: true }).click();
      await expect(first).toHaveCount(0);
      await expect(last).toHaveCount(1);
    }
  });

  test(`opens the workshop home from the sidebar at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Ruang Kerja' });
    const workshop = navigation.getByRole('button', { name: 'Lokakarya', exact: true });
    await expect(page.getByRole('heading', { name: 'Kamus Data (Codex)' })).toBeVisible();
    if (width < 768 && !await navigation.evaluate(element => element.getBoundingClientRect().right > 0)) {
      await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
    }
    await expect(navigation.getByRole('button', { name: 'Dunia & Lore', exact: true })).toHaveAttribute('aria-expanded', 'true');
    await workshop.click();
    const search = page.getByRole('searchbox', { name: 'Cari entitas, draf, atau topik' });
    const activity = page.getByRole('region', { name: 'Lanjutkan lokakarya' });
    await expect(activity.getByRole('status')).toHaveText('Cari nama atau alias entri Codex untuk memulai diskusi.');
    await search.fill('Sang Penjaga');
    await expect(page.getByRole('button', { name: 'Mira', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Raka', exact: true }).click();
    const profile = page.getByRole('region', { name: 'Profil entitas' });
    await expect(profile.getByRole('heading', { name: 'Raka', exact: true })).toBeVisible();
    await expect(profile.getByText('Karakter', { exact: true })).toBeVisible();
    await expect(profile.getByText('Alias · Sang Penjaga', { exact: true })).toBeVisible();
    await expect(profile.getByText('Raka menjaga gerbang.', { exact: true })).toBeVisible();
    await expect(profile.getByRole('list', { name: 'Tag entitas' })).toHaveText('gerbang');
    await expect(profile.getByText('Asal-usul tersembunyi.', { exact: true })).toHaveCount(0);
    const conversations = page.getByRole('tab', { name: 'Percakapan', exact: true });
    const occurrences = page.getByRole('tab', { name: 'Kemunculan di naskah', exact: true });
    await expect(conversations).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Belum ada percakapan.')).toBeVisible();
    if (width === 390) {
      await page.setViewportSize({ width: 320, height: 850 });
      const [firstTab, secondTab] = await page.getByRole('tablist', { name: 'Lokakarya Raka' })
        .getByRole('tab').evaluateAll(tabs => tabs.map(tab => tab.getBoundingClientRect().top));
      expect(firstTab).toBe(secondTab);
      await page.setViewportSize({ width, height: 850 });
    }
    if (width < 768) await occurrences.click();
    else {
      await conversations.press('ArrowRight');
      await expect(occurrences).toBeFocused();
    }
    const occurrencePanel = page.getByRole('tabpanel', { name: 'Kemunculan di naskah' });
    await expect(occurrencePanel.locator('summary')).toHaveText(['Bab 12 · 1 kemunculan', 'Bab 14 · 1 kemunculan']);
    await occurrencePanel.getByText('Bab 14 · 1 kemunculan', { exact: true }).click();
    await expect(occurrencePanel.getByText('Ringkasan dari kutipan')).toBeVisible();
    await expect(occurrencePanel.locator('blockquote')).toHaveText('Setelah dirawat, Sang Penjaga pulih.');
    await occurrencePanel.getByText('Bab 12 · 1 kemunculan', { exact: true }).click();
    await expect(occurrencePanel.locator('blockquote')).toHaveText('Raka kehilangan tangan kiri.');
    const sessionCount = await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      return db.chatSessions.count();
    });
    expect(sessionCount).toBe(0);
    await conversations.click();
    const startDiscussion = page.getByRole('button', { name: 'Mulai diskusi baru' });
    await startDiscussion.click();
    await expect(page.getByText(/Mari kembangkan/)).toBeVisible();
    await page.getByRole('button', { name: 'Kembali', exact: true }).click();
    await expect(conversations).toHaveAttribute('aria-selected', 'true');
    await expect(startDiscussion).toBeFocused();
    await page.getByRole('button', { name: 'Kembali', exact: true }).click();
    await page.getByRole('button', { name: 'Buat entri baru', exact: true }).click();
    await expect(page.getByText(/Mari rancang entri Codex baru lewat diskusi/)).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Naskah', exact: true })).toHaveCount(0);
    if (width < 768) await page.getByRole('button', { name: 'Draf Entitas', exact: true }).click();
    await expect(page.getByRole('switch', { name: 'Isi draf otomatis' })).toBeChecked();
    const draftFields = page.getByRole('group', { name: 'Isi draf entitas' });
    await expect(draftFields.locator('label:visible')).toHaveText(['Nama Entri *', 'Kategori', 'Deskripsi (Markdown) *']);
    await expect(draftFields.getByRole('textbox', { name: 'Alias', exact: true })).toHaveCount(0);
    const audit = page.getByRole('button', { name: 'Audit', exact: true });
    await audit.click();
    const auditMenu = page.getByRole('dialog', { name: 'Audit konsistensi' });
    await expect(auditMenu.getByRole('button', { name: /^Audit lore/ })).toBeDisabled();
    await expect(auditMenu.getByRole('button', { name: /^Audit naskah/ })).toBeDisabled();
    await auditMenu.getByRole('button', { name: 'Tutup', exact: true }).click();
    await expect(audit).toBeFocused();
    await page.getByRole('button', { name: 'Kembali', exact: true }).click();
    await expect(search).toBeVisible();
    expect(await activity.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);

    await search.fill('Sang Penjaga');
    await page.getByRole('button', { name: 'Raka', exact: true }).click();
    await profile.getByRole('button', { name: 'Lihat profil di Codex' }).click();
    const detail = page.getByRole('dialog', { name: 'Raka', exact: true });
    await expect(detail).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();

    const create = page.getByRole('group', { name: 'Buat entri Codex' });
    const manualForm = page.locator('[data-codex-form]');
    await create.getByRole('button', { name: 'Buat entri manual', exact: true }).click();
    await expect(manualForm.getByRole('heading', { name: 'Entri Codex Baru' })).toBeVisible();
    await manualForm.getByRole('button', { name: 'Batal', exact: true }).click();
    await create.getByRole('button', { name: 'Buat entri dengan AI', exact: true }).click();
    await expect(page.getByText(/Mari rancang entri Codex baru lewat diskusi/)).toBeVisible();
    await expect(manualForm).toHaveCount(0);
    await page.getByRole('button', { name: 'Kembali', exact: true }).click();
    await expect(create).toBeVisible();
  });
}

test('lists recent workshop work and opens the exact saved conversation', async ({ page }) => {
  let newPrompt = '';
  await page.route('**/api/ai/proxy', route => {
    newPrompt = JSON.stringify(route.request().postDataJSON().body.messages);
    const frame = { choices: [{ delta: { content: 'Raka bisa belajar mempercayai rekannya.' }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  const sessionCount = await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 2, name: 'Proyek lain', description: '', createdAt: 1, lastOpened: 0 });
    await db.codex.add({ id: 3, projectId: 1, name: 'Tara', category: 'character', description: '', aliases: [], tags: [] });
    await db.chatSessions.bulkAdd([
      { projectId: 1, kind: 'workshop', workshopKey: 'entry:1', title: 'Raka', lastMessageAt: 10, messages: [{ role: 'user', content: 'Obrolan lama Raka', timestamp: 10 }] },
      { projectId: 1, kind: 'workshop', workshopKey: 'entry:2', title: 'Mira', lastMessageAt: 20, messages: [{ role: 'user', content: 'Apa tujuan Mira?', timestamp: 20 }] },
      { projectId: 1, kind: 'workshop', workshopKey: 'entry:01', title: 'Nama lama', lastMessageAt: 30, messages: [{ role: 'user', content: 'Mengapa Raka menjaga gerbang?', timestamp: 30 }] },
      { projectId: 1, kind: 'workshop', workshopKey: 'entry:3', title: 'Tara', lastMessageAt: 45, messages: [{ role: 'model', content: 'Selamat datang', isWelcome: true, timestamp: 45 }] },
      { projectId: 1, kind: 'workshop', workshopKey: 'new:__blank__', title: 'Lokakarya: Entri baru', lastMessageAt: 12, messages: [{ role: 'user', content: 'Saya ingin membuat guru untuk Raka.', timestamp: 12 }] },
      { projectId: 1, kind: 'workshop', workshopKey: 'quote:4:123', title: 'Lokakarya: Entri baru', lastMessageAt: 25, messages: [{ role: 'user', content: 'Saya ingin membuat kota pelabuhan.', timestamp: 25 }] },
      { projectId: 1, kind: 'studio', title: 'Diskusi lain', lastMessageAt: 50, messages: [{ role: 'user', content: 'Obrolan biasa', timestamp: 50 }] },
      { projectId: 2, kind: 'workshop', workshopKey: 'new:__blank__', title: 'Draf proyek lain', lastMessageAt: 60, messages: [{ role: 'user', content: 'Draf dari proyek lain', timestamp: 60 }] },
    ]);
    return db.chatSessions.count();
  });
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Ruang Kerja' });
  await navigation.getByRole('button', { name: 'Lokakarya', exact: true }).click();
  const recent = page.getByRole('region', { name: 'Entitas dengan riwayat' });
  const drafts = page.getByRole('region', { name: 'Draf belum selesai' });
  const summaries = page.getByRole('group', { name: 'Ringkasan pekerjaan' });
  const filters = page.getByRole('group', { name: 'Filter aktivitas' });
  const search = page.getByRole('searchbox');
  await expect(summaries.getByRole('button', { name: /Entitas dengan riwayat/ })).toHaveText('2Entitas dengan riwayat');
  await expect(summaries.getByRole('button', { name: /Draf belum selesai/ })).toHaveText('2Draf belum selesai');
  await expect(recent.getByRole('listitem')).toHaveText([/Raka.*Mengapa Raka menjaga gerbang\?.*2 percakapan/, /Mira.*Apa tujuan Mira\?.*1 percakapan/]);
  const draftLinks = drafts.getByRole('button', { name: /^Buka draf/ });
  await expect(draftLinks).toHaveText([/Saya ingin membuat kota pelabuhan\./, /Saya ingin membuat guru untuk Raka\./]);
  await summaries.getByRole('button', { name: /Draf belum selesai/ }).click();
  await expect(filters.getByRole('button', { name: 'Draf', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(recent).toHaveCount(0);
  await search.fill('guru');
  await expect(draftLinks).toHaveCount(1);
  await expect(drafts.getByRole('button', { name: 'Buka draf Saya ingin membuat guru untuk Raka.' })).toBeVisible();
  await filters.getByRole('button', { name: 'Entitas', exact: true }).click();
  await expect(drafts).toHaveCount(0);
  await expect(page.getByText('Tidak ada hasil yang cocok.')).toBeVisible();
  await search.fill('Obrolan lama Raka');
  await expect(recent.getByRole('listitem')).toHaveCount(1);
  await recent.getByRole('button', { name: 'Lanjutkan diskusi Raka' }).click();
  const messages = page.getByRole('region', { name: 'Riwayat obrolan' });
  await expect(messages.getByText('Mengapa Raka menjaga gerbang?', { exact: true })).toBeVisible();
  await expect(messages.getByText('Obrolan lama Raka', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await recent.getByRole('button', { name: 'Buka riwayat Raka' }).click();
  const conversations = page.getByRole('tabpanel', { name: 'Percakapan' });
  await expect(conversations.getByRole('listitem')).toHaveText([/^Mengapa Raka menjaga gerbang\?/, /^Obrolan lama Raka/]);
  await expect(conversations.locator('time')).toHaveCount(2);
  await conversations.getByRole('button', { name: 'Mengapa Raka menjaga gerbang?', exact: true }).click();
  await expect(messages.getByText('Mengapa Raka menjaga gerbang?', { exact: true })).toBeVisible();
  await expect(messages.getByText('Obrolan lama Raka', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await expect(conversations.getByRole('button', { name: 'Mengapa Raka menjaga gerbang?', exact: true })).toBeFocused();
  await conversations.getByRole('button', { name: 'Obrolan lama Raka', exact: true }).click();
  await expect(messages.getByText('Obrolan lama Raka', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await drafts.getByRole('button', { name: 'Buka draf Saya ingin membuat kota pelabuhan.' }).click();
  await expect(page.getByText('Saya ingin membuat kota pelabuhan.', { exact: true })).toBeVisible();
  await expect(page.getByText(/Kutipan asal tidak tersimpan/)).toBeVisible();
  await expect(page.getByText('Saya ingin membuat guru untuk Raka.', { exact: true })).toHaveCount(0);
  const countAfterResume = await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    return db.chatSessions.count();
  });
  expect(countAfterResume).toBe(sessionCount);
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await recent.getByRole('button', { name: 'Buka riwayat Raka' }).click();
  await page.getByRole('button', { name: 'Mulai diskusi baru' }).click();
  await expect(messages.getByText('Obrolan lama Raka', { exact: true })).toHaveCount(0);
  await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill('Bagaimana Raka mempercayai rekannya?');
  await page.getByRole('button', { name: 'Kirim pesan' }).click();
  await expect(page.getByText('Raka bisa belajar mempercayai rekannya.', { exact: true })).toBeVisible();
  expect(newPrompt).not.toContain('Obrolan lama Raka');
  expect(newPrompt).not.toContain('Mengapa Raka menjaga gerbang?');
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await expect(conversations.getByRole('listitem')).toHaveText([
    /^Bagaimana Raka mempercayai rekannya\?/, /^Mengapa Raka menjaga gerbang\?/, /^Obrolan lama Raka/,
  ]);
  const oldTopic = conversations.getByRole('button', { name: 'Obrolan lama Raka', exact: true });
  const deleteTopic = conversations.getByRole('button', { name: 'Hapus percakapan Obrolan lama Raka', exact: true });
  const topicConfirmation = page.getByRole('alertdialog', { name: 'Hapus percakapan?' });
  await deleteTopic.click();
  await topicConfirmation.getByRole('button', { name: 'Batal', exact: true }).click();
  await expect(oldTopic).toBeVisible();
  await deleteTopic.click();
  await topicConfirmation.getByRole('button', { name: 'Hapus percakapan', exact: true }).click();
  await expect(oldTopic).toHaveCount(0);
  await expect(conversations.getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await drafts.getByRole('button', { name: 'Hapus draf Saya ingin membuat kota pelabuhan.', exact: true }).click();
  await page.getByRole('alertdialog', { name: 'Hapus draf?' }).getByRole('button', { name: 'Hapus draf', exact: true }).click();
  await expect(draftLinks).toHaveText([/Saya ingin membuat guru untuk Raka\./]);
  const remaining = await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    return { raka: await db.codex.get(1), questions: (await db.chatSessions.toArray()).flatMap(session => session.messages.map(message => message.content)) };
  });
  expect(remaining.raka?.name).toBe('Raka');
  expect(remaining.questions).not.toContain('Obrolan lama Raka');
  expect(remaining.questions).not.toContain('Saya ingin membuat kota pelabuhan.');
});

for (const width of [1280, 390]) {
  test(`switches between workshop topics safely at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    const first = 'Apa tugas Raka di gerbang?';
    const second = 'Kapan Raka belajar memanah?';
    await page.evaluate(async ({ first, second }) => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.chatSessions.bulkAdd([first, second].map((content, index) => ({
        projectId: 1, kind: 'workshop' as const, workshopKey: 'entry:1', title: 'Raka', lastMessageAt: index + 1,
        messages: [{ id: `topic-${index}`, role: 'user' as const, content, timestamp: index + 1 }],
      })));
    }, { first, second });
    await page.goto('/');
    if (width < 768) await page.getByRole('complementary').getByRole('button', { name: 'Codex', exact: true }).click();
    await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Raka', exact: true }) }).click();
    await page.getByRole('button', { name: 'Kembangkan Raka di Lokakarya' }).click();
    await page.getByRole('button', { name: first, exact: true }).click();
    const composer = page.getByRole('textbox', { name: 'Pesan', exact: true });
    const messages = page.getByRole('region', { name: 'Riwayat obrolan' });
    const toggle = page.getByRole('button', { name: 'Riwayat', exact: true });
    const history = page.getByRole(width < 768 ? 'dialog' : 'complementary', { name: 'Riwayat percakapan entri' });
    const openHistory = async () => {
      if (!await history.isVisible()) await toggle.click();
      await expect(history).toBeVisible();
    };
    await expect(messages.getByText(first, { exact: true })).toBeVisible();
    const alias = page.getByRole('textbox', { name: /^Alias\b/ });
    if (width >= 768) {
      await page.locator('summary').filter({ hasText: /^Alias dan tag/ }).click();
      await alias.fill('Sang Penjaga, Pengawal');
    }
    await composer.fill('Pertanyaan lanjutan yang sedang ditulis.');
    await openHistory();
    await expect(history.getByRole('button', { name: first, exact: true })).toHaveAttribute('aria-current', 'true');
    const search = history.getByRole('searchbox', { name: 'Cari topik' });
    await search.fill('memanah');
    await expect(history.getByRole('button', { name: first, exact: true })).toHaveCount(0);
    await history.getByRole('button', { name: second, exact: true }).click();
    const leave = page.getByRole('alertdialog', { name: 'Pindah dari diskusi ini?' });
    if (width >= 768) {
      await expect(leave.getByText('Suntingan profil yang belum disimpan', { exact: true })).toBeVisible();
      await leave.getByRole('button', { name: 'Tetap di diskusi' }).click();
      await expect(composer).toHaveValue('Pertanyaan lanjutan yang sedang ditulis.');
      await expect(alias).toHaveValue('Sang Penjaga, Pengawal');
      await openHistory();
      await history.getByRole('button', { name: second, exact: true }).click();
      await leave.getByRole('button', { name: 'Pindah diskusi', exact: true }).click();
    }
    await expect(messages.getByText(second, { exact: true })).toBeVisible();
    await expect(messages.getByText(first, { exact: true })).toHaveCount(0);
    await expect(composer).toHaveValue('');
    await openHistory();
    await history.getByRole('button', { name: first, exact: true }).click();
    await expect(composer).toHaveValue('Pertanyaan lanjutan yang sedang ditulis.');
    if (width >= 768) {
      await page.locator('summary').filter({ hasText: /^Alias dan tag/ }).click();
      await expect(alias).toHaveValue('Sang Penjaga');
    }
    await openHistory();
    await history.getByRole('button', { name: 'Diskusi baru', exact: true }).click();
    await expect(messages.getByText(/Mari kembangkan/)).toBeVisible();
    await expect(messages.getByText(second, { exact: true })).toHaveCount(0);
    await openHistory();
    await history.getByRole('button', { name: 'Riwayat entitas', exact: true }).click();
    const topics = page.getByRole('tabpanel', { name: 'Percakapan' });
    await expect(topics.getByRole('listitem')).toHaveCount(2);
  });
}

test('starts a categorized workshop draft and restores its category after reload', async ({ page }) => {
  await page.goto('/');
  const openHome = () => page.getByRole('navigation', { name: 'Ruang Kerja' })
    .getByRole('button', { name: 'Lokakarya', exact: true }).click();
  await openHome();
  const create = page.getByRole('button', { name: 'Buat entri baru', exact: true });
  await expect(create).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Mulai mengembangkan dunia' })).toHaveCount(0);
  await create.click();
  const category = page.getByRole('combobox', { name: 'Kategori', exact: true });
  await category.selectOption('magic');
  const name = page.getByPlaceholder('misal: Aldric');
  await name.fill('Sihir Ombak');
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await page.reload();
  await openHome();
  await create.click();
  await expect(category).toHaveValue('character');
  await expect(name).toHaveValue('');
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  const drafts = page.getByRole('region', { name: 'Draf belum selesai' });
  await drafts.getByRole('button', { name: 'Buka draf Sihir Ombak' }).click();
  await expect(category).toHaveValue('magic');
  await expect(name).toHaveValue('Sihir Ombak');
});

test('restores separate workshop forms and moves the saved draft conversation to its Codex entry', async ({ page }) => {
  await page.route('**/api/ai/proxy', route => {
    const content = 'Aruna bisa mengajar Raka dengan perumpamaan.\n```codex-draft\n{"name":"Aruna","description":"Guru yang sabar."}\n```';
    const frame = { choices: [{ delta: { content }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.goto('/');
  const openHome = () => page.getByRole('navigation', { name: 'Ruang Kerja' })
    .getByRole('button', { name: 'Lokakarya', exact: true }).click();
  const start = page.getByRole('button', { name: 'Buat entri baru', exact: true });
  const name = page.getByPlaceholder('misal: Aldric');
  const description = page.getByRole('textbox', { name: /Deskripsi/ });
  const metadata = page.locator('summary').filter({ hasText: /^Alias dan tag/ });
  const drafts = page.getByRole('region', { name: 'Draf belum selesai' });
  const question = 'Saya ingin membuat guru untuk Raka.';
  await openHome();
  await start.click();
  await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill(question);
  await page.getByRole('button', { name: 'Kirim pesan' }).click();
  await expect(name).toHaveValue('Aruna');
  await description.fill('Mentor Raka yang menjaga perpustakaan.');
  await metadata.click();
  await page.getByRole('textbox', { name: 'Alias', exact: true }).pressSequentially('Guru, Penjaga');
  await page.getByRole('textbox', { name: 'Tag', exact: true }).fill('mentor, pelabuhan');
  await metadata.click();
  await expect(metadata).toContainText('2 alias · 2 tag');
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await expect(drafts.getByRole('button', { name: /^Buka draf Aruna/ })).toBeVisible();
  await start.click();
  await expect(name).toHaveValue('');
  await expect(page.getByText(question, { exact: true })).toHaveCount(0);
  await name.fill('Kota Pelabuhan');
  await page.getByRole('combobox', { name: 'Kategori', exact: true }).selectOption('location');
  await description.fill('Kota di muara sungai.');
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  const draftLinks = drafts.getByRole('button', { name: /^Buka draf/ });
  await expect(draftLinks).toHaveCount(2);
  await page.reload();
  await openHome();
  await expect(draftLinks).toHaveText([/Kota Pelabuhan.*Lokasi/, /Aruna/]);
  await drafts.getByRole('button', { name: 'Buka draf Kota Pelabuhan' }).click();
  await expect(description).toHaveValue('Kota di muara sungai.');
  await expect(page.getByRole('combobox', { name: 'Kategori', exact: true })).toHaveValue('location');
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await drafts.getByRole('button', { name: /^Buka draf Aruna/ }).click();
  await expect(description).toHaveValue('Mentor Raka yang menjaga perpustakaan.');
  await expect(metadata).toContainText('2 alias · 2 tag');
  await metadata.click();
  await expect(page.getByRole('textbox', { name: 'Alias', exact: true })).toHaveValue('Guru, Penjaga');
  await expect(page.getByRole('textbox', { name: 'Tag', exact: true })).toHaveValue('mentor, pelabuhan');
  await expect(page.getByRole('region', { name: 'Riwayat obrolan' }).getByText(question, { exact: true })).toBeVisible();
  const composer = page.getByPlaceholder('Diskusikan entitas ini dengan AI...');
  await composer.fill('Ide lanjutan tentang perpustakaan.');
  await page.getByRole('button', { name: 'Simpan ke Codex', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Simpan perubahan', exact: true })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Profil entitas' })).toBeVisible();
  await expect(composer).toHaveValue('Ide lanjutan tentang perpustakaan.');
  await expect(page.getByRole('switch', { name: 'Isi draf otomatis' })).toBeChecked();
  await expect(page.getByRole('region', { name: 'Riwayat obrolan' }).getByText(question, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await expect(draftLinks).toHaveText([/Kota Pelabuhan.*Lokasi/]);
  const recent = page.getByRole('region', { name: 'Entitas dengan riwayat' });
  await expect(recent.getByRole('listitem')).toHaveCount(1);
  await recent.getByRole('button', { name: 'Buka riwayat Aruna' }).click();
  await page.getByRole('button', { name: question, exact: true }).click();
  await expect(page.getByRole('region', { name: 'Riwayat obrolan' }).getByText(question, { exact: true })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Isi draf otomatis' })).toBeChecked();
  await expect(description).toHaveValue('Mentor Raka yang menjaga perpustakaan.');
  await metadata.click();
  await expect(page.getByRole('textbox', { name: 'Alias', exact: true })).toHaveValue('Guru, Penjaga');
  await expect(page.getByRole('textbox', { name: 'Tag', exact: true })).toHaveValue('mentor, pelabuhan');
});

test('stays in the conversation after publishing before the first message and reopens it on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/');
  const openHome = async () => {
    await page.getByRole('complementary').getByRole('button', { name: 'Lokakarya', exact: true }).click();
  };
  await openHome();
  await page.getByRole('button', { name: 'Buat entri baru', exact: true }).click();
  const openForm = () => page.getByRole('button', { name: 'Draf Entitas', exact: true }).click();
  await openForm();
  await page.getByPlaceholder('misal: Aldric').fill('Aruna');
  const description = page.getByRole('textbox', { name: /Deskripsi/ });
  const autoFill = page.getByRole('switch', { name: 'Isi draf otomatis' });
  await description.fill('Guru di kota pelabuhan.');
  await autoFill.click();
  await page.getByRole('button', { name: 'Simpan ke Codex', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Profil entitas' })).toBeVisible();
  await expect(autoFill).not.toBeChecked();
  await page.getByRole('button', { name: 'Diskusi', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Ruang obrolan' })).toBeVisible();
  await page.reload();
  await openHome();
  await page.getByRole('button', { name: 'Buka riwayat Aruna', exact: true }).click();
  await page.getByRole('button', { name: 'Lokakarya: Aruna', exact: true }).click();
  await openForm();
  await expect(description).toHaveValue('Guru di kota pelabuhan.');
  await expect(autoFill).not.toBeChecked();
});

test('finds an unsent workshop question on the home page before filling any Codex fields', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/');
  const openHome = () => page.getByRole('navigation', { name: 'Ruang Kerja' }).getByRole('button', { name: 'Lokakarya', exact: true }).click();
  await openHome();
  await page.getByRole('button', { name: 'Buat entri baru', exact: true }).click();
  const composer = page.getByRole('textbox', { name: 'Pesan', exact: true });
  const question = 'Saya ingin membuat guru untuk Raka.';
  await composer.fill(question);
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  const resume = page.getByRole('button', { name: `Buka draf ${question}`, exact: true });
  await expect(resume).toBeVisible();
  await page.reload();
  await openHome();
  await resume.click();
  await expect(composer).toHaveValue(question);
  await expect(page.getByRole('region', { name: 'Riwayat obrolan' }).getByText(question, { exact: true })).toHaveCount(0);
});

test('attaches optional Codex, chapter, and quote references to new workshop entries and preserves them on retry', async ({ page }) => {
  const prompts: string[] = [];
  await page.route('**/api/ai/proxy', route => {
    prompts.push(JSON.stringify(route.request().postDataJSON().body.messages));
    const frame = { choices: [{ delta: { content: 'Aruna bisa menjadi guru yang sabar.' }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Ruang Kerja' });
  await navigation.getByRole('button', { name: 'Lokakarya', exact: true }).click();
  await page.getByRole('button', { name: 'Buat entri baru', exact: true }).click();
  const composer = page.getByPlaceholder('Diskusikan entitas ini dengan AI...');
  const send = page.getByRole('button', { name: 'Kirim pesan', exact: true });
  const name = page.getByPlaceholder('misal: Aldric');
  await name.fill('Aruna');
  await composer.fill('Saya ingin merancang seorang guru.');
  await send.click();
  await expect(page.getByText('Aruna bisa menjadi guru yang sabar.', { exact: true })).toHaveCount(1);
  expect(prompts[0]).not.toContain('[Profil Codex rujukan:');
  const open = page.getByRole('button', { name: 'Lampirkan rujukan', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Lampirkan rujukan' });
  await open.click();
  await dialog.getByRole('searchbox', { name: 'Cari Codex' }).fill('Sang Penjaga');
  await dialog.getByRole('combobox', { name: 'Entri Codex' }).selectOption({ label: 'Raka' });
  await dialog.getByRole('button', { name: 'Lampirkan Codex', exact: true }).click();
  await open.click();
  await dialog.getByRole('combobox', { name: 'Bab rujukan' }).selectOption({ label: 'Bab 14' });
  await dialog.getByRole('button', { name: 'Lampirkan bab', exact: true }).click();
  await open.click();
  await dialog.getByRole('combobox', { name: 'Bab rujukan' }).selectOption({ label: 'Bab 15' });
  await dialog.getByRole('searchbox', { name: 'Kata atau frasa dalam bab' }).fill('busurnya');
  await dialog.getByRole('button', { name: 'Cari kutipan', exact: true }).click();
  await expect(dialog.locator('blockquote')).toHaveText('Ia kembali memegang busurnya.');
  await dialog.getByRole('button', { name: 'Lampirkan kutipan', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Rujukan terlampir' })).toContainText('Codex · Raka');
  await expect(name).toHaveValue('Aruna');
  const followUp = 'Bagaimana Aruna bisa mengajar murid barunya?';
  await composer.fill(followUp);
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await page.reload();
  await navigation.getByRole('button', { name: 'Lokakarya', exact: true }).click();
  await page.getByRole('button', { name: 'Buka draf Aruna', exact: true }).click();
  await expect(composer).toHaveValue(followUp);
  const restored = page.getByRole('list', { name: 'Rujukan terlampir' });
  await expect(restored.getByRole('listitem')).toHaveCount(3);
  await send.click();
  await expect(page.getByText('Aruna bisa menjadi guru yang sabar.', { exact: true })).toHaveCount(2);
  expect(prompts[1]).toContain('[Profil Codex rujukan: Raka]');
  expect(prompts[1]).toContain('Sang Penjaga pulih.');
  expect(prompts[1]).toContain('Ia kembali memegang busurnya.');
  await expect(page.getByRole('list', { name: 'Rujukan terlampir' })).toHaveCount(0);
  await page.getByText('Konteks permintaan', { exact: true }).last().click();
  const sent = page.locator('summary').filter({ hasText: 'Rujukan terlampir' });
  await sent.click();
  await expect(sent.locator('..').getByText('Codex · Raka', { exact: true })).toBeVisible();
  await expect(sent.locator('..').getByText('Ia kembali memegang busurnya.', { exact: true })).toBeVisible();
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.chapters.update(15, { content: '<p>Busurnya sudah hancur.</p>', lastModified: 2 });
  });
  await page.getByRole('button', { name: 'Regenerasi' }).click();
  await expect.poll(() => prompts.length).toBe(3);
  expect(prompts[2]).toContain('Ia kembali memegang busurnya.');
  expect(prompts[2]).not.toContain('Busurnya sudah hancur.');
});

for (const outcome of ['length', 'interrupted'] as const) {
  test(`continues a ${outcome} workshop answer after reopening without dropping the draft or references`, async ({ page }) => {
    const mobile = outcome === 'interrupted';
    await page.setViewportSize({ width: mobile ? 390 : 1280, height: 850 });
    const requests: Array<Array<{ role: string; content: string }>> = [];
    await page.route('**/api/ai/proxy', route => {
      const turn = requests.push(route.request().postDataJSON().body.messages);
      const first = 'Aruna mengajar di perpustakaan.\n```codex-draft\n{"description":"Draf belum selesai';
      const continuation = 'Ia mengajar dengan peta tua.\n\n```codex-draft\n{"description":"Mentor yang mengajar dengan peta."}\n```';
      const frame = { choices: [{ delta: { content: turn === 1 ? first : continuation },
        finish_reason: turn === 1 ? (outcome === 'length' ? 'length' : null) : 'stop' }] };
      return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
    });
    const openHome = () => (mobile ? page.getByRole('complementary') : page.getByRole('navigation', { name: 'Ruang Kerja' }))
      .getByRole('button', { name: 'Lokakarya', exact: true }).click();
    const showForm = async () => { if (mobile) await page.getByRole('button', { name: 'Draf Entitas', exact: true }).click(); };
    const showDiscussion = async () => { if (mobile) await page.getByRole('button', { name: 'Diskusi', exact: true }).click(); };
    const question = 'Bagaimana Aruna mengajar Raka?';
    const description = page.getByRole('textbox', { name: /Deskripsi/ });
    const history = page.getByRole('region', { name: 'Riwayat obrolan' });
    const keepGoing = history.getByRole('button', { name: 'Lanjutkan jawaban', exact: true });
    const status = history.getByText(outcome === 'length' ? 'Jawaban mencapai batas panjang.' : 'Respons terputus. Teks yang sudah diterima tersimpan.', { exact: true });
    await page.goto('/');
    await openHome();
    await page.getByRole('button', { name: 'Buat entri baru', exact: true }).click();
    await showForm();
    await page.getByPlaceholder('misal: Aldric').fill('Aruna');
    await description.fill('Catatan awal penulis.');
    await showDiscussion();
    await page.getByRole('button', { name: 'Lampirkan rujukan', exact: true }).click();
    const picker = page.getByRole('dialog', { name: 'Lampirkan rujukan' });
    await picker.getByRole('combobox', { name: 'Entri Codex' }).selectOption({ label: 'Raka' });
    await picker.getByRole('button', { name: 'Lampirkan Codex', exact: true }).click();
    await page.getByRole('button', { name: /^Lampirkan rujukan/ }).click();
    await picker.getByRole('combobox', { name: 'Bab rujukan' }).selectOption({ label: 'Bab 14' });
    await picker.getByRole('button', { name: 'Lampirkan bab', exact: true }).click();
    await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill(question);
    await page.getByRole('button', { name: 'Kirim pesan', exact: true }).click();
    await expect(status).toBeVisible();
    await expect(keepGoing).toBeEnabled();
    await expect(history.getByText('Aruna mengajar di perpustakaan.', { exact: true })).toBeVisible();
    expect(requests).toHaveLength(1);
    await page.getByRole('button', { name: 'Kembali', exact: true }).click();
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.codex.update(1, { description: 'Profil Raka berubah setelah pesan pertama.' });
      await db.chapters.update(14, { content: '<p>Sang Penjaga pindah ke pelabuhan.</p>', lastModified: 2 });
    });
    await page.reload();
    await openHome();
    await page.getByRole('button', { name: 'Buka draf Aruna' }).click();
    await expect(status).toBeVisible();
    await showForm();
    await expect(description).toHaveValue('Catatan awal penulis.');
    await showDiscussion();
    await keepGoing.click();
    await expect(history.getByText('Aruna mengajar di perpustakaan. Ia mengajar dengan peta tua.', { exact: true })).toBeVisible();
    await expect(history.getByText(question)).toHaveCount(1);
    await expect(status).toHaveCount(0);
    const replayedQuestion = requests[1].find(message => message.role === 'user' && message.content.includes(question));
    expect(replayedQuestion?.content).toContain('[Profil Codex rujukan: Raka]');
    expect(replayedQuestion?.content).toContain('Raka menjaga gerbang.');
    expect(replayedQuestion?.content).not.toContain('Profil Raka berubah');
    expect(requests[1].at(-1)?.content).toContain('Lanjutkan persis dari akhir jawaban sebelumnya');
    expect(requests[1].at(-1)?.content).toContain('Sang Penjaga pulih.');
    expect(requests[1].at(-1)?.content).not.toContain('Sang Penjaga pindah ke pelabuhan.');
    const continuationContext = history.getByText('Konteks sambungan terakhir', { exact: true });
    await continuationContext.click();
    await expect(continuationContext.locator('..').getByText(/ollama · /)).toBeVisible();
    await showForm();
    await expect(description).toHaveValue('Mentor yang mengajar dengan peta.');
  });
}

for (const width of [1280, 390]) {
  test(`uses and restores the workshop output limit per conversation at ${width}px`, async ({ page }) => {
    const mobile = width < 768;
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.chatSessions.add({ projectId: 1, kind: 'workshop', title: 'Lokakarya: Draf lama', lastMessageAt: 1, messages: [],
        workshopDraft: { name: 'Draf lama', category: 'character', description: '', aliases: [], tags: [] } });
    });
    const limits: number[] = [];
    await page.route('**/api/ai/proxy', route => {
      const limit = route.request().postDataJSON().body.max_tokens;
      limits.push(limit);
      if (limits.length === 1) return route.fulfill({ status: 401, json: { error: 'invalid key' } });
      if (limit === 8192) return route.fulfill({ status: 400, json: { error: 'maximum output tokens must be at most 4500' } });
      const content = limit === 4500 ? 'Aruna membuka peta.' : limit === 2048 ? 'Raka membaca petunjuknya.' : 'Jawaban baru untuk Raka.';
      const frame = { choices: [{ delta: { content }, finish_reason: limit === 4500 ? 'length' : 'stop' }] };
      return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
    });
    const openHome = () => page.getByRole('navigation', { name: 'Ruang Kerja' }).getByRole('button', { name: 'Lokakarya', exact: true }).click();
    const outputSettings = page.getByRole('button', { name: 'Atur panjang jawaban', exact: true });
    const outputLimit = page.getByRole('combobox', { name: 'Panjang jawaban', exact: true });
    const history = page.getByRole('region', { name: 'Riwayat obrolan' });
    const question = 'Bagaimana Aruna mengajar Raka?';
    const openLegacyDraft = () => page.getByRole('button', { name: 'Buka draf Draf lama', exact: true }).click();

    await page.goto('/');
    if (mobile) {
      await page.getByRole('complementary').getByRole('button', { name: 'Codex', exact: true }).click();
      await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Raka', exact: true }) }).click();
      await page.getByRole('button', { name: 'Kembangkan Raka di Lokakarya', exact: true }).click();
    } else {
      await openHome();
      await openLegacyDraft();
      await outputSettings.click();
      await expect(outputLimit).toHaveValue('2048');
      await page.getByRole('button', { name: 'Kembali', exact: true }).click();
      await page.getByRole('button', { name: 'Buat entri baru', exact: true }).click();
    }

    await outputSettings.click();
    await expect(outputLimit).toHaveValue('4096');
    await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill(question);
    await page.getByRole('button', { name: 'Kirim pesan', exact: true }).click();
    const retry = history.getByRole('button', { name: 'Coba Lagi', exact: true });
    await expect(retry).toBeEnabled();
    expect(limits).toEqual([4096]);
    await outputLimit.selectOption('8192');
    await retry.click();
    const keepGoing = history.getByRole('button', { name: 'Lanjutkan jawaban', exact: true });
    await expect(keepGoing).toBeEnabled();
    await expect(page.getByText('Batas model 4.500 token', { exact: true })).toBeVisible();
    expect(limits).toEqual([4096, 8192, 4500]);
    await outputLimit.selectOption('2048');
    await keepGoing.click();
    await expect(history.getByText('Aruna membuka peta. Raka membaca petunjuknya.', { exact: true })).toBeVisible();
    expect(limits).toEqual([4096, 8192, 4500, 2048]);

    await outputLimit.selectOption('custom');
    await page.getByRole('spinbutton', { name: 'Jumlah token khusus' }).fill('3300');
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    await history.getByRole('button', { name: 'Regenerasi', exact: true }).click();
    await expect(history.getByText('Jawaban baru untuk Raka.', { exact: true })).toBeVisible();
    expect(limits).toEqual([4096, 8192, 4500, 2048, 3300]);

    await page.reload();
    await openHome();
    if (mobile) {
      await page.getByRole('button', { name: 'Buka riwayat Raka', exact: true }).click();
      await page.getByRole('button', { name: question, exact: true }).click();
    } else {
      await page.getByRole('button', { name: `Buka draf ${question}`, exact: true }).click();
    }
    await outputSettings.click();
    await expect(page.getByRole('spinbutton', { name: 'Jumlah token khusus' })).toHaveValue('3300');
  });
}

test('shows the provider pause and allows a delayed retry of an unanswered workshop question', async ({ page }) => {
  await page.clock.install();
  let attempts = 0;
  await page.route('**/api/ai/proxy', route => {
    if (++attempts <= 3) return route.fulfill({ status: 503, json: { error: 'Penyedia sedang sibuk' } });
    const frame = { choices: [{ delta: { content: 'Aruna kembali mengajar.' }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Ruang Kerja' }).getByRole('button', { name: 'Lokakarya', exact: true }).click();
  await page.getByRole('button', { name: 'Buat entri baru', exact: true }).click();
  const question = 'Apa pekerjaan Aruna?';
  await page.getByPlaceholder('Diskusikan entitas ini dengan AI...').fill(question);
  await page.getByRole('button', { name: 'Kirim pesan', exact: true }).click();
  const notice = page.getByText(/Penyedia AI yang dipilih sedang dijeda\. Coba lagi dalam \d+ detik\./);
  await expect(notice).toBeVisible({ timeout: 15_000 });
  const retry = page.getByRole('button', { name: 'Coba Lagi', exact: true });
  await retry.click();
  await expect(page.getByRole('region', { name: 'Riwayat obrolan' }).getByText(/Permintaan ke penyedia AI dijeda/)).toBeVisible();
  expect(attempts).toBe(3);
  await page.clock.fastForward(31_000);
  await expect(notice).toHaveCount(0);
  await retry.click();
  const history = page.getByRole('region', { name: 'Riwayat obrolan' });
  await expect(history.getByText('Aruna kembali mengajar.', { exact: true })).toBeVisible();
  await expect(history.getByText(question, { exact: true })).toHaveCount(1);
  expect(attempts).toBe(4);
});

for (const width of [1280, 390]) {
  test(`attaches explicit references while developing a Codex entry at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.chapters.add({ id: 16, projectId: 1, title: 'Bab 16', content: '<p>Sang murid menyerahkan lentera.</p>', order: 3, lastModified: 1 });
    });
    const prompts: string[] = [];
    await page.route('**/api/ai/proxy', route => {
      prompts.push(JSON.stringify(route.request().postDataJSON().body.messages));
      const frame = { choices: [{ delta: { content: 'Kembangkan kepercayaan mereka.' }, finish_reason: 'stop' }] };
      return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
    });
    await page.goto('/');
    if (width < 768) await page.getByRole('complementary').getByRole('button', { name: 'Codex', exact: true }).click();
    await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Raka', exact: true }) }).click();
    await page.getByRole('button', { name: 'Kembangkan Raka di Lokakarya' }).click();
    const open = page.getByRole('button', { name: 'Lampirkan rujukan', exact: true });
    const picker = page.getByRole('dialog', { name: 'Lampirkan rujukan' });
    await open.click();
    await picker.getByRole('combobox', { name: 'Entri Codex' }).selectOption({ label: 'Mira' });
    await picker.getByRole('button', { name: 'Lampirkan Codex', exact: true }).click();
    await open.click();
    await picker.getByRole('combobox', { name: 'Bab rujukan' }).selectOption({ label: 'Bab 15' });
    await picker.getByRole('button', { name: 'Lampirkan bab', exact: true }).click();
    await open.click();
    await picker.getByRole('combobox', { name: 'Bab rujukan' }).selectOption({ label: 'Bab 16' });
    await picker.getByRole('searchbox', { name: 'Kata atau frasa dalam bab' }).fill('lentera');
    await picker.getByRole('button', { name: 'Cari kutipan', exact: true }).click();
    await picker.getByRole('button', { name: 'Lampirkan kutipan', exact: true }).click();
    await page.getByRole('textbox', { name: 'Pesan', exact: true }).fill('Bagaimana cara mengembangkan Raka?');
    await page.getByRole('button', { name: 'Kirim pesan', exact: true }).click();
    await expect(page.getByText('Kembangkan kepercayaan mereka.', { exact: true })).toBeVisible();
    expect(prompts[0]).toContain('[Profil tercatat di Codex]');
    expect(prompts[0]).toContain('[Profil Codex rujukan: Mira]');
    expect(prompts[0]).toContain('Raka kehilangan tangan kiri.');
    expect(prompts[0]).toContain('Ia kembali memegang busurnya.');
    expect(prompts[0]).toContain('Sang murid menyerahkan lentera.');
    expect(prompts[0]).not.toContain('Asal-usul tersembunyi.');
    await expect(page.getByRole('list', { name: 'Rujukan terlampir' })).toHaveCount(0);
    const context = page.getByText('Konteks permintaan', { exact: true });
    await context.click();
    await expect(context.locator('..').getByText(/ollama · /)).toBeVisible();
    const profileContext = context.locator('..').getByText('Profil dan konteks entitas', { exact: true });
    await profileContext.click();
    await expect(profileContext.locator('..').locator('pre')).toContainText('Raka menjaga gerbang.');
    const sent = page.locator('summary').filter({ hasText: 'Rujukan terlampir' });
    await sent.click();
    await expect(sent.locator('..').getByText('Codex · Mira', { exact: true })).toBeVisible();
    await expect(sent.locator('..').getByText('Bab 15', { exact: true })).toBeVisible();
    await expect(sent.locator('..').getByText('Bab 16', { exact: true })).toBeVisible();
    await expect(sent.locator('..').getByText('Bab 12', { exact: true })).toHaveCount(0);
    const cited = page.locator('summary').filter({ hasText: 'Bab yang dipakai' });
    await expect(cited).toContainText('Bab 12');
    await expect(cited).toContainText('Bab 15');
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.codex.update(2, { description: 'Mira meninggalkan kota.' });
      await db.chapters.update(15, { content: '<p>Busurnya sudah hancur.</p>', lastModified: 2 });
    });
    await page.getByRole('button', { name: 'Regenerasi', exact: true }).click();
    await expect.poll(() => prompts.length).toBe(2);
    expect(prompts[1]).toContain('Mira membantu Raka.');
    expect(prompts[1]).toContain('Ia kembali memegang busurnya.');
    expect(prompts[1]).not.toContain('Busurnya sudah hancur.');
    expect(prompts[1]).not.toContain('Mira meninggalkan kota.');
    await expect(page.getByRole('button', { name: 'Regenerasi', exact: true })).toBeEnabled();
    await page.reload();
    await page.getByRole('navigation', { name: 'Ruang Kerja' }).getByRole('button', { name: 'Lokakarya', exact: true }).click();
    await page.getByRole('button', { name: 'Buka riwayat Raka', exact: true }).click();
    await page.getByRole('button', { name: 'Bagaimana cara mengembangkan Raka?', exact: true }).click();
    await context.click();
    await expect(context.locator('..').getByText(/ollama · /)).toBeVisible();
    const attachedContext = context.locator('..').getByText('Pertanyaan dengan rujukan Codex', { exact: true });
    await attachedContext.click();
    await expect(attachedContext.locator('..').locator('pre')).toContainText('Mira membantu Raka.');
  });
}

test('keeps automatic form filling under writer control for each workshop draft', async ({ page }) => {
  const prompts: string[] = [];
  const delayedReply = Promise.withResolvers<void>();
  await page.route('**/api/ai/proxy', async route => {
    const prompt = JSON.stringify(route.request().postDataJSON().body.messages);
    if (prompt.includes('Penulis:')) {
      const content = JSON.stringify([{ name: 'Aruna', description: 'Rangkuman yang ditarik manual.', category: 'character' }]);
      return route.fulfill({ json: { choices: [{ message: { content } }] } });
    }
    const turn = prompts.push(prompt);
    if (turn === 2) await delayedReply.promise;
    const content = [
      `Saran untuk Aruna ${turn}.`,
      '```codex-draft',
      JSON.stringify({ description: `Draf otomatis ${turn}.` }),
      '```',
    ].join('\n');
    const frame = { choices: [{ delta: { content }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });

  await page.goto('/');
  await page.getByRole('navigation', { name: 'Ruang Kerja' }).getByRole('button', { name: 'Lokakarya', exact: true }).click();
  await page.getByRole('button', { name: 'Buat entri baru', exact: true }).click();
  const autoFill = page.getByRole('switch', { name: 'Isi draf otomatis' });
  const description = page.getByRole('textbox', { name: /Deskripsi/ });
  const composer = page.getByPlaceholder('Diskusikan entitas ini dengan AI...');
  const send = page.getByRole('button', { name: 'Kirim pesan', exact: true });
  await expect(autoFill).toBeChecked();
  await page.getByPlaceholder('misal: Aldric').fill('Aruna');
  await description.fill('Catatan penulis tentang Aruna.');
  await autoFill.click();
  await expect(autoFill).not.toBeChecked();
  await composer.fill('Mari bahas Aruna sebagai guru.');
  await send.click();
  await expect(page.getByText('Saran untuk Aruna 1.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Regenerasi', exact: true })).toBeEnabled();
  expect(prompts[0]).toContain('omit structured form updates');
  await expect(description).toHaveValue('Catatan penulis tentang Aruna.');

  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await page.getByRole('region', { name: 'Draf belum selesai' }).getByRole('button', { name: /^Buka draf Aruna/ }).click();
  await expect(autoFill).not.toBeChecked();
  await autoFill.click();
  await expect(description).toHaveValue('Catatan penulis tentang Aruna.');
  await composer.fill('Tambahkan satu ide lagi.');
  await send.click();
  await expect.poll(() => prompts.length).toBe(2);
  await autoFill.click();
  await autoFill.click();
  delayedReply.resolve();
  await expect(page.getByText('Saran untuk Aruna 2.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Regenerasi', exact: true })).toBeEnabled();
  await expect(description).toHaveValue('Catatan penulis tentang Aruna.');

  await composer.fill('Perjelas peran Aruna.');
  await send.click();
  await expect(description).toHaveValue('Draf otomatis 3.');
  await autoFill.click();
  await page.getByRole('button', { name: 'Tarik dari diskusi', exact: true }).click();
  await expect(description).toHaveValue('Rangkuman yang ditarik manual.');
  await expect(autoFill).not.toBeChecked();
  await page.getByRole('button', { name: 'Simpan ke Codex', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Profil entitas' })).toBeVisible();
  await expect(autoFill).not.toBeChecked();
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await page.getByRole('region', { name: 'Entitas dengan riwayat' }).getByRole('button', { name: 'Buka riwayat Aruna' }).click();
  await page.getByRole('button', { name: 'Mari bahas Aruna sebagai guru.', exact: true }).click();
  await expect(autoFill).not.toBeChecked();
  await composer.fill('Apa motivasi Aruna?');
  await send.click();
  await expect(page.getByText('Saran untuk Aruna 4.', { exact: true })).toBeVisible();
  await expect(description).toHaveValue('Rangkuman yang ditarik manual.');
  await autoFill.click();
  await composer.fill('Tambahkan motivasi itu ke draf.');
  await send.click();
  await expect(description).toHaveValue('Draf otomatis 5.');
  expect(prompts[4]).toContain('WORKSHOP OUTPUT PROTOCOL');
  expect(prompts[4]).toContain('Rangkuman yang ditarik manual.');
  const getSavedDescription = () => page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    return (await db.codex.filter(entry => entry.name === 'Aruna').first())?.description;
  });
  expect(await getSavedDescription()).toBe('Rangkuman yang ditarik manual.');
  const saveChanges = page.getByRole('button', { name: 'Simpan perubahan', exact: true });
  await saveChanges.click();
  await page.getByRole('dialog', { name: 'Konfirmasi perubahan' }).getByRole('button', { name: 'Terapkan & Simpan' }).click();
  await expect(saveChanges).toBeDisabled();
  await expect.poll(getSavedDescription).toBe('Draf otomatis 5.');
  await expect(page.getByText('Saran untuk Aruna 5.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Kembali', exact: true }).click();
  await page.getByRole('button', { name: 'Mari bahas Aruna sebagai guru.', exact: true }).click();
  await expect(autoFill).toBeChecked();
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
    await expect(page.getByRole('switch', { name: 'Isi draf otomatis' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Simpan perubahan' })).toBeDisabled();
    await page.getByRole('button', { name: 'Kembali', exact: true }).click();
    expect(await readEntry()).toEqual(original);

    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.chapters.update(12, { content: '<p>Raka menyerahkan lentera.</p>', lastModified: 2 });
    });
    await openDiscussion();
    await page.getByRole('button', { name: 'Bagaimana cara mengembangkan Raka?', exact: true }).click();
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
    const saveChanges = page.getByRole('button', { name: 'Simpan perubahan', exact: true });
    await expect(page.getByText('1 kolom diubah', { exact: true })).toBeVisible();
    await saveChanges.click();
    const changes = page.getByRole('dialog', { name: 'Konfirmasi perubahan' });
    await expect(changes.getByText('Sebelumnya', { exact: true })).toBeVisible();
    await expect(changes.getByText(original!.description, { exact: true })).toBeVisible();
    await expect(changes.getByText('Sesudah', { exact: true })).toBeVisible();
    await expect(changes.getByText(manual, { exact: true })).toBeVisible();
    await expect(changes.getByRole('button', { name: 'Batal', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(changes).toBeHidden();
    await expect(saveChanges).toBeFocused();
    await expect(description).toHaveValue(manual);
    expect(await readEntry()).toEqual(original);
    await saveChanges.click();
    await changes.getByRole('button', { name: 'Terapkan & Simpan' }).click();
    await expect.poll(async () => (await readEntry())?.description).toBe(manual);
    expect(await readEntry()).toMatchObject({ name: 'Raka', secret: original!.secret, aliases: original!.aliases, tags: original!.tags });
    await expect(saveChanges).toBeDisabled();
    await page.getByRole('button', { name: 'Kembali', exact: true }).click();
    await page.getByRole('button', { name: 'Bagaimana cara mengembangkan Raka?', exact: true }).click();
    await expect(page.getByText('Bagaimana dengan motifnya?', { exact: true })).toBeVisible();
  });
}

for (const width of [1280, 390]) {
  test(`opens grouped audit actions from the workshop form at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    const prompts: string[] = [];
    await page.route('**/api/ai/proxy', route => {
      const index = prompts.push(JSON.stringify(route.request().postDataJSON().body.messages));
      const content = JSON.stringify([{ severity: 'medium', type: 'Konsistensi', issue: `Temuan audit ${index}.` }]);
      return route.fulfill({ json: { choices: [{ message: { content } }] } });
    });
    await page.goto('/');
    if (width < 768) await page.getByRole('complementary').getByRole('button', { name: 'Codex', exact: true }).click();
    await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Raka', exact: true }) }).click();
    await page.getByRole('button', { name: 'Kembangkan Raka di Lokakarya' }).click();
    const openAudit = async () => {
      if (width < 768) await page.getByRole('button', { name: 'Draf Entitas', exact: true }).click();
      await page.getByRole('button', { name: 'Audit', exact: true }).click();
    };
    const menu = page.getByRole('dialog', { name: 'Audit konsistensi' });
    const history = page.getByRole('region', { name: 'Riwayat obrolan' });
    await openAudit();
    await menu.getByRole('button', { name: /^Audit lore/ }).click();
    await expect(menu).toBeHidden();
    await expect(history.getByText(/Temuan audit 1\./)).toBeVisible();
    await openAudit();
    await menu.getByRole('button', { name: /^Audit naskah/ }).click();
    await expect(history.getByText(/Temuan audit 2\./)).toBeVisible();
    expect(prompts).toHaveLength(2);
    expect(prompts[0]).not.toContain('Raka kehilangan tangan kiri.');
    expect(prompts[1]).toContain('Raka kehilangan tangan kiri.');
    const entry = await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      return db.codex.get(1);
    });
    expect(entry?.description).toBe('Raka menjaga gerbang.');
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
  await page.getByText('Konteks permintaan', { exact: true }).click();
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
  await page.getByText('Konteks permintaan', { exact: true }).last().click();
  await expect(page.getByText('Tanpa cuplikan bab dalam cakupan saat dikirim.')).toBeVisible();
});

for (const width of [1280, 390]) {
  test(`keeps reading position and resumes following a workshop reply at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.chatSessions.add({ projectId: 1, kind: 'workshop', title: 'Draf uji', lastMessageAt: 2, messages: [
        { id: 'opening', role: 'user', content: 'Bahas Aruna', timestamp: 1 },
        { id: 'long-reply', role: 'model', content: 'Catatan awal tentang Aruna.\n\n'.repeat(55), timestamp: 2 },
      ] });
    });
    await page.addInitScript(() => {
      const fetch = window.fetch.bind(window);
      window.fetch = (input, init) => {
        if (input !== '/api/ai/proxy') return fetch(input, init);
        return Promise.resolve(new Response(new ReadableStream({
          start(controller) {
            window.replyChunk = (content, reason) => {
              const frame = { choices: [{ delta: { content }, finish_reason: reason }] };
              controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(frame)}\n\n`));
              if (reason) controller.close();
            };
          },
        })));
      };
    });
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Ruang Kerja' }).getByRole('button', { name: 'Lokakarya', exact: true }).click();
    await page.getByRole('button', { name: 'Buka draf Bahas Aruna', exact: true }).click();
    const history = page.getByRole('region', { name: 'Riwayat obrolan' });
    const distanceToBottom = () => history.evaluate(box => box.scrollHeight - box.clientHeight - box.scrollTop);
    const scrollTo = (position: 'earlier' | 'bottom') => history.evaluate(async (box, to) => {
      box.scrollTop = to === 'earlier' ? 120 : box.scrollHeight;
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      return box.scrollTop;
    }, position);
    await expect(history.getByText('Catatan awal tentang Aruna.', { exact: true }).last()).toBeInViewport();
    await expect.poll(distanceToBottom).toBeLessThan(3);
    await page.getByRole('textbox', { name: 'Pesan', exact: true }).fill('Lanjutkan ide tentang Aruna.');
    await page.getByRole('button', { name: 'Kirim pesan' }).click();
    await page.waitForFunction(() => typeof window.replyChunk === 'function');
    await page.evaluate(() => window.replyChunk('Saran pertama.'));
    await expect(history.getByText('Saran pertama.', { exact: true })).toBeInViewport();
    const earlier = await scrollTo('earlier');
    expect(earlier).toBe(120);
    await page.evaluate(() => window.replyChunk('\n\nSaran kedua.'));
    await expect(history.getByText('Saran kedua.', { exact: true })).toBeAttached();
    expect(await history.evaluate(box => box.scrollTop)).toBe(earlier);
    await scrollTo('bottom');
    await page.evaluate(() => window.replyChunk('\n\nSaran terakhir.', 'stop'));
    await expect(history.getByText('Saran terakhir.', { exact: true })).toBeInViewport();
    await expect.poll(distanceToBottom).toBeLessThan(3);
  });

  test(`browses sources locally and sends selected chapters at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.chapters.update(14, {
        content: '<p>Setelah dirawat, <em>Sang Penjaga</em> pulih.</p><p>Raka menutup gudang.</p>',
        lastModified: 2,
      });
      await db.chatSessions.add({
        projectId: 1, kind: 'workshop', workshopKey: 'entry:1', title: 'Diskusi Raka', lastMessageAt: 2,
        messages: [
          { id: 'first-question', role: 'user', content: 'Bagaimana perkembangan Raka?', timestamp: 1 },
          { id: 'first-answer', role: 'model', content: 'Raka mulai belajar mempercayai rekannya.\n\n'.repeat(36), timestamp: 2 },
        ],
      });
    });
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
    await page.getByRole('button', { name: 'Bagaimana perkembangan Raka?', exact: true }).click();
    const composer = page.getByPlaceholder('Diskusikan entitas ini dengan AI...');
    const question = 'Apa hubungan gudang dengan pemulihan Raka?';
    await composer.fill(question);
    const desktop = width >= 768;
    const mobileToggle = page.getByRole('button', { name: 'Lihat kemunculan' });
    const manuscript = page.getByRole('tab', { name: 'Naskah' });
    const profile = page.getByRole('tab', { name: 'Profil' });
    const evidence = desktop ? page.getByRole('tabpanel', { name: 'Naskah' }) : page.getByRole('dialog', { name: 'Kemunculan di naskah' });
    const openEvidence = () => desktop ? manuscript.click() : mobileToggle.click();
    await expect(desktop ? mobileToggle : manuscript).toHaveCount(0);
    const history = page.getByRole('region', { name: 'Riwayat obrolan' });
    await expect(history.getByText('Bagaimana perkembangan Raka?', { exact: true })).toBeVisible();
    await expect.poll(() => history.evaluate(element => element.scrollHeight - element.clientHeight - element.scrollTop))
      .toBeLessThan(3);
    const scrollTop = await history.evaluate(element => {
      element.scrollTo({ top: 120, behavior: 'instant' });
      return element.scrollTop;
    });
    expect(scrollTop).toBeGreaterThan(0);
    if (desktop) {
      await profile.press('ArrowRight');
      await expect(manuscript).toBeFocused();
    } else await openEvidence();
    await expect(evidence.getByText(/2 bab memuat nama atau alias/)).toBeVisible();
    expect(await history.evaluate(element => element.scrollTop)).toBe(scrollTop);
    const occurrence = evidence.getByText('Bab 12 · 1 kemunculan', { exact: true });
    await occurrence.click();
    await expect(occurrence.locator('..').locator('blockquote')).toHaveText('Raka kehilangan tangan kiri.');
    if (desktop) await profile.click();
    else await page.keyboard.press('Escape');
    await expect(evidence).toBeHidden();
    await expect(composer).toHaveValue(question);
    expect(await history.evaluate(element => element.scrollTop)).toBe(scrollTop);
    await expect(desktop ? profile : mobileToggle).toBeFocused();
    await openEvidence();
    if (desktop) await expect(occurrence.locator('..')).toHaveAttribute('open', '');
    await evidence.getByText('Batasi bab sumber', { exact: true }).click();
    await evidence.getByLabel('Batasi pada bab pilihan').check();
    await evidence.getByRole('checkbox', { name: /Bab 12/ }).uncheck();
    await evidence.getByText('Tambahkan bab rujukan', { exact: true }).click();
    await evidence.getByRole('combobox', { name: 'Bab rujukan', exact: true }).selectOption('15');
    await evidence.getByLabel('Cari dalam bab').fill('busurnya');
    await evidence.getByRole('button', { name: 'Pakai kutipan' }).click();
    const pickAliasQuote = async () => {
      const chapter = evidence.locator('summary').filter({ hasText: 'Bab 14 · 2 kemunculan' });
      if (await chapter.locator('..').getAttribute('open') === null) await chapter.click();
      const alias = chapter.locator('..').locator('blockquote').filter({ hasText: 'Setelah dirawat, Sang Penjaga pulih.' });
      await expect(chapter.locator('..').getByText('Ringkasan dari kutipan')).toBeVisible();
      await alias.locator('..').getByRole('button', { name: 'Gunakan sebagai rujukan' }).click();
      if (desktop) {
        await expect(evidence).toBeVisible();
        await expect(alias).toBeVisible();
      } else await expect(evidence).toBeHidden();
    };
    await pickAliasQuote();
    const removeAliasQuote = page.getByRole('button', { name: 'Lepas rujukan Bab 14', exact: true });
    await removeAliasQuote.click();
    await expect(removeAliasQuote).toHaveCount(0);
    if (!desktop) await openEvidence();
    await pickAliasQuote();
    expect(prompts).toHaveLength(0);
    await expect(composer).toHaveValue(question);
    await page.getByRole('button', { name: 'Kirim pesan' }).click();
    await expect(page.getByText('Periksa tindakan Raka setelah pulih.')).toBeVisible();
    if (desktop) await expect(evidence).toBeVisible();
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('Sang Penjaga pulih.');
    expect(prompts[0]).toContain('Ia kembali memegang busurnya.');
    expect(prompts[0]).not.toContain('Raka kehilangan tangan kiri.');
    expect(prompts[0]).not.toContain('Raka menutup gudang.');
    await page.getByText('Konteks permintaan', { exact: true }).click();
    const citation = page.locator('summary').filter({ hasText: 'Bab yang dipakai' });
    await expect(citation).toContainText('Bab 14');
    await expect(citation).toContainText('Bab 15');
    await citation.click();
    await expect(page.locator('details[open] blockquote').filter({ hasText: 'Ia kembali memegang busurnya.' }).last()).toBeVisible();
  });
}
