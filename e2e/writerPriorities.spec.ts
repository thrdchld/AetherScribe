import { expect, test, type Page } from '@playwright/test';

type DbModule = typeof import('../src/db');

const editor = (page: Page) => page.locator('.tiptap[contenteditable="true"]');
const search = (page: Page) => page.getByRole('dialog', { name: 'Pencarian global' });

function editorSelection(page: Page) {
  return editor(page).evaluate(element => {
    const { editor } = element as HTMLElement & { editor: import('@tiptap/core').Editor };
    const { doc, selection } = editor.state;
    return { head: selection.head, text: doc.textBetween(selection.from, selection.to) };
  });
}

function setEditorCaret(page: Page, position: number) {
  return editor(page).evaluate((element, head) => {
    const { editor } = element as HTMLElement & { editor: import('@tiptap/core').Editor };
    editor.commands.setTextSelection(head);
  }, position);
}

async function dismissMobileSidebar(page: Page, touch = false) {
  const backdrop = page.locator('div.fixed.inset-0.z-40.backdrop-blur-sm');
  const position = { x: 370, y: 400 };
  if (touch) await backdrop.tap({ position });
  else await backdrop.click({ position });
  await expect(backdrop).toBeHidden();
}

async function openSearch(page: Page, term: string) {
  await page.keyboard.press('Control+k');
  await search(page).getByRole('searchbox').fill(term);
}

test.beforeEach(async ({ context, page, baseURL }) => {
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => localStorage.setItem('ai_local_only', 'true'));
  await page.route('**/__seed_priorities', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_priorities');
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    const calendarPath = '/src/lib/worldCalendar.ts';
    const { calendarPreset }: typeof import('../src/lib/worldCalendar') = await import(calendarPath);
    await db.projects.add({ id: 1, name: 'Novel uji', description: '', createdAt: 1, lastOpened: 1, calendar: calendarPreset('fantasy') });
    await db.chapters.bulkAdd([
      { id: 1, projectId: 1, title: 'Pembukaan', content: '<p>Awal cerita.</p><p>Kutipan asli.</p>', order: 0, lastModified: 1 },
      { id: 2, projectId: 1, title: 'Bab Dermaga', content: '<p>Gelombang reda.</p>'.repeat(35)
        + '<p>Kapal pertama: peti <strong>emas</strong> &amp; perak.</p><p>Kapal kedua: peti emas &amp; perak.</p>'
        + '<p>Laut tenang.</p>'.repeat(15), order: 1, lastModified: 1 },
    ]);
    const template = { projectId: 1, icon: 'users', color: 'indigo' };
    await db.codexCategories.bulkAdd([
      { ...template, id: 1, slug: 'pusaka', label: 'Pusaka', order: 0, fields: [{ key: 'asal', label: 'Asal', type: 'text' }] },
      { ...template, id: 2, slug: 'barang', label: 'Barang', order: 1, fields: [{ key: 'asal', label: 'Asal', type: 'text' }] },
    ]);
    const entry = { projectId: 1, aliases: [], tags: [] };
    await db.codex.bulkAdd([
      { ...entry, id: 1, name: 'Tombak', category: 'pusaka', description: 'Pusaka penjaga.', customFields: [{ key: 'asal', label: 'Asal', value: 'Desa Awan' }] },
      { ...entry, id: 2, name: 'Raka', category: 'character', description: 'Kapten kapal.' },
      { ...entry, id: 3, name: 'Raka', category: 'character', description: 'Pembuat peta.' },
    ]);
  });
});

