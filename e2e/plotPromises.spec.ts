import { expect, test } from '@playwright/test';

for (const width of [1280, 390]) {
  test(`mencatat janji pertama dan membuka kembali pada lebar ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.route('**/__seed_empty_promises', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_empty_promises');
    await page.evaluate(async () => {
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('aether_view_mode', 'promises');
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.add({ id: 1, name: 'Janji Raka', description: '', createdAt: 1, lastOpened: 1 });
      await db.chapters.add({ id: 1, projectId: 1, order: 0, title: 'Kepulangan', content: '', lastModified: 1 });
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Contoh janji plot' })).toBeVisible();
    if (width < 768) {
      await page.locator('div.fixed.inset-0.z-40.backdrop-blur-sm').click({ position: { x: 370, y: 400 } });
    }
    await page.getByRole('button', { name: 'Catat janji plot' }).click();
    await expect(page.getByLabel('Kepentingan')).toBeHidden();
    await page.getByLabel('Apa yang ingin kamu ingat untuk nanti?').fill('Raka berjanji pulang');
    const help = page.getByText('Cara menggunakan', { exact: true });
    await help.click();
    await expect(page.getByText('Kapan dipakai?', { exact: true })).toBeVisible();
    await help.click();
    await expect(page.getByLabel('Apa yang ingin kamu ingat untuk nanti?')).toHaveValue('Raka berjanji pulang');
    await help.click();
    await page.getByRole('button', { name: 'Baca panduan lengkap Janji Plot' }).click();
    const topic = page.getByRole('button', { name: /^Janji Plot/, expanded: true });
    await expect(topic).toBeInViewport();
    await page.getByText('Mengapa hasilnya nol, padahal surat itu ada?', { exact: true }).click();
    await expect(page.getByText(/Jika kamu melacak “amplop biru”/)).toBeVisible();
    await topic.locator('..').getByRole('button', { name: 'Buka', exact: true }).click();
    await expect(page.getByLabel('Apa yang ingin kamu ingat untuk nanti?')).toHaveValue('Raka berjanji pulang');
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    const note = page.getByRole('heading', { name: 'Raka berjanji pulang' });
    const list = page.getByLabel('Tampilkan catatan');
    await expect(note).toBeVisible();
    await list.selectOption('quiet');
    await expect(note).toBeHidden();
    await list.selectOption('open');
    await page.getByRole('button', { name: 'Tandai selesai' }).click();
    await expect(note).toBeHidden();
    await list.selectOption('closed');
    await expect(note).toBeVisible();
    await page.getByRole('button', { name: 'Buka kembali' }).click();
    await list.selectOption('open');
    await expect(note).toBeVisible();
    await page.reload();
    await expect(note).toBeVisible();
    if (width < 768) {
      const backdrop = page.locator('div.fixed.inset-0.z-40.backdrop-blur-sm');
      if (await backdrop.isVisible()) await backdrop.click({ position: { x: 370, y: 400 } });
    }
    await page.getByRole('button', { name: 'Ubah', exact: true }).click();
    await page.getByText('Atur pelacakan dan detail', { exact: true }).click();
    await page.getByLabel('Kata kunci yang dilacak').fill('rumah kosong');
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(page.getByText('Kata kunci: rumah kosong')).toBeVisible();
    await page.getByRole('button', { name: 'Ubah', exact: true }).click();
    await page.getByLabel('Apa yang ingin kamu ingat untuk nanti?').fill('Raka kembali ke rumah');
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    await list.selectOption('quiet');
    await expect(page.getByRole('heading', { name: 'Raka kembali ke rumah' })).toBeVisible();
    await expect(page.getByText('Kata kunci: rumah kosong')).toBeVisible();
    const remove = page.getByRole('button', { name: 'Hapus', exact: true });
    const dialog = page.getByRole('alertdialog', { name: 'Hapus janji plot?' });
    await remove.click();
    await expect(dialog).toContainText('Raka kembali ke rumah');
    await expect(dialog.getByRole('button', { name: 'Batal' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Batal' }).click();
    await expect(page.getByRole('heading', { name: 'Raka kembali ke rumah' })).toBeVisible();
    await remove.click();
    await dialog.getByRole('button', { name: 'Hapus', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(remove).toBeHidden();
  });

  test(`meninjau urutan petunjuk Janji Plot pada lebar ${width}px`, async ({ context, page, baseURL }) => {
    await page.setViewportSize({ width, height: 850 });
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    await page.route('**/__seed_plot_promises', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_plot_promises');
    await page.evaluate(async () => {
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('aether_view_mode', 'promises');
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.add({ id: 1, name: 'Misteri Mercusuar', description: '', createdAt: 1, lastOpened: 1 });
      const chapter = { projectId: 1, lastModified: 1 };
      await db.chapters.bulkAdd([
        { ...chapter, id: 20, order: 0, title: 'Dermaga', content: '<p>Cincin tembaga itu tertinggal di dermaga.</p>' },
        { ...chapter, id: 10, order: 1, title: 'Pengakuan', content: '<p>Surat tersobek ditemukan di balik pintu.</p>' },
        { ...chapter, id: 30, order: 2, title: 'Kilas Balik', content: '<p>Sepuluh tahun silam, sebuah lonceng retak dijual bersama cincin tembaga.</p>' },
      ]);
      const entry = { projectId: 1, category: 'item', description: '', tags: [] };
      await db.codex.bulkAdd([
        { ...entry, id: 1, name: 'Siapa penjaga mercusuar?', aliases: [], hidden: true },
        { ...entry, id: 2, name: 'Cincin Sang Penjaga', aliases: ['cincin tembaga'] },
      ]);
      const promise = { projectId: 1, payoffCodexId: 1, status: 'open' as const, createdAt: 1, updatedAt: 1 };
      await db.plotPromises.bulkAdd([
        { ...promise, title: 'Cincin', codexId: 2 },
        { ...promise, title: 'Surat', keywords: ['surat tersobek'] },
        { ...promise, title: 'Lonceng', keywords: ['lonceng retak'] },
        { ...promise, title: 'Jejak', keywords: ['jejak berlumpur'], plantedChapterId: 20 },
      ]);
    });
    await page.goto('/');

    const card = page.getByRole('article', { name: 'Siapa penjaga mercusuar?' });
    await expect(card.getByText('3/4 petunjuk terdeteksi di prosa')).toBeVisible();
    if (width < 768) {
      const backdrop = page.locator('div.fixed.inset-0.z-40.backdrop-blur-sm');
      await backdrop.click({ position: { x: 370, y: 400 } });
      await expect(backdrop).toBeHidden();
    }
    await card.getByRole('button', { name: 'Tinjau urutan petunjuk' }).click();
    const select = card.getByRole('combobox', { name: 'Bab pengungkapan' });
    await select.selectOption({ label: '2. Pengakuan' });
    const clues = card.getByRole('listitem');
    await expect(card.getByRole('status')).toHaveText('1/4 petunjuk terdeteksi sebelum bab pengungkapan');
    await expect(clues.filter({ hasText: 'Cincin' })).toContainText('Sebelum pengungkapan');
    await expect(clues.filter({ hasText: 'Surat' })).toContainText('Di bab pengungkapan');
    await expect(clues.filter({ hasText: 'Lonceng' })).toContainText('Sesudah pengungkapan');
    await expect(clues.filter({ hasText: 'Jejak' })).toContainText('Belum terdeteksi');
    await expect(card.getByRole('button', { name: 'Pertama di bab 1 · Dermaga' })).toBeVisible();

    // Memindahkan petunjuk Codex melintasi pengungkapan juga menguji indeks worker.
    await page.evaluate(async () => {
      const path = '/src/services/chapterOperations.ts';
      const { moveChapter }: typeof import('../src/services/chapterOperations') = await import(path);
      await moveChapter(1, 20, 10, false);
    });
    await expect(card.getByRole('status')).toHaveText('0/4 petunjuk terdeteksi sebelum bab pengungkapan');
    await expect(select).toHaveValue('10');
    await expect(clues.filter({ hasText: 'Cincin' })).toContainText('Sesudah pengungkapan');
    await card.getByRole('button', { name: 'Akhiri peninjauan' }).click();
    await card.getByRole('button', { name: 'Tinjau urutan petunjuk' }).click();
    await expect(select).toHaveValue('');

    await select.selectOption('10');
    await card.getByRole('button', { name: 'Pertama di bab 2 · Dermaga' }).click();
    await expect(page.locator('.tiptap[contenteditable="true"]')).toContainText('Cincin tembaga itu tertinggal di dermaga.');
  });
}
