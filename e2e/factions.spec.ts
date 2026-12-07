import { expect, test, type Page } from '@playwright/test';

type DbModule = typeof import('../src/db');

async function openSample(page: Page, legacy = false) {
  await page.route('**/__seed_factions', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__seed_factions');
  await page.evaluate(async legacy => {
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    await db.projects.add({ id: 1, name: 'Novel contoh faksi', description: '', createdAt: 1, lastOpened: 1 });
    await db.chapters.add({ projectId: 1, title: 'Pembukaan', order: 0, content: '<p>Di istana.</p>', lastModified: 1 });
    const entry = { projectId: 1, description: '', aliases: [], tags: [] };
    await db.codex.bulkAdd([
      { ...entry, name: 'Ratu Amara', category: 'character', description: 'Penguasa kerajaan.', tags: legacy ? ['lama', 'pribadi'] : ['pribadi'] },
      { ...entry, name: 'Menara Surya', category: 'location' },
      { ...entry, name: 'Balai Penyihir', category: 'location', description: 'Tempat berkumpul.' },
      { ...entry, name: 'Balai Penyihir', category: 'other', description: 'Entri pembanding.' },
    ]);
    if (legacy) await db.codex.bulkAdd([
      { ...entry, name: 'Faksi A', category: 'other', factionTag: 'lama' },
      { ...entry, name: 'Faksi B', category: 'other', factionTag: 'lama' },
    ]);
    localStorage.setItem('aether_view_mode', 'factions');
  }, legacy);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Faksi & Kelompok' })).toBeVisible();
}

test.beforeEach(async ({ context, page, baseURL }) => {
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.addInitScript(() => localStorage.setItem('ai_local_only', 'true'));
});

const createButton = (page: Page) => page.getByRole('button', { name: 'Buat faksi atau kelompok' });
const nameInput = (page: Page) => page.getByRole('textbox', { name: 'Nama faksi atau kelompok' });
const addMembers = (page: Page) => page.getByRole('button', { name: 'Tambah anggota', exact: true });

test('membedakan status faksi dan relasi anggota di Daftar dan Kanvas', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 });
  await openSample(page);
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    const entry = { projectId: 1, category: 'other', description: '', aliases: [], tags: [] };
    await db.codex.bulkAdd([
      { ...entry, id: 10, name: 'Banteng Hitam', factionTag: 'banteng-hitam', factionBoard: { x: 330, y: 185 } },
      { ...entry, id: 11, name: 'Benteng Utara', factionTag: 'benteng-utara', factionBoard: { x: 40, y: 40 } },
    ]);
    await db.codex.update(1, { tags: ['benteng-utara'] });
    await db.codex.update(2, { tags: ['banteng-hitam'] });
    await db.codex.update(3, { tags: ['benteng-utara'] });
    await db.codex.update(4, { name: 'Penyihir Lira', tags: ['benteng-utara'] });
    await db.relationships.bulkAdd([
      { projectId: 1, sourceId: 1, targetId: 2, type: 'Enemy' },
      { projectId: 1, sourceId: 1, targetId: 2, type: 'Ally' },
      { projectId: 1, sourceId: 1, targetId: 3, type: 'Owns' },
      { projectId: 1, sourceId: 1, targetId: 4, type: 'Friend' },
      { projectId: 1, sourceId: 3, targetId: 4, type: 'Other' },
      { projectId: 1, sourceId: 4, targetId: 3, type: 'Resides In' },
    ]);
  });
  await page.getByRole('button', { name: 'Benteng Utara 3 anggota' }).click();
  const listRelation = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Banteng Hitam' }) });
  await expect(listRelation.getByText('Belum ditetapkan')).toBeVisible();
  await expect(listRelation.getByText('1× Musuh')).toBeVisible();
  await expect(listRelation.getByRole('listitem').filter({ hasText: /^Musuh/ })).toContainText('Ratu Amara (Benteng Utara) dan Menara Surya (Banteng Hitam)');
  await expect(page.getByRole('listitem').filter({ hasText: 'Ratu Amara memiliki Balai Penyihir' })).toBeVisible();
  const expand = page.getByRole('button', { name: 'Lihat 1 hubungan lainnya' });
  await expect(page.getByText('tinggal di', { exact: true })).toHaveCount(0);
  await expand.click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Penyihir Lira tinggal di Balai Penyihir' })).toBeVisible();
  const official = await listRelation.getByText('Status yang ditetapkan').boundingBox();
  const derived = await listRelation.getByText('Relasi antar-anggota').boundingBox();
  expect(derived!.x).toBeGreaterThan(official!.x);
  expect(derived!.y).toBeCloseTo(official!.y, 0);

  await page.getByRole('button', { name: 'Kanvas', exact: true }).click();
  const edge = page.locator('.react-flow__edge-path').first();
  await expect(edge).toHaveCSS('stroke-dasharray', '5px, 5px');
  await expect(page.getByText('Musuh · 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Relasi anggota', exact: true }).click();
  await expect(edge).toHaveCount(0);
  await page.getByRole('button', { name: 'Relasi anggota', exact: true }).click();
  await page.locator('.react-flow__node').getByRole('button', { name: 'Benteng Utara', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Detail faksi di Kanvas' });
  await expect(panel.getByText('Belum ditetapkan')).toBeVisible();
  await expect.poll(async () => {
    const canvas = await page.locator('.react-flow').boundingBox();
    const neighbor = await page.locator('.react-flow__node').filter({ hasText: 'Banteng Hitam' }).boundingBox();
    return neighbor!.x + neighbor!.width <= canvas!.x + canvas!.width;
  }).toBe(true);
  await expect(panel.getByRole('textbox', { name: 'Catatan relasi' })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Tetapkan status' }).click();
  await panel.getByRole('textbox', { name: 'Catatan relasi' }).fill('Kesepakatan resmi untuk menjaga perbatasan.');
  await panel.getByRole('button', { name: 'Simpan status' }).click();
  await expect(panel.getByText('Kesepakatan resmi untuk menjaga perbatasan.')).toBeVisible();
  await expect(panel.getByText('1× Musuh')).toBeVisible();
  await expect(edge).toHaveCSS('stroke-dasharray', 'none');
  await page.getByText('Filter hubungan', { exact: true }).click();
  await page.getByRole('button', { name: 'Kosongkan pilihan', exact: true }).click();
  await expect(edge).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Musuh', exact: true }).check();
  await expect(edge).toHaveCSS('stroke-dasharray', '5px, 5px');
  await expect(page.getByText('Musuh · 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tutup filter' }).click();
  await page.getByRole('button', { name: 'Musuh · 1', exact: true }).click();
  const members = panel.getByRole('group', { name: 'Relasi antar-anggota' });
  await expect(members).toBeFocused();
  await expect(members.getByRole('listitem').first()).toContainText('Musuh');
  const viewport = page.locator('.react-flow__viewport');
  const transform = await viewport.evaluate(element => getComputedStyle(element).transform);
  const amaraInRelation = members.getByRole('listitem').first().getByRole('button', { name: 'Ratu Amara', exact: true });
  await amaraInRelation.click();
  const preview = page.getByRole('dialog', { name: 'Ratu Amara' });
  await expect(preview.getByText('Penguasa kerajaan.')).toBeVisible();
  await preview.getByRole('button', { name: 'Kembali ke faksi' }).click();
  await expect(preview).toBeHidden();
  await expect(panel.getByRole('heading', { name: 'Benteng Utara' })).toBeVisible();
  await expect(amaraInRelation).toBeFocused();
  await expect(edge).toHaveCSS('stroke-dasharray', '5px, 5px');
  await expect(viewport).toHaveCSS('transform', transform);
  await page.locator('summary').filter({ hasText: 'Filter hubungan' }).click();
  await page.getByRole('button', { name: 'Relasi anggota', exact: true }).click();
  await expect(edge).toHaveCount(0);
  await expect(page.locator('.react-flow__node')).toHaveCount(2);
  await expect(panel.getByText('Kesepakatan resmi untuk menjaga perbatasan.')).toBeVisible();
  await page.getByRole('button', { name: 'Tampilkan semua' }).click();
  await page.getByRole('button', { name: 'Tutup filter' }).click();
  await page.getByRole('button', { name: 'Relasi anggota', exact: true }).click();
  await expect(edge).toHaveCSS('stroke-dasharray', 'none');
  await panel.getByRole('button', { name: 'Hapus deklarasi Sekutu' }).click();
  const confirm = page.getByRole('alertdialog');
  await confirm.getByRole('button', { name: 'Batal' }).click();
  await expect(edge).toHaveCSS('stroke-dasharray', 'none');
  await panel.getByRole('button', { name: 'Hapus deklarasi Sekutu' }).click();
  await confirm.getByRole('button', { name: 'Hapus', exact: true }).click();
  await expect(edge).toHaveCSS('stroke-dasharray', '5px, 5px');
  await expect(panel.getByText('Belum ditetapkan')).toBeVisible();
});

test('menemukan faksi dari alias dan memakai thumbnail Codex pada anggota serta lambang', async ({ page }) => {
  await openSample(page);
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    const common = { projectId: 1, category: 'other', description: '', aliases: [], tags: [] };
    await db.codex.bulkAdd([
      { ...common, id: 10, name: 'Banteng Hitam', factionTag: 'hitam', factionBoard: { x: 40, y: 40 } },
      { ...common, id: 11, name: 'Benteng Utara', aliases: ['Serigala Salju'], factionTag: 'utara', factionBoard: { x: 720, y: 180 } },
    ]);
    await db.codex.update(1, { tags: ['utara'] });
    await db.codex.update(2, { tags: ['utara'] });
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jSioAAAAASUVORK5CYII='), c => c.charCodeAt(0));
    const imageBlob = new Blob([bytes], { type: 'image/png' });
    await db.codexCovers.bulkAdd([1, 11].map(codexId => ({ projectId: 1, codexId, kind: 'thumbnail', imageBlob })));
  });
  const query = page.getByRole('searchbox', { name: 'Cari faksi di Daftar' });
  await query.fill('tidak ditemukan');
  await expect(page.getByRole('status').filter({ hasText: 'Tidak ada faksi yang cocok' })).toBeVisible();
  await query.fill(' sAlju ');
  const result = page.getByRole('button', { name: 'Benteng Utara 2 anggota' });
  await expect(result).toBeVisible();
  await expect(result.locator('img')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Banteng Hitam 0 anggota' })).toHaveCount(0);
  await query.press('Enter');
  const detail = page.getByRole('region', { name: 'Benteng Utara', exact: true });
  const amara = detail.getByRole('listitem').filter({ hasText: 'Ratu Amara' });
  await expect(amara.locator('img')).toBeVisible();
  await expect.poll(() => amara.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(detail.getByRole('listitem').filter({ hasText: 'Menara Surya' }).locator('img')).toHaveCount(0);
  await amara.locator('img').click();
  await expect(page.getByRole('dialog', { name: 'Ratu Amara' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(query).toHaveValue(' sAlju ');
  await expect(amara.getByRole('button', { name: 'Ratu Amara', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Kanvas', exact: true }).click();
  await page.locator('.react-flow__controls-zoomout').click();
  await page.getByRole('button', { name: 'Cari faksi', exact: true }).click();
  const input = page.getByRole('searchbox', { name: 'Nama atau alias faksi' });
  await input.fill('serigala');
  await input.press('Enter');
  const panel = page.getByRole('complementary', { name: 'Detail faksi di Kanvas' });
  await expect(panel.getByRole('heading', { name: 'Benteng Utara' })).toBeVisible();
  const node = page.locator('.react-flow__node').filter({ hasText: 'Benteng Utara' });
  await expect(node.locator('img')).toHaveCount(1);
  await expect.poll(async () => {
    const board = await page.locator('.react-flow').boundingBox();
    const card = await node.boundingBox();
    return Math.abs((card!.x + card!.width / 2) - (board!.x + board!.width / 2));
  }).toBeLessThan(4);
  await expect(panel.getByRole('listitem').filter({ hasText: 'Ratu Amara' }).locator('img')).toBeVisible();
  const position = await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    return (await db.codex.get(11))?.factionBoard;
  });
  expect(position).toEqual({ x: 720, y: 180 });
});

for (const viewport of ['desktop', 'ponsel'] as const) {
  test(`membuat dan mengisi faksi dari panel kosong di ${viewport}`, async ({ page }) => {
    if (viewport === 'ponsel') await page.setViewportSize({ width: 390, height: 720 });
    await openSample(page);
    if (viewport === 'ponsel') {
      const backdrop = page.locator('div.fixed.inset-0.z-40.backdrop-blur-sm');
      await backdrop.click({ position: { x: 370, y: 400 } });
      await expect(backdrop).toBeHidden();
    }
    await createButton(page).click();
    const create = page.getByRole('button', { name: 'Buat', exact: true });
    await expect(create).toBeDisabled();
    await nameInput(page).fill('Batal disimpan');
    await page.getByRole('button', { name: 'Batal', exact: true }).click();
    await expect(page.getByText('Belum ada faksi atau kelompok.')).toBeVisible();
    await createButton(page).click();
    await nameInput(page).fill('Kerajaan Merah');
    await create.click();
    await expect(addMembers(page)).toBeInViewport();
    await addMembers(page).click();
    const search = page.getByRole('searchbox', { name: 'Cari entri Codex' });
    await search.fill('amara');
    await page.getByRole('checkbox', { name: /Ratu Amara/ }).check();
    await search.fill('surya');
    await page.getByRole('checkbox', { name: /Menara Surya/ }).check();
    await page.getByRole('button', { name: 'Tambahkan (2)' }).click();
    await expect(page.getByRole('button', { name: 'Kerajaan Merah 2 anggota' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Kerajaan Merah 2 anggota' })).toBeVisible();
    if (viewport === 'ponsel') {
      await page.locator('div.fixed.inset-0.z-40.backdrop-blur-sm').click({ position: { x: 370, y: 400 } });
    }
    await page.getByRole('button', { name: 'Kanvas', exact: true }).click();
    if (viewport === 'ponsel') {
      await page.getByText('Filter hubungan', { exact: true }).click();
      const empty = page.getByText('Belum ada hubungan antar-faksi.', { exact: true });
      await expect(empty).toBeInViewport();
      await page.getByRole('button', { name: 'Tutup filter' }).click();
      await page.getByRole('button', { name: 'Cari faksi', exact: true }).click();
      const canvasSearch = page.getByRole('searchbox', { name: 'Nama atau alias faksi' });
      await canvasSearch.fill('Kerajaan');
      await canvasSearch.press('Enter');
    } else {
      await page.locator('.react-flow__node').getByRole('button', { name: 'Kerajaan Merah', exact: true }).click();
    }
    const panel = viewport === 'desktop'
      ? page.getByRole('complementary', { name: 'Detail faksi di Kanvas' })
      : page.getByRole('dialog', { name: 'Detail faksi' });
    await expect(panel).toBeVisible();
    await panel.getByRole('button', { name: 'Tambah anggota' }).click();
    await panel.getByRole('checkbox', { name: /Balai Penyihir Lokasi/ }).check();
    if (viewport === 'ponsel') {
      await page.setViewportSize({ width: 390, height: 420 });
      const member = panel.getByRole('button', { name: 'Ratu Amara', exact: true });
      await member.scrollIntoViewIfNeeded();
      const scroll = await panel.evaluate(dialog => dialog.scrollTop);
      expect(scroll).toBeGreaterThan(0);
      await member.click();
      const preview = page.getByRole('dialog', { name: 'Ratu Amara' });
      await expect(preview.getByText('Penguasa kerajaan.')).toBeVisible();
      await expect(panel).toBeHidden();
      await preview.getByRole('button', { name: 'Kembali ke faksi' }).click();
      await expect(panel).toBeVisible();
      await expect(panel.getByRole('checkbox', { name: /Balai Penyihir Lokasi/ })).toBeChecked();
      await expect(member).toBeFocused();
      await expect.poll(() => panel.evaluate(dialog => dialog.scrollTop)).toBe(scroll);
      await page.setViewportSize({ width: 390, height: 720 });
    }
    await panel.getByRole('button', { name: 'Tambahkan (1)' }).click();
    await expect(panel.getByText('3 anggota')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Kanvas', exact: true })).toHaveAttribute('aria-pressed', 'true');
    if (viewport === 'ponsel') {
      const bounds = await panel.boundingBox();
      expect(bounds!.width).toBe(390);
      expect(bounds!.y + bounds!.height).toBeCloseTo(720, 0);
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(page.getByRole('button', { name: 'Cari faksi', exact: true })).toBeFocused();
    }
    if (viewport === 'desktop') {
      const map = await page.locator('.react-flow__minimap').boundingBox();
      const detail = await panel.boundingBox();
      expect(map!.x + map!.width).toBeLessThan(detail!.x);
      await panel.getByRole('button', { name: 'Lihat detail Codex' }).click();
      await page.getByRole('dialog', { name: 'Kerajaan Merah' }).getByRole('button', { name: 'Buka di Codex' }).click();
      await page.getByRole('dialog').getByTitle('Ubah Entri', { exact: true }).click();
      await page.getByRole('textbox', { name: 'Nama Entri' }).fill('Kekaisaran Merah');
      await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
      await page.locator('article').filter({ hasText: 'Kekaisaran Merah' }).click();
      await page.getByRole('button', { name: 'Kelola anggota dan hubungan' }).click();
      await expect(page.getByRole('button', { name: 'Kekaisaran Merah 3 anggota' })).toBeVisible();
    }
  });
}

test('mengaktifkan entri senama dan mengosongkan pilihan saat berpindah faksi', async ({ page }) => {
  await openSample(page, true);
  await createButton(page).click();
  await nameInput(page).fill('  balai PENYIHIR ');
  await page.getByRole('button', { name: /Gunakan Balai Penyihir Lokasi/ }).click();
  await expect(page.getByRole('button', { name: 'Balai Penyihir 0 anggota' })).toBeVisible();
  await addMembers(page).click();
  await page.getByRole('checkbox', { name: /Menara Surya/ }).check();
  await page.getByRole('button', { name: 'Faksi A 1 anggota' }).click();
  await addMembers(page).click();
  await expect(page.getByRole('button', { name: 'Tambahkan (0)' })).toBeDisabled();
  await page.getByRole('button', { name: 'Lepas Ratu Amara dari Faksi A' }).click();
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation).toContainText('Faksi B');
  await confirmation.getByRole('button', { name: 'Batal' }).click();
  await expect(page.getByRole('button', { name: 'Faksi B 1 anggota' })).toBeVisible();
  await page.getByRole('button', { name: 'Lepas Ratu Amara dari Faksi A' }).click();
  await confirmation.getByRole('button', { name: 'Lanjutkan' }).click();
  await expect(page.getByRole('button', { name: 'Faksi B 0 anggota' })).toBeVisible();
});

test('mencoba ulang pembuatan setelah gagal dan melepas status dari Codex', async ({ page }) => {
  await openSample(page);
  await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    await db.codex.clear();
    let failOnce = true;
    db.codex.hook('creating', () => {
      if (!failOnce) return;
      failOnce = false;
      throw new Error('Galat simpan untuk pengujian');
    });
  });
  await createButton(page).click();
  await nameInput(page).fill('Kerajaan Merah');
  const create = page.getByRole('button', { name: 'Buat', exact: true });
  await create.click();
  await expect(page.getByRole('alert')).toContainText('Faksi belum tersimpan');
  await expect(nameInput(page)).toHaveValue('Kerajaan Merah');
  await create.dblclick();
  await expect(page.getByRole('button', { name: 'Kerajaan Merah 0 anggota' })).toHaveCount(1);
  await addMembers(page).click();
  await expect(page.getByText(/Belum ada entri Codex lain/)).toBeVisible();
  await page.getByRole('button', { name: 'Lihat detail Codex' }).click();
  await page.getByRole('dialog', { name: 'Kerajaan Merah' }).getByRole('button', { name: 'Buka di Codex' }).click();
  const detail = page.getByRole('dialog');
  await detail.getByRole('button', { name: 'Lepas status faksi' }).click();
  const confirm = page.getByRole('alertdialog');
  await confirm.getByRole('button', { name: 'Batal' }).click();
  await expect(detail.getByRole('button', { name: 'Kelola anggota dan hubungan' })).toBeVisible();
  await detail.getByRole('button', { name: 'Lepas status faksi' }).click();
  await confirm.getByRole('button', { name: 'Lepas status faksi' }).click();
  await expect(detail.getByRole('heading', { name: 'Kerajaan Merah' })).toBeVisible();
  await detail.getByRole('button', { name: 'Jadikan faksi' }).click();
  await expect(page.getByRole('button', { name: 'Kerajaan Merah 0 anggota' })).toHaveCount(1);
  const count = await page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: DbModule = await import(path);
    return db.codex.count();
  });
  expect(count).toBe(1);
});

test('formulir Codex yang terbuka di tab lain menjaga keanggotaan terbaru', async ({ page, context }) => {
  await openSample(page);
  await createButton(page).click();
  await nameInput(page).fill('Kerajaan Merah');
  await page.getByRole('button', { name: 'Buat', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Kerajaan Merah 0 anggota' })).toBeVisible();

  const factionTab = await context.newPage();
  await factionTab.goto('/');
  await expect(addMembers(factionTab)).toBeVisible();
  await page.getByRole('navigation', { name: 'Sub-navigasi Dunia & Lore' }).getByRole('button', { name: 'Codex', exact: true }).click();
  const amara = page.locator('article').filter({ hasText: 'Ratu Amara' });
  await amara.getByTitle('Ubah Entri').click();
  await page.getByRole('textbox', { name: 'Tag', exact: true }).fill('penguasa');
  await page.getByRole('textbox', { name: 'Nama Entri' }).fill('Ratu Amara Baru');
  await addMembers(factionTab).click();
  await factionTab.getByRole('checkbox', { name: /Ratu Amara/ }).check();
  await factionTab.getByRole('button', { name: 'Tambahkan (1)' }).click();
  await expect(factionTab.getByRole('button', { name: 'Kerajaan Merah 1 anggota' })).toBeVisible();

  await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
  await expect(factionTab.getByRole('button', { name: 'Ratu Amara Baru', exact: true })).toBeVisible();
  await amara.click();
  const detail = page.getByRole('dialog');
  await expect(detail.getByText('#penguasa')).toBeVisible();
  await detail.getByRole('button', { name: 'Kerajaan Merah', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Kerajaan Merah 1 anggota' })).toBeVisible();
});