async function openOutline(page: Page) {
  await page.evaluate(() => localStorage.setItem('aether_view_mode', 'outline'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Papan Rencana' })).toBeVisible();
}

const readOutlineChapter = (page: Page) => page.evaluate(async () => {
  const path = '/src/db.ts';
  const { db }: DbModule = await import(path);
  return db.chapters.get(1);
});

test('A01 saves title, POV, word goal and manual summary from the board across reloads', async ({ page }) => {
  await openOutline(page);
  const title = page.getByRole('textbox', { name: 'Judul bab', exact: true }).first();
  const pov = page.getByRole('textbox', { name: 'POV', exact: true }).first();
  const goal = page.getByRole('textbox', { name: 'Target kata', exact: true }).first();
  const summary = page.getByRole('textbox', { name: 'Rangkuman bab', exact: true }).first();
  await title.fill('Pembukaan baru');
  await pov.fill('Nara');
  await goal.fill('1200');
  await summary.fill('Nara membawa surat ke dermaga.');
  await expect.poll(() => readOutlineChapter(page)).toMatchObject({
    title: 'Pembukaan baru', pov: 'Nara', wordGoal: 1200, summary: 'Nara membawa surat ke dermaga.',
    content: '<p>Awal cerita.</p><p>Kutipan asli.</p>', lastModified: 1,
  });
  await page.reload();
  await expect(title).toHaveValue('Pembukaan baru');
  await expect(pov).toHaveValue('Nara');
  await expect(goal).toHaveValue('1200');
  await expect(summary).toHaveValue('Nara membawa surat ke dermaga.');

  for (const invalid of ['-1', '1.5', '9007199254740992']) {
    await goal.fill(invalid);
    await expect(goal).toHaveAttribute('aria-invalid', 'true');
    await expect(goal).toHaveValue(invalid);
    expect((await readOutlineChapter(page))?.wordGoal).toBe(1200);
  }
  await goal.fill('9007199254740991');
  await expect.poll(async () => (await readOutlineChapter(page))?.wordGoal).toBe(Number.MAX_SAFE_INTEGER);
  await goal.fill('');
  await pov.fill('');
  await summary.fill('');
  await expect.poll(() => readOutlineChapter(page)).toMatchObject({ wordGoal: 0, pov: '', summary: '' });
  await page.reload();
  await expect(pov).toHaveValue('');
  await expect(goal).toHaveValue('');
  await expect(summary).toHaveValue('');
});

test('A01 keeps a failed summary draft editable across board layouts and retries the same draft', async ({ page }) => {
  await openOutline(page);
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    const fail = (changes: object) => {
      if (Object.hasOwn(changes, 'summary')) throw new DOMException('Injected quota failure', 'QuotaExceededError');
    };
    db.chapters.hook('updating', fail);
    Reflect.set(window, 'allowOutlineUpdate', () => db.chapters.hook('updating').unsubscribe(fail));
  });
  const summary = page.getByRole('textbox', { name: 'Rangkuman bab', exact: true }).first();
  const note = 'Draf ini masih bisa disalin.';
  await summary.fill(note);
  await expect(page.getByRole('alert').filter({ hasText: 'Draf belum tersimpan' })).toBeVisible();
  await expect(summary).toHaveValue(note);
  expect((await readOutlineChapter(page))?.summary).toBeUndefined();
  await page.getByRole('button', { name: 'Papan', exact: true }).click();
  await page.getByText(note, { exact: true }).click();
  await expect(summary).toHaveValue(note);

  await page.evaluate(() => Reflect.get(window, 'allowOutlineUpdate')());
  await page.getByRole('button', { name: 'Coba simpan lagi' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Draf belum tersimpan' })).toHaveCount(0);
  await expect.poll(async () => (await readOutlineChapter(page))?.summary).toBe(note);
  await page.reload();
  await expect(summary).toHaveValue(note);
});

test('A01 preserves native drag and drop for outline cards', async ({ page }) => {
  await openOutline(page);
  const cards = page.locator('main [draggable="true"]').filter({ has: page.getByRole('textbox', { name: 'Judul bab', exact: true }) });
  await expect(cards).toHaveCount(2);
  await cards.first().dragTo(cards.last());
  await expect.poll(async () => (await readOutlineChapter(page))?.order).toBe(1);
  await expect(cards.last().getByRole('textbox', { name: 'Judul bab', exact: true })).toHaveValue('Pembukaan');
});

async function seedCodexFacts(page: Page, mode: 'codex' | 'write') {
  await page.evaluate(async mode => {
    localStorage.setItem('aether_view_mode', mode);
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    await db.chapters.update(1, { content: '<p>Sagara baru tiba di pelabuhan.</p>' });
    await db.chapters.update(2, { order: 2 });
    await db.chapters.add({ id: 3, projectId: 1, order: 1, title: 'Gerbang Utara', content: '<p>Sagara menjaga gerbang.</p>', lastModified: 1 });
    const fields = [{ key: 'keahlian', label: 'Keahlian', type: 'text' as const }];
    await db.codexCategories.add({ projectId: 1, slug: 'prajurit', label: 'Prajurit', order: 2, icon: 'users', color: 'indigo', fields });
    await db.codex.add({
      projectId: 1, name: 'Sagara', category: 'prajurit', description: 'Datang dari pesisir.', aliases: ['Anak Ombak'], tags: ['utama'],
      customFields: [{ key: 'keahlian', label: 'Keahlian', value: 'Navigasi bintang' }],
      details: [
        { id: 'pangkat', label: 'Pangkat', value: 'Kurir', includeInAI: false, revisions: [
          { id: 'pangkat-2', chapterId: 2, value: 'Panglima' },
          { id: 'pangkat-detached', detachedChapterTitle: 'Bab lama', value: 'Laksamana' },
          { id: 'pangkat-3', chapterId: 3, value: 'Penjaga' },
        ] },
        { id: 'afiliasi', label: 'Afiliasi', value: '', includeInAI: false, revisions: [
          { id: 'afiliasi-2', chapterId: 2, value: 'Armada Timur' },
        ] },
      ],
    });
  }, mode);
}

for (const width of [1280, 390]) {
  test(`Membaca Codex, catatan, dan bab lain sambil menulis pada ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(async () => {
      localStorage.setItem('aether_view_mode', 'write');
      const path = '/src/db.ts';
      const { db }: DbModule = await import(path);
      await db.chapters.update(1, { content: '<h2>Awal cerita</h2><p>“Aku <em>ingat</em> janjimu,” katanya.<br>Ia menutup pintu.</p>' });
      await db.chapters.add({ projectId: 1, title: 'Bab Menara', order: 2, content: '<p>Pintu menara terbuka.</p>', lastModified: 1 });
      await db.codex.update(1, { aliases: ['Pusaka Langit'] });
      await db.codex.add({ projectId: 1, name: 'Tombak rahasia', aliases: ['Pusaka Langit'], description: '', category: 'pusaka', tags: [], hidden: true });
      const note = { projectId: 1, body: 'Penjaga selalu menyebut sandi waktu fajar.', tags: [], chapterIds: [1], color: '', updatedAt: 1 };
      await db.novelNotes.bulkAdd([
        { ...note, id: 1, title: 'Aturan penjaga', archived: false },
        { ...note, id: 2, title: 'Aturan lama', archived: true },
      ]);
    });
    await page.goto('/');
    await page.getByRole('complementary').getByText('Bab Dermaga', { exact: true }).click();
    const line = editor(page).getByText('Kapal kedua: peti emas & perak.', { exact: true });
    await line.click();
    await page.keyboard.press('End');
    const before = await editorSelection(page);
    const resume = async () => {
      await page.getByRole('button', { name: 'Kembali menulis' }).click();
      await expect(editor(page)).toBeFocused();
      expect(await editorSelection(page)).toEqual(before);
      await expect(line).toBeInViewport();
    };

    await page.getByRole('button', { name: 'Codex di Bab Ini', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Raka', exact: true })).toHaveCount(0);
    const codexQuery = page.getByRole('searchbox', { name: 'Cari di Codex novel' });
    await codexQuery.fill('pusaka langit');
    await expect(page.getByRole('button', { name: /Tombak rahasia/ })).toHaveCount(0);
    await page.getByRole('button', { name: /Tombak.*Pusaka penjaga/ }).click();
    await expect(page.getByText('Desa Awan', { exact: true })).toBeVisible();
    await expect(page.getByText('Tidak ada penyebutan yang pasti.')).toBeVisible();
    await page.getByRole('button', { name: 'Kembali ke daftar' }).click();
    await expect(codexQuery).toHaveValue('pusaka langit');
    await resume();

    await page.getByRole('button', { name: 'Catatan Revisi', exact: true }).click();
    await expect(page.getByText('Belum ada catatan di daftar ini.')).toBeVisible();
    await page.getByRole('button', { name: 'Cari catatan novel' }).click();
    const notes = page.getByRole('region', { name: 'Referensi catatan novel' });
    await notes.getByRole('searchbox').fill('sandi waktu fajar');
    await expect(notes.getByRole('button', { name: /Aturan lama/ })).toHaveCount(0);
    await notes.getByRole('button', { name: /Aturan penjaga/ }).click();
    await expect(notes.getByText('Penjaga selalu menyebut sandi waktu fajar.')).toBeVisible();
    await notes.getByRole('button', { name: 'Tautkan ke bab ini' }).click();
    await expect(notes.getByText('Tertaut ke bab ini.')).toBeVisible();
    await notes.getByRole('button', { name: 'Kembali ke Catatan Bab' }).click();
    await expect(page.getByRole('heading', { name: 'Aturan penjaga' })).toBeVisible();
    await page.getByRole('button', { name: 'Cari catatan novel' }).click();
    await resume();

    await page.getByRole('button', { name: width === 390 ? 'Kerangka Bab' : 'Rencana dan Judul Bagian', exact: true }).click();
    if (width !== 390) await page.getByRole('button', { name: 'Judul Bagian', exact: true }).click();
    await page.getByRole('button', { name: 'Intip bab lain' }).click();
    const chapter = page.getByRole('region', { name: 'Intip bab lain' });
    await chapter.getByRole('button', { name: 'Bab sebelumnya · Pembukaan' }).click();
    await expect(chapter.getByText('“Aku ingat janjimu,” katanya. Ia menutup pintu.')).toBeVisible();
    await expect(chapter.locator('[contenteditable]')).toHaveCount(0);
    await chapter.getByRole('button', { name: 'Kembali ke daftar bab' }).click();
    await chapter.getByRole('searchbox').fill('menara');
    await chapter.getByRole('button', { name: 'Bab Menara' }).click();
    await expect(chapter.getByText('Pintu menara terbuka.')).toBeVisible();
    await resume();
    await page.keyboard.insertText('X');
    await expect(editor(page)).toContainText('Kapal kedua: peti emas & perak.X');

    expect(await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: DbModule = await import(path);
      return (await db.novelNotes.get(1))?.chapterIds;
    })).toEqual([1, 2]);
  });

  test(`Referensi novel lain menjaga sumber dan posisi menulis pada ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(async () => {
      localStorage.setItem('aether_view_mode', 'write');
      const path = '/src/db.ts';
      const { db }: DbModule = await import(path);
      for (const [id, name] of [[2, 'Novel pertama'], [3, 'Cerita lain']] as const) {
        await db.projects.add({ id, name, description: '', createdAt: 0, lastOpened: 0 });
      }
      const entry = { projectId: 2, category: 'location', aliases: ['Kota Lama'], tags: [] };
      await db.chapters.add({ id: 7, projectId: 2, title: 'Pengepungan', order: 0, content: '', lastModified: 1 });
      await db.codex.bulkAdd([
        { ...entry, name: 'Aruna', description: 'Benteng di tepi Luma.', details: [
          { id: 'keadaan', label: 'Keadaan', value: 'Utuh', includeInAI: false, revisions: [
            { id: 'runtuh', chapterId: 7, value: 'Reruntuhan' },
          ] },
        ] },
        { ...entry, name: 'Aruna tersembunyi', description: '', hidden: true },
        { ...entry, projectId: 3, name: 'Sagara', description: 'Kota di bukit.' },
      ]);
    });
    await page.goto('/');
    if (width === 390) await dismissMobileSidebar(page);
    const before = { head: 2, text: '' };
    await editor(page).focus();
    await setEditorCaret(page, before.head);
    await expect.poll(() => editorSelection(page)).toEqual(before);
    await page.getByRole('button', { name: 'Codex di Bab Ini', exact: true }).click();
    await page.getByRole('button', { name: 'Cari di novel lain' }).click();
    const panel = page.getByRole('region', { name: 'Referensi Codex' });
    const source = panel.getByLabel('Novel sumber');
    await source.selectOption('2');
    await panel.getByRole('searchbox').fill('kota lama');
    await expect(panel.getByRole('button', { name: /Aruna/ })).toHaveCount(1);
    await expect(panel.getByText('Aruna tersembunyi')).toHaveCount(0);
    await panel.getByRole('button', { name: /Aruna/ }).click();
    await expect(panel.getByRole('heading', { name: 'Aruna' })).toBeVisible();
    await expect(panel.getByText('Benteng di tepi Luma.', { exact: true })).toBeVisible();
    await expect(panel.getByText('Reruntuhan', { exact: true })).toBeVisible();
    await expect(panel.getByRole('option', { name: 'Pengepungan' })).toHaveCount(1);
    await source.selectOption('3');
    await expect(panel.getByRole('heading', { name: 'Aruna' })).toHaveCount(0);
    await panel.getByRole('searchbox').fill('kota lama');
    await expect(panel.getByRole('button', { name: /Sagara/ })).toBeVisible();
    await expect(panel.getByRole('button', { name: /Aruna/ })).toHaveCount(0);
    await panel.getByRole('button', { name: 'Kembali menulis' }).click();
    await expect(editor(page)).toBeFocused();
    expect(await editorSelection(page)).toEqual(before);
    await page.keyboard.type('X');
    await expect(editor(page)).toContainText('AXwal cerita.');
  });
}

for (const width of [1280, 390]) {
  test(`Codex mencari fakta terkini dan menampilkan riwayat sampai bab pilihan pada ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await seedCodexFacts(page, 'codex');
    await page.goto('/');
    if (width === 390) await dismissMobileSidebar(page);
    const query = page.getByRole('textbox', { name: 'Cari entri Codex' });
    const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Sagara', exact: true }) });
    for (const term of ['PANGKAT', '  Panglima  ']) {
      await query.fill(term);
      await expect(card.getByText('Pangkat · Panglima', { exact: true })).toBeVisible();
    }
    for (const term of ['Kurir', 'Penjaga', 'Laksamana']) {
      await query.fill('Panglima');
      await expect(card.getByText('Pangkat · Panglima', { exact: true })).toBeVisible();
      await query.fill(term);
      await expect(card).toHaveCount(0);
    }
    for (const term of ['Keahlian', 'Navigasi bintang']) {
      await query.fill(term);
      await expect(card.getByText('Keahlian · Navigasi bintang', { exact: true })).toBeVisible();
    }
    await query.fill('Anak Ombak');
    await expect(card).toBeVisible();
    await expect(card.getByText('Cocok dengan fakta')).toHaveCount(0);

    await card.getByRole('heading', { name: 'Sagara', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Sagara' });
    const scope = dialog.getByRole('combobox', { name: 'Lihat sampai bab…' });
    const rank = dialog.getByRole('region', { name: 'Nilai Pangkat' });
    await expect(scope).toHaveValue('');
    await expect(scope.locator('option')).toHaveText(['Nilai terkini', 'Bab 1 · Pembukaan', 'Bab 2 · Gerbang Utara', 'Bab 3 · Bab Dermaga']);
    await expect(rank).toHaveText('Panglima');
    await dialog.getByText('Riwayat per bab', { exact: true }).first().click();
    const history = dialog.getByRole('list', { name: 'Riwayat Pangkat' });
    await expect(history).toContainText('Laksamana');
    await scope.selectOption('3');
    await expect(rank).toHaveText('Penjaga');
    await expect(history.getByRole('listitem')).toHaveText([/Nilai awal.*Kurir/, /Bab 2.*Gerbang Utara.*Penjaga/]);
    await expect(dialog.getByRole('region', { name: 'Nilai Afiliasi' })).toHaveText('Belum tercatat sampai bab ini.');
    await expect(dialog.getByText('Navigasi bintang', { exact: true })).toBeVisible();
    await scope.selectOption('1');
    await expect(rank).toHaveText('Kurir');
    await scope.selectOption('');
    await expect(rank).toHaveText('Panglima');
    await expect(history).toContainText('Laksamana');
  });

  test(`Codex di Bab Ini memilih bab aktif dan memungkinkan acuan kilas balik pada ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await seedCodexFacts(page, 'write');
    await page.goto('/');
    if (width === 390) await dismissMobileSidebar(page);
    await page.getByRole('button', { name: 'Codex di Bab Ini', exact: true }).click();
    await page.getByRole('button', { name: 'Sagara', exact: true }).click();
    const scope = page.getByRole('combobox', { name: 'Lihat sampai bab…' });
    await expect(scope).toHaveValue('1');
    await expect(page.getByText('Kurir', { exact: true })).toBeVisible();
    await expect(page.getByText('Panglima', { exact: true })).toHaveCount(0);
    await scope.selectOption('3');
    await expect(page.getByText('Penjaga', { exact: true })).toBeVisible();
    await scope.selectOption('');
    await expect(page.getByText('Panglima', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Kembali ke daftar', exact: true }).click();
    await page.getByRole('button', { name: 'Sagara', exact: true }).click();
    await expect(scope).toHaveValue('1');
  });
}

for (const width of [1280, 390]) {
  test(`Lanjutkan menulis memulihkan titik edit setelah membaca bab referensi pada ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: DbModule = await import(path);
      const chapterStart = '<p>Awal bab kerja.</p>' + '<p>Paragraf sebelum titik kerja.</p>'.repeat(45);
      const chapterEnd = '<p>Paragraf setelah titik kerja.</p>'.repeat(35);
      await db.chapters.update(1, { content: chapterStart + '<p>Titik kerja penulis</p>' + chapterEnd });
      // The newest stored chapter is not necessarily the one last edited on this device.
      await db.chapters.update(2, { lastModified: Date.now() + 60_000 });
      await db.snapshots.add({
        chapterId: 1, content: chapterStart + '<p>Titik kerja penulis?</p>' + chapterEnd,
        label: 'Versi sebelum edit', timestamp: 1,
      });
    });
    await page.goto('/');
    const toggleSidebar = page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' });
    const dashboardTab = page.getByRole('navigation', { name: /Sub-navigasi/ }).getByRole('button', { name: 'Statistik', exact: true });
    const continuation = page.getByRole('button', { name: /Lanjutkan menulis.*Pembukaan/ });
    if (width === 390) await dismissMobileSidebar(page);

    const paragraph = editor(page).getByText('Titik kerja penulis', { exact: true });
    await paragraph.click();
    await page.keyboard.press('End');
    await page.keyboard.insertText('!');
    await expect(editor(page).getByText('Titik kerja penulis!', { exact: true })).toBeVisible();
    const saved = await editorSelection(page);
    expect(saved.head).toBeGreaterThan(1);
    await setEditorCaret(page, 1);
    await expect.poll(() => editorSelection(page)).toEqual({ head: 1, text: '' });

    if (width === 390) await toggleSidebar.click();
    await page.getByRole('complementary').getByText('Bab Dermaga', { exact: true }).click();
    await expect(editor(page)).toContainText('Gelombang reda.');
    await dashboardTab.click();
    await expect(continuation).toBeVisible();
    await page.reload();
    if (width === 390) await dismissMobileSidebar(page);
    await continuation.click();
    await expect(editor(page)).toBeFocused();
    await expect.poll(() => editorSelection(page)).toEqual(saved);
    await expect(editor(page).getByText('Titik kerja penulis!', { exact: true })).toBeInViewport({ ratio: 1 });

    if (width === 1280) {
      await page.getByRole('button', { name: 'Riwayat Versi', exact: true }).click();
      await page.getByRole('button', { name: 'Pulihkan', exact: true }).click();
      await page.getByRole('alertdialog', { name: 'Pulihkan versi bab?' }).getByRole('button', { name: 'Pulihkan versi', exact: true }).click();
      await expect(editor(page)).toContainText('Titik kerja penulis?');
      await dashboardTab.click();
      await continuation.click();
      await expect(editor(page).getByText('Awal bab kerja.', { exact: true })).toBeInViewport({ ratio: 1 });
      await expect.poll(async () => (await editorSelection(page)).head).not.toBe(saved.head);
    }
  });

  test(`catatan revisi menyaring yang terbuka dan mempertahankan urutan pada ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(async () => {
      const path = '/src/db.ts';
      const { db }: DbModule = await import(path);
      await db.chapters.update(1, { content: [
        '<p><span data-comment-id="awal" data-note="Perbaiki pembuka">Kutipan pertama</span></p>',
        '<p><span data-comment-id="tengah" data-note="Sudah diperbaiki" data-resolved="true">Kutipan kedua</span></p>',
        '<p><span data-comment-id="akhir" data-note="Perjelas penutup">Kutipan ketiga</span></p>',
      ].join('') });
    });
    await page.goto('/');
    if (width === 390) await dismissMobileSidebar(page);
    await page.getByRole('button', { name: 'Catatan Revisi', exact: true }).click();
    await page.getByRole('button', { name: 'Catatan Teks', exact: true }).click();
    const filter = page.getByRole('group', { name: 'Filter catatan revisi' });
    const quotes = page.getByTitle('Lompat ke teks ini', { exact: true });
    await expect(quotes).toHaveText(['"Kutipan pertama"', '"Kutipan kedua"', '"Kutipan ketiga"']);
    await filter.getByRole('button', { name: '2 terbuka', exact: true }).click();
    await expect(quotes).toHaveText(['"Kutipan pertama"', '"Kutipan ketiga"']);
    await quotes.last().click();
    await expect.poll(() => editorSelection(page).then(selection => selection.text)).toBe('Kutipan ketiga');

    const resolve = page.getByRole('button', { name: 'Tandai selesai', exact: true });
    await resolve.first().click();
    await expect(quotes).toHaveText(['"Kutipan ketiga"']);
    await resolve.click();
    await expect(page.getByText('Semua catatan revisi sudah selesai.')).toBeVisible();
    await expect(quotes).toHaveCount(0);
    await expect(filter.getByRole('button', { name: '0 terbuka' })).toHaveAttribute('aria-pressed', 'true');
    await filter.getByRole('button', { name: 'Semua', exact: true }).click();
    await expect(quotes).toHaveText(['"Kutipan pertama"', '"Kutipan kedua"', '"Kutipan ketiga"']);
  });
}

for (const width of [1280, 390]) {
  test('pencarian membuka entri yang dipilih dan menyorot cuplikan di ' + width + ' px', async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    await expect(editor(page)).toBeVisible();
    if (width === 390) await dismissMobileSidebar(page);
    await openSearch(page, 'Raka');
    const codex = search(page).getByRole('region', { name: 'Hasil Codex' });
    await expect(codex.getByRole('button')).toHaveText([/Kapten kapal/, /Pembuat peta/]);
    await codex.getByRole('button', { name: /Pembuat peta/ }).click();
    const detail = page.getByRole('dialog', { name: /Raka/ });
    await expect(detail.getByText('Pembuat peta.', { exact: true })).toBeVisible();
    await detail.getByRole('button', { name: 'Tutup', exact: true }).click();

    await openSearch(page, 'peti emas & perak');
    const chapterResults = search(page).getByRole('region', { name: 'Hasil bab' });
    await expect(chapterResults.locator('mark')).toHaveText('peti emas & perak');
    await chapterResults.getByRole('button', { name: /Kapal pertama/ }).click();
    const marked = editor(page).locator('p').filter({ hasText: 'Kapal pertama' }).locator('[data-chapter-search-highlight]');
    await expect.poll(() => marked.allTextContents().then(parts => parts.join(''))).toBe('peti emas & perak');
    await expect(marked.first()).toBeInViewport({ ratio: 1 });
    await expect(editor(page).locator('p').filter({ hasText: 'Kapal kedua' }).locator('[data-chapter-search-highlight]')).toHaveCount(0);
    await expect(editor(page).locator('[data-chapter-search-highlight]')).toHaveCount(0, { timeout: 8000 });
    await openSearch(page, 'Pembukaan');
    const titleResult = search(page).getByRole('button', { name: 'Pembukaan', exact: true });
    await expect(titleResult.locator('mark')).toHaveCount(0);
    await titleResult.click();
    await expect(editor(page)).toContainText('Awal cerita.');
    await expect(editor(page).locator('[data-chapter-search-highlight]')).toHaveCount(0);
  });
}

for (const width of [1280, 390]) {
  test.describe(`Interaksi kartu pada ${width} px`, () => {
    test.use({ viewport: { width, height: 850 }, hasTouch: width === 390 });

    test('kartu Codex langsung membuka Kemunculan dan menemukan bab lewat alias', async ({ page }) => {
      await page.evaluate(async () => {
        localStorage.setItem('aether_view_mode', 'codex');
        const path = '/src/db.ts';
        const { db }: DbModule = await import(path);
        await db.codex.update(1, { aliases: ['Galang Pusaka'] });
        await db.chapters.update(2, { content: '<p>Ia mengangkat Galang Pusaka dari dermaga.</p>' });
        await db.relationships.bulkAdd(Array.from({ length: 12 }, () => ({
          projectId: 1, sourceId: 1, targetId: 2, type: 'Friend',
        })));
      });
      await page.goto('/');
      if (width === 390) await dismissMobileSidebar(page, true);
      const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Tombak', exact: true }) });
      const shortcut = card.getByRole('button', { name: 'Cek Kemunculan di Chapter' });
      if (width === 390) await shortcut.tap();
      else await shortcut.press('Enter');
      const dialog = page.getByRole('dialog', { name: /Tombak/ });
      await expect(dialog.getByRole('tab', { name: 'Keterkaitan' })).toHaveAttribute('aria-selected', 'true');
      const heading = dialog.getByRole('heading', { name: 'Kemunculan', exact: true });
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport({ ratio: 1 });
      const chapter = dialog.getByRole('button', { name: 'Bab Dermaga', exact: true });
      await expect(chapter).toBeInViewport({ ratio: 1 });
      await expect(dialog.getByRole('button', { name: 'Cek Kemunculan di Chapter' })).toHaveCount(0);
      await expect(dialog.getByText('Muncul di 1 Chapter:')).toBeVisible();

      await dialog.getByRole('button', { name: 'Tutup', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(shortcut).toBeFocused();
      await card.getByRole('heading', { name: 'Tombak', exact: true }).click();
      await expect(dialog.getByRole('tab', { name: 'Deskripsi & Detail' })).toHaveAttribute('aria-selected', 'true');
      await dialog.getByRole('button', { name: 'Tutup', exact: true }).click();
      await expect(dialog).toBeHidden();

      if (width === 1280) {
        const noMatches = page.getByRole('article').filter({ hasText: 'Kapten kapal.' });
        await noMatches.getByRole('button', { name: 'Cek Kemunculan di Chapter' }).click();
        const emptyDialog = page.getByRole('dialog', { name: /Raka/ });
        await expect(emptyDialog.getByText('Belum ditemukan di chapter mana pun.')).toBeVisible();
        await emptyDialog.getByRole('button', { name: 'Tutup', exact: true }).click();
        await expect(emptyDialog).toBeHidden();
      }

      await card.getByRole('button', { name: 'Cek Kemunculan di Chapter' }).click();
      await chapter.click();
      await expect(editor(page)).toContainText('Ia mengangkat Galang Pusaka dari dermaga.');
    });

    test('menu Opsi Snippet terlihat dan bisa mengubah serta menghapus kartu', async ({ page }) => {
      await page.evaluate(async () => {
        localStorage.setItem('aether_view_mode', 'actions');
        const path = '/src/db.ts';
        const { db }: DbModule = await import(path);
        await db.aiActions.bulkAdd([
          { projectId: 1, label: 'Tenun uji', prompt: 'Perjelas kutipan.' },
          { projectId: 1, label: 'Kartu lain', prompt: 'Rapikan kalimat.' },
        ]);
      });
      await page.goto('/');
      if (width === 390) {
        expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
        await dismissMobileSidebar(page, true);
      }
      const options = page.getByRole('button', { name: 'Opsi Tenun uji', exact: true });
      await options.scrollIntoViewIfNeeded();
      await expect(options).toBeInViewport();
      await expect(options).toHaveCSS('opacity', '1');
      if (width === 390) await options.tap();
      else {
        await options.press('Enter');
        await expect(options).toHaveAttribute('aria-expanded', 'true');
        await options.press('Escape');
        await expect(options).toHaveAttribute('aria-expanded', 'false');
        await expect(options).toBeFocused();
        await options.press('Enter');
      }
      const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Tenun uji', exact: true }) });
      const edit = card.getByRole('button', { name: 'Ubah', exact: true });
      if (width === 390) await edit.tap();
      else await edit.click();
      const label = page.getByPlaceholder('mis. Bikin Mencekam');
      await expect(label).toBeFocused();
      await expect(label).toHaveValue('Tenun uji');
      await label.fill('Tenun perbaikan');
      await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
      const updated = page.getByRole('button', { name: 'Opsi Tenun perbaikan', exact: true });
      if (width === 390) await updated.tap();
      else await updated.click();
      const remove = page.getByRole('button', { name: 'Hapus', exact: true });
      if (width === 390) await remove.tap();
      else await remove.click();
      await expect(updated).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Opsi Kartu lain', exact: true })).toBeVisible();
    });
  });
}

test('pencarian tetap terbuka jika penyimpanan draf menghalangi navigasi', async ({ page }) => {
  await page.goto('/');
  await expect(editor(page)).toBeVisible();
  await page.evaluate(async () => {
    const path = '/src/features/editor/editorBridge.ts';
    const { registerActiveEditor }: typeof import('../src/features/editor/editorBridge') = await import(path);
    registerActiveEditor({
      getChapterId: () => 1,
      flush: async () => { throw new Error('Penyimpanan uji gagal'); },
      reload: async () => {},
    });
  });
  await openSearch(page, 'Raka');
  const result = search(page).getByRole('button', { name: /Pembuat peta/ });
  await result.click();
  await expect(result).toBeEnabled();
  await expect(search(page).getByText('Tujuan belum bisa dibuka. Coba lagi.')).toBeVisible();
  await expect(search(page)).toBeVisible();
  await expect(editor(page)).toContainText('Awal cerita.');
});

test('pencarian kembali membuka bab biasa ketika sasaran sudah hilang dari editor aktif', async ({ page }) => {
  await page.goto('/');
  const content = editor(page);
  await expect(content).toContainText('Kutipan asli.');
  await openSearch(page, 'kutipan asli');
  const result = search(page).getByRole('button', { name: /Pembukaan/ });
  await expect(result.locator('mark')).toHaveText('Kutipan asli');
  await content.evaluate(element => {
    const { editor } = element as HTMLElement & { editor: import('@tiptap/core').Editor };
    editor.commands.setContent('<p>Kalimat yang berbeda.</p>', { emitUpdate: false });
  });
  await result.click();
  await expect(search(page)).toBeHidden();
  await expect(page.getByText('Bab dibuka. Letak cuplikan hasil pencarian sudah berubah.', { exact: true })).toBeVisible();
  await expect(content.locator('[data-chapter-search-highlight]')).toHaveCount(0);
});

test('nilai templat Codex bertahan saat disunting dan dipindah kategori', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('aether_view_mode', 'codex'));
  await page.goto('/');
  await page.getByTitle('Kelola kategori Codex', { exact: true }).click();
  const manager = page.getByRole('dialog', { name: 'Kelola Kategori' });
  const sourceCategory = manager.getByRole('region', { name: 'Kategori kustom' })
    .getByText(/^Pusaka/).locator('..').locator('..');
  const manageFields = sourceCategory.getByTitle('Kelola field terstruktur (mis. Habitat, Kelemahan)');
  await manageFields.click();
  await sourceCategory.getByTitle('Hapus field', { exact: true }).click();
  await expect(sourceCategory.getByTitle('Hapus field', { exact: true })).toHaveCount(0);
  await manager.getByRole('button', { name: 'Tutup', exact: true }).click();

  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Tombak', exact: true }) });
  const edit = card.getByTitle('Ubah Entri', { exact: true });
  const form = page.locator('[data-codex-form]');
  const save = form.getByRole('button', { name: 'Simpan Perubahan' });
  const remove = form.getByRole('button', { name: 'Hapus nilai lama Asal' });
  await edit.click();
  await expect(form.getByText('Desa Awan', { exact: false })).toBeVisible();
  await form.getByPlaceholder('Deskripsikan sejarah atau sifat unik untuk memberi konteks pada AI...').fill('Pusaka penjaga yang masih utuh.');
  await save.click();
  await expect(form).toHaveCount(0);
  await expect(card.getByText('Desa Awan', { exact: true })).toBeVisible();

  await page.getByTitle('Kelola kategori Codex', { exact: true }).click();
  await manageFields.click();
  await sourceCategory.getByPlaceholder('Nama field, mis. Habitat').fill('Asal');
  await sourceCategory.getByRole('button', { name: 'Field', exact: true }).click();
  await expect(sourceCategory.getByTitle('Hapus field', { exact: true })).toBeVisible();
  await manager.getByRole('button', { name: 'Tutup', exact: true }).click();
  await edit.click();
  await expect(form.getByRole('textbox', { name: 'Asal', exact: true })).toHaveValue('Desa Awan');
  await form.getByRole('combobox', { name: 'Kategori', exact: true }).selectOption('barang');
  await expect(form.getByRole('textbox', { name: 'Asal', exact: true })).toHaveValue('');
  await form.getByRole('textbox', { name: 'Asal', exact: true }).fill('Pelabuhan Baru');
  await save.click();
  await expect(form).toHaveCount(0);
  await edit.click();
  await expect(form.getByRole('textbox', { name: 'Asal', exact: true })).toHaveValue('Pelabuhan Baru');
  await expect(remove).toBeVisible();
  await remove.click();
  await form.getByRole('button', { name: 'Batal', exact: true }).click();
  await edit.click();
  await expect(remove).toBeVisible();
  await remove.click();
  await save.click();
  await expect(form).toHaveCount(0);
  await edit.click();
  await expect(remove).toHaveCount(0);
  await expect(form.getByRole('textbox', { name: 'Asal', exact: true })).toHaveValue('Pelabuhan Baru');
});

test('ide nama Codex mengisi draf dan pilihan baru bisa dibatalkan', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('aether_view_mode', 'codex'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Buat entri manual' }).click();
  const form = page.locator('[data-codex-form]');
  const name = form.getByLabel('Nama Entri');
  const open = form.getByRole('button', { name: 'Cari ide nama' });
  const choices = form.getByRole('group', { name: 'Pilihan nama' }).getByRole('button');
  await name.fill('Nama sementara');
  await open.click();
  await expect(form.getByRole('button', { name: 'Lembut' })).toHaveAttribute('aria-pressed', 'true');
  await expect(choices).toHaveCount(6);
  await form.getByRole('button', { name: 'Keras' }).click();
  const firstBatch = await choices.allTextContents();
  await form.getByRole('button', { name: 'Cari lagi' }).click();
  await expect(choices).not.toHaveText(firstBatch);
  await expect(form.getByRole('button', { name: 'Keras' })).toHaveAttribute('aria-pressed', 'true');
  await expect(name).toHaveValue('Nama sementara');
  const selected = await choices.first().innerText();
  await choices.first().click();
  await expect(name).toHaveValue(selected);
  const edited = selected + ' Arin';
  await name.fill(edited);
  await form.getByPlaceholder(/Deskripsikan sejarah/).fill('Pelaut dari kepulauan.');
  await form.getByRole('button', { name: 'Buat Entri', exact: true }).click();
  await page.reload();
  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: edited, exact: true }) });
  await card.getByTitle('Ubah Entri', { exact: true }).click();
  await open.click();
  await choices.first().click();
  await form.getByRole('button', { name: 'Batal', exact: true }).click();
  await expect(card).toBeVisible();
});

test('form Codex mempertahankan koma dan spasi saat mengetik alias dan tag', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('aether_view_mode', 'codex'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Buat entri manual', exact: true }).click();
  const form = page.locator('[data-codex-form]');
  const aliases = form.getByRole('textbox', { name: 'Alias', exact: true });
  const tags = form.getByRole('textbox', { name: 'Tag', exact: true });
  await form.getByPlaceholder('misal: Kota Angin').fill('Laras');
  await form.getByPlaceholder(/Deskripsikan sejarah/).fill('Penjaga arsip kerajaan.');
  await aliases.pressSequentially('Rara, Bu Laras');
  await tags.pressSequentially('tokoh utama, penjaga arsip');
  await expect(aliases).toHaveValue('Rara, Bu Laras');
  await expect(tags).toHaveValue('tokoh utama, penjaga arsip');
  await form.getByRole('button', { name: 'Buat Entri', exact: true }).click();
  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Laras', exact: true }) });
  await expect(card.getByText('Rara', { exact: true })).toBeVisible();
  await expect(card.getByText('Bu Laras', { exact: true })).toBeVisible();
  await expect(card.getByText('#tokoh utama', { exact: true })).toBeVisible();
  await expect(card.getByText('#penjaga arsip', { exact: true })).toBeVisible();
  await card.getByTitle('Ubah Entri', { exact: true }).click();
  await expect(aliases).toHaveValue('Rara, Bu Laras');
  await expect(tags).toHaveValue('tokoh utama, penjaga arsip');
  await aliases.fill(' , Bu Laras ,, ');
  await tags.clear();
  await form.getByRole('button', { name: 'Simpan Perubahan' }).click();
  await expect(form).toHaveCount(0);
  await expect(card.getByText('Rara', { exact: true })).toHaveCount(0);
  await card.getByTitle('Ubah Entri', { exact: true }).click();
  await expect(aliases).toHaveValue('Bu Laras');
  await expect(tags).toHaveValue('');
});

test('tanggal lahir Codex tersimpan saat dibuat, diubah, dan dihapus', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('aether_view_mode', 'codex'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Buat entri manual', exact: true }).click();
  const form = page.locator('[data-codex-form]');
  const setDate = form.getByRole('button', { name: 'Tetapkan tanggal lahir' });
  const era = form.getByLabel('Era Lahir');
  const year = form.getByLabel('Tahun Lahir');
  const month = form.getByLabel('Bulan Lahir');
  const day = form.getByLabel('Hari Lahir');
  await form.getByPlaceholder('misal: Kota Angin').fill('Laras');
  await form.getByPlaceholder(/Deskripsikan sejarah/).fill('Penjaga arsip kerajaan.');
  await setDate.click();
  await era.selectOption('1');
  await year.fill('127');
  await month.selectOption('3');
  await day.fill('17');
  await form.getByRole('button', { name: 'Buat Entri', exact: true }).click();
  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Laras', exact: true }) });
  const edit = card.getByTitle('Ubah Entri', { exact: true });
  const save = form.getByRole('button', { name: 'Simpan Perubahan' });
  await edit.click();
  await expect(era).toHaveValue('1');
  await expect(year).toHaveValue('127');
  await expect(month).toHaveValue('3');
  await expect(day).toHaveValue('17');

  await era.selectOption('2');
  await year.fill('128');
  await month.selectOption('4');
  await day.fill('21');
  await save.click();
  await expect(form).toHaveCount(0);
  await page.reload();
  await edit.click();
  await expect(era).toHaveValue('2');
  await expect(year).toHaveValue('128');
  await expect(month).toHaveValue('4');
  await expect(day).toHaveValue('21');

  await form.getByRole('button', { name: 'Hapus', exact: true }).click();
  await save.click();
  await expect(form).toHaveCount(0);
  await page.reload();
  await edit.click();
  await expect(setDate).toBeVisible();
  await expect(day).toHaveCount(0);
});

async function setupSnippet(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('ollama_enabled', 'true');
    localStorage.setItem('ai_provider', 'ollama');
    window.outputRequests = [];
    const realFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (input !== '/api/ai/proxy') return realFetch(input, init);
      sessionStorage.setItem('snippet-test-request', String(init?.body));
      window.outputRequests.push(JSON.parse(String(init?.body)).body.max_tokens);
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
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    await db.aiActions.add({ projectId: 1, label: 'Tenun uji', prompt: 'Perjelas kutipan' });
  });
}

async function selectSnippetParagraph(page: Page) {
  const content = editor(page);
  await content.focus();
  await content.locator('p').nth(1).evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
}

test('A02 sends Snippet to the saved provider and requires a choice after key removal', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('aether_view_mode', 'write');
    localStorage.setItem('ai_local_only', 'false');
    localStorage.setItem('ai_key_storage', 'persistent');
    localStorage.setItem('ai_key_groq', btoa('synthetic-persistent-key'));
    localStorage.setItem('ai_provider', 'groq');
  });
  await page.route('**/api/ai/providers', route => route.fulfill({ json: { providers: ['openai'] } }));
  const requests: string[] = [];
  await page.route('**/api/ai/proxy', route => {
    requests.push(route.request().postDataJSON().provider);
    const frame = { choices: [{ delta: { content: 'Masukan simulasi.' }, finish_reason: 'stop' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(frame)}\n\n` });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
  await expect(editor(page).locator('p').nth(1)).toHaveText('Kutipan asli.');
  const menu = page.locator('#selection-floating-menu');
  const openMenu = async () => {
    await selectSnippetParagraph(page);
    const toggle = menu.getByRole('button', { name: 'Buka menu Asisten AI' });
    await expect(toggle).toBeVisible();
    if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
  };
  const feedback = menu.getByRole('button', { name: 'Beri masukan' });
  await openMenu();
  await expect(menu.getByTitle('Gunakan provider groq')).toHaveAttribute('aria-pressed', 'true');
  await feedback.click();
  await expect(menu.getByText('Masukan simulasi.')).toBeVisible();
  expect(requests).toEqual(['groq']);
  await menu.getByRole('button', { name: 'Tutup', exact: true }).click();
  await expect(menu.getByText('Masukan untuk kutipan')).toBeHidden();

  await page.evaluate(() => {
    localStorage.removeItem('ai_key_groq');
    window.dispatchEvent(new Event('storage'));
  });
  await openMenu();
  await expect(menu.getByText('Penyedia pilihan tidak tersedia.', { exact: false })).toBeVisible();
  await expect(feedback).toBeDisabled();
  await menu.getByTitle('Gunakan provider openai').click();
  await feedback.click();
  await expect(menu.getByText('Masukan simulasi.')).toBeVisible();
  expect(requests).toEqual(['groq', 'openai']);
  await expect(editor(page).locator('p').nth(1)).toHaveText('Kutipan asli.');
});

test('Snippet mengunci aksi saat stream dan meminta konfirmasi sasaran baru', async ({ page }) => {
  await setupSnippet(page);
  await page.goto('/');
  const content = editor(page);
  await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
  const paragraph = content.locator('p').nth(1);
  const select = () => selectSnippetParagraph(page);
  await expect(paragraph).toHaveText('Kutipan asli.');
  await select();
  const menu = page.locator('#selection-floating-menu');
  await menu.getByRole('button', { name: 'Buka menu Asisten AI' }).click();
  await menu.getByRole('textbox', { name: 'Instruksi atau pertanyaan untuk kutipan' }).fill('Perjelas kutipan');
  await menu.getByRole('button', { name: 'Tulis ulang', exact: true }).click();
  await page.waitForFunction(() => typeof window.replyChunk === 'function');
  expect(await page.evaluate(() => window.outputRequests)).toEqual([4096]);
  await expect(menu.getByRole('status')).toHaveText('Menunggu balasan AI…');
  await expect(menu.getByRole('button', { name: 'Batalkan', exact: true })).toBeVisible();
  await page.evaluate(() => window.replyChunk('Kutipan'));
  await expect(menu.getByText('Kutipan', { exact: true })).toBeVisible();
  await expect(menu.getByRole('status')).toHaveText('AI sedang menyusun hasil…');
  await expect(menu.getByRole('button', { name: 'Ganti Teks' })).toBeDisabled();
  await expect(menu.getByRole('button', { name: 'Sisipkan di Bawah' })).toBeDisabled();

  await select();
  await page.keyboard.insertText('Kutipan disunting.');
  await expect(paragraph).toHaveText('Kutipan disunting.');
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.evaluate(() => window.replyChunk(' yang baru.', 'stop'));
  await expect(menu.getByText('Kutipan yang baru.', { exact: true })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Ganti Teks' })).toBeDisabled();
  await select();
  await menu.getByRole('button', { name: 'Gunakan Seleksi Ini' }).click();
  await expect(menu.getByRole('status')).toHaveText('Hasil siap diterapkan.');
  await expect(menu.getByRole('button', { name: 'Ganti Teks' })).toBeEnabled();
  await menu.getByRole('button', { name: 'Ganti Teks' }).click();
  await expect(paragraph).toHaveText('Kutipan yang baru.');
  await expect(content.locator('p').first()).toHaveText('Awal cerita.');

  await expect.poll(() => page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    const saved = await db.chapters.get(1);
    const snapshots = await db.snapshots.where('chapterId').equals(1).toArray();
    return {
      text: saved?.content,
      snapshot: snapshots.some(row => row.auto && row.content.includes('Kutipan disunting.')),
    };
  })).toEqual({
    text: '<p>Awal cerita.</p><p>Kutipan yang baru.</p>',
    snapshot: true,
  });
  await page.reload();
  await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
  await expect(paragraph).toHaveText('Kutipan yang baru.');
  await select();
  await menu.getByRole('button', { name: 'Buka menu Asisten AI' }).click();
  await menu.getByText('Tenun uji', { exact: true }).click();
  await page.waitForFunction(() => typeof window.replyChunk === 'function');
  await page.evaluate(() => window.replyChunk('Potongan balasan.', 'length'));
  await expect(menu.getByText('Potongan balasan.', { exact: true })).toBeVisible();
  await expect(menu.getByRole('status')).toHaveText('Balasan mencapai batas panjang dan belum lengkap.');
  await expect(menu.getByRole('button', { name: 'Ganti Teks' })).toBeDisabled();
  await expect(menu.getByRole('button', { name: 'Sisipkan di Bawah' })).toBeDisabled();
  await expect(paragraph).toHaveText('Kutipan yang baru.');
});

test('Snippet menyorot hanya sisipan di ponsel dan menghapus sorotan setelah pindah bab', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await setupSnippet(page);
  await page.goto('/');
  const content = editor(page);
  await expect(content).toContainText('Kutipan asli.');
  await dismissMobileSidebar(page);
  await selectSnippetParagraph(page);
  const menu = page.locator('#selection-floating-menu');
  await menu.getByRole('button', { name: 'Buka menu Asisten AI' }).click();
  await menu.getByText('Tenun uji', { exact: true }).click();
  await page.waitForFunction(() => typeof window.replyChunk === 'function');
  await expect(menu.getByText('Menunggu balasan AI…', { exact: true })).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.replyChunk('Paragraf tambahan.\n\nLanjutan baru.', 'stop'));
  await menu.getByRole('button', { name: 'Sisipkan di Bawah' }).click();

  const highlight = content.locator('[data-snippet-insertion-highlight]');
  await expect(highlight).toHaveText('Paragraf tambahan. Lanjutan baru.');
  // Allow subpixel rounding at the edge of the scroll container.
  await expect(highlight).toBeInViewport({ ratio: 0.99 });
  await expect(page.getByText('Teks baru disisipkan.', { exact: true })).toBeVisible();
  await openSearch(page, 'Bab Dermaga');
  await search(page).getByRole('button', { name: 'Bab Dermaga', exact: true }).click();
  await expect(content).toContainText('Gelombang reda.');
  await expect(highlight).toHaveCount(0);
  await openSearch(page, 'Pembukaan');
  await search(page).getByRole('button', { name: 'Pembukaan', exact: true }).click();
  await expect(content).toContainText('Paragraf tambahan.');
  await expect(highlight).toHaveCount(0);
});

for (const width of [1280, 390]) {
  test(`Snippet memberi masukan yang dapat disalin pada lebar ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 850 });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await setupSnippet(page);
    await page.goto('/');
    const content = editor(page);
    await expect(content).toContainText('Kutipan asli.');
    if (width < 768) await dismissMobileSidebar(page);
    else await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
    await selectSnippetParagraph(page);
    const menu = page.locator('#selection-floating-menu');
    await menu.getByRole('button', { name: 'Buka menu Asisten AI' }).click();
    await expect(menu.getByRole('button', { name: 'Tulis ulang', exact: true })).toBeVisible();
    const question = 'Mengapa dialog ini terasa kaku?';
    if (width >= 768) {
      await menu.getByRole('textbox', { name: 'Instruksi atau pertanyaan untuk kutipan' }).fill(question);
    }
    await menu.getByRole('button', { name: 'Beri masukan', exact: true }).click();
    await page.waitForFunction(() => typeof window.replyChunk === 'function');
    const { body } = await page.evaluate(() => JSON.parse(sessionStorage.getItem('snippet-test-request') ?? '{}'));
    expect(body.messages[0].content).toContain('Give editorial comments only');
    if (width >= 768) expect(body.messages.at(-1).content).toContain(question);
    else expect(body.messages.at(-1).content).not.toContain("Author's question:");
    expect(body.messages.at(-1).content).toContain('Kutipan asli.');

    const original = content.locator('p').nth(1);
    const copy = menu.getByRole('button', { name: 'Salin', exact: true });
    await expect(copy).toBeDisabled();
    const feedback = 'Diksi formal menahan emosi tokoh.\n\nCoba pecah kalimat panjang.';
    await page.evaluate(text => window.replyChunk(text, 'stop'), feedback);
    await expect(menu.getByText('Kutipan asli.', { exact: true })).toBeInViewport();
    await expect(menu.getByText(/Diksi formal menahan emosi tokoh/)).toBeInViewport();
    await expect(menu.getByRole('button', { name: 'Ganti Teks' })).toHaveCount(0);
    await expect(menu.getByRole('button', { name: 'Sisipkan di Bawah' })).toHaveCount(0);
    await copy.click();
    await expect.poll(() => page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, '\n'))).toBe(feedback);
    await menu.getByRole('button', { name: 'Tutup', exact: true }).click();
    await expect(menu.getByText('Masukan untuk kutipan')).toBeHidden();
    await expect(original).toHaveText('Kutipan asli.');
  });
}

for (const width of [1280, 390]) {
  test(`rencana bab dari Outline mengikuti naskah aktif pada lebar ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await openOutline(page);
    if (width === 390) await dismissMobileSidebar(page);
    const plan = page.getByRole('region', { name: 'Rencana Bab' }).first();
    await plan.getByRole('button', { name: 'Rencana Bab' }).click();
    await plan.getByRole('button', { name: 'Susun rencana' }).click();
    await plan.getByRole('textbox').fill('Surat tiba.\nRaka pergi.');
    await plan.getByRole('button', { name: 'Simpan rencana' }).click();
    await plan.getByRole('button', { name: 'Naikkan poin 2' }).click();
    await expect(plan.getByRole('listitem').first()).toHaveText('Raka pergi.');
    await page.getByRole('button', { name: 'Tulis', exact: true }).first().click();
    await expect(editor(page)).toBeVisible();
    await expect(plan.getByRole('listitem').first()).toHaveText('Raka pergi.');
    await plan.getByRole('button', { name: 'Ubah rencana' }).click();
    await plan.getByRole('textbox').fill('Mira menunggu.');
    await plan.getByRole('button', { name: 'Simpan rencana' }).click();
    await expect(plan.getByRole('listitem')).toHaveText(['Mira menunggu.']);
    await page.reload();
    const rail = page.getByRole('button', { name: 'Rencana dan Judul Bagian', exact: true });
    if (width !== 390) await rail.click();
    await expect(plan.getByRole('listitem')).toHaveText(['Mira menunggu.']);
    await expect(editor(page)).toContainText('Awal cerita.');
    if (width === 390) await dismissMobileSidebar(page);
    const board = await plan.boundingBox();
    const prose = await editor(page).boundingBox();
    if (!board || !prose) throw new Error('Papan dan naskah harus terlihat bersama.');
    if (width === 390) expect(board.y + board.height).toBeLessThanOrEqual(prose.y);
    else expect(board.x).toBeGreaterThanOrEqual(prose.x + prose.width);
    if (width === 390) {
      await plan.getByRole('button', { name: /Rencana Bab/ }).click();
      await expect(plan.getByRole('list')).toBeHidden();
    } else {
      await page.getByRole('button', { name: 'Judul Bagian', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Intip bab lain' })).toBeVisible();
      await page.getByRole('button', { name: 'Rencana', exact: true }).click();
      await expect(plan.getByRole('listitem')).toHaveText(['Mira menunggu.']);
      await rail.click();
      await expect(plan).toBeHidden();
      await page.getByRole('button', { name: 'Codex di Bab Ini', exact: true }).click();
    }
    if (width === 390) await page.getByRole('button', { name: 'Tampilkan/Sembunyikan Sidebar' }).click();
    await page.getByRole('complementary').getByText('Bab Dermaga', { exact: true }).click();
    await expect(editor(page)).toContainText('Gelombang reda.');
    await expect(plan).toHaveCount(0);
    if (width !== 390) {
      await expect(page.getByRole('button', { name: 'Codex di Bab Ini', exact: true })).toHaveAttribute('aria-pressed', 'true');
      await rail.click();
      await expect(plan.getByRole('button', { name: 'Susun rencana' })).toBeVisible();
      await page.getByRole('complementary').getByText('Pembukaan', { exact: true }).click();
      await expect(plan.getByRole('listitem')).toHaveText(['Mira menunggu.']);
    }
  });
}
