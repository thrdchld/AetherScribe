import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const manuscript = '<p>Naskah Moodboard tetap utuh.</p>';
const detailedCaption = [
  'Jubah perjalanan. Kainnya dijahit dari dua lapis wol biru yang melindungi Laras saat melewati jalan pegunungan. Benang yang lebih terang terlihat di tepi tudung dan di balik lengan.',
  'Di Bab 8, kancing tembaga diganti dengan tali karena Laras ingin menyembunyikan lambang istana. Catatan ini menjadi acuan warna dan bahan saat menulis adegan perjalanan berikutnya.',
].join('\n\n');

test.beforeEach(async ({ context, page, baseURL }) => {
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await context.addInitScript(() => {
    localStorage.setItem('ai_local_only', 'true');
    localStorage.setItem('aether_view_mode', 'codex');
  });
  await page.route('**/__moodboard', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/__moodboard');
  await page.evaluate(async content => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    await db.projects.add({ id: 1, name: 'Novel referensi', description: '', lastOpened: 1, createdAt: 1 });
    await db.chapters.add({ id: 1, projectId: 1, title: 'Bab 1', content, order: 0, lastModified: 1 });
    await db.codex.add({ id: 1, projectId: 1, name: 'Mira', description: 'Penjaga gerbang utara.', category: 'character', aliases: [], tags: [] });
  }, manuscript);
});

async function picture(page: Page, color: string, name: string, dimensions = { width: 256, height: 192 }) {
  const base64 = await page.evaluate(({ color, dimensions }) => {
    const canvas = document.createElement('canvas');
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#F4D883';
    ctx.fillRect(110, 55, 42, 88);
    return canvas.toDataURL('image/png').split(',')[1];
  }, { color, dimensions });
  return { name, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

async function openCodex(page: Page, width: number) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Kamus Data (Codex)' })).toBeVisible();
  if (width < 640) {
    const backdrop = page.locator('div.fixed.inset-0.z-40.backdrop-blur-sm');
    if (await backdrop.isVisible()) await backdrop.click({ position: { x: width - 15, y: 350 } });
  }
}

for (const width of [1280, 390]) {
  test(`Codex Moodboard can create, browse, replace and delete images at ${width}px`, async ({ page, context }, testInfo) => {
    await page.setViewportSize({ width, height: 790 });
    const red = await picture(page, '#9C3936', 'seragam.png', { width: 360, height: 1440 });
    const blue = await picture(page, '#314D79', 'jubah.png');
    await openCodex(page, width);
    await page.getByRole('button', { name: 'Buat entri manual', exact: true }).click();
    const form = page.locator('[data-codex-form]');
    await form.getByPlaceholder('misal: Kota Angin').fill('Laras');
    await form.getByPlaceholder(/Deskripsikan sejarah/).fill('Pengawal istana.');
    await form.getByText('Gambar referensi (opsional)').click();
    await form.getByLabel('Pilih gambar referensi').setInputFiles([red, blue]);
    await form.getByLabel('Keterangan seragam.png').fill('Lambang di bahu kiri.\n\nDipakai sampai Bab 8.');
    await form.getByLabel('Keterangan jubah.png').fill(detailedCaption);
    await form.getByRole('button', { name: 'Buat Entri', exact: true }).click();
    await page.getByRole('article').getByRole('heading', { name: 'Laras', exact: true }).click();
    const detail = page.getByRole('dialog', { name: 'Laras' });
    await expect(detail.getByRole('tab', { name: 'Deskripsi & Detail' })).toHaveAttribute('aria-selected', 'true');
    if (width >= 640) {
      await detail.getByRole('button', { name: 'Perluas', exact: true }).click();
      await expect.poll(async () => (await detail.boundingBox())!.width).toBeGreaterThan(1200);
      await expect(detail.getByRole('region', { name: 'Detail entri', exact: true })).toHaveCount(0);
      const description = (await detail.getByRole('region', { name: 'Teks deskripsi' }).boundingBox())!;
      const firstTab = (await detail.getByRole('tab', { name: 'Deskripsi & Detail' }).boundingBox())!;
      expect(description.width).toBeLessThan(680);
      expect(description.x).toBeCloseTo(firstTab.x, 0);
      const tabs = (await detail.getByRole('tablist', { name: 'Bagian entri Codex' }).boundingBox())!;
      expect(tabs.x).toBeGreaterThan(48);
      const screenshot = testInfo.outputPath('codex-deskripsi-diperluas.png');
      await detail.screenshot({ path: screenshot });
      await testInfo.attach('Deskripsi Codex diperluas', { path: screenshot, contentType: 'image/png' });
      await detail.getByRole('button', { name: 'Perkecil', exact: true }).click();
      await expect.poll(async () => (await detail.boundingBox())!.width).toBeLessThan(700);
    }
    await expect(detail.getByRole('button', { name: 'Buka gambar 1' })).toHaveCount(0);
    await detail.getByRole('tab', { name: 'Gambar (2)', exact: true }).click();
    await detail.getByRole('button', { name: 'Buka gambar 1' }).click();
    const portrait = detail.getByRole('img', { name: 'Gambar referensi 1' });
    await expect(portrait).toBeVisible();
    const contents = detail.getByRole('region', { name: 'Isi gambar dan keterangan' });
    const area = detail.getByRole('group', { name: 'Area gambar' });
    const shortCaption = contents.getByText(/Dipakai sampai Bab 8/);
    await expect.poll(() => contents.evaluate(element => element.scrollHeight - element.clientHeight)).toBeGreaterThan(600);
    const imageLayout = await portrait.evaluate(image => {
      const { x, width, height } = image.getBoundingClientRect();
      const frame = image.parentElement!.getBoundingClientRect();
      return { ratio: height / width, centerOffset: Math.abs(x + width / 2 - (frame.x + frame.width / 2)) };
    });
    expect(imageLayout.ratio).toBeCloseTo(4);
    expect(imageLayout.centerOffset).toBeLessThan(2);
    await contents.hover();
    await page.mouse.wheel(0, 2000);
    await expect(detail.getByText(/Dipakai sampai Bab 8/)).toBeInViewport();
    await contents.press('Home');
    await expect.poll(() => contents.evaluate(element => element.scrollTop)).toBe(0);
    await expect(detail.getByText(/Dipakai sampai Bab 8/)).toBeVisible();
    const before = (await detail.boundingBox())!.width;
    if (width >= 640) {
      await detail.getByRole('button', { name: 'Perluas', exact: true }).click();
      await expect.poll(async () => (await detail.boundingBox())!.width).toBeGreaterThan(before + 200);
      const frame = (await area.boundingBox())!;
      const caption = (await shortCaption.boundingBox())!;
      expect(caption.y - (frame.y + frame.height)).toBeGreaterThanOrEqual(0);
      expect(caption.y - (frame.y + frame.height)).toBeLessThan(18);
      expect(caption.x + caption.width / 2).toBeCloseTo(width / 2, 0);
      await detail.getByRole('button', { name: 'Perbesar gambar' }).click();
      const screenshot = testInfo.outputPath('codex-gambar-diperluas.png');
      await detail.screenshot({ path: screenshot });
      await testInfo.attach('Gambar Codex diperluas', { path: screenshot, contentType: 'image/png' });
      await detail.getByRole('button', { name: 'Perkecil', exact: true }).click();
      await expect.poll(async () => (await detail.boundingBox())!.width).toBeLessThan(before + 10);
      await expect(detail.getByLabel('Persentase zoom')).toHaveText('125%');
      await detail.getByRole('button', { name: 'Perkecil gambar' }).click();
    } else {
      expect(before).toBeGreaterThan(width - 5);
      await expect(detail.getByRole('button', { name: 'Perluas', exact: true })).toBeHidden();
    }
    const zoomIn = detail.getByRole('button', { name: 'Perbesar gambar' });
    const zoomOut = detail.getByRole('button', { name: 'Perkecil gambar' });
    const zoomPercent = detail.getByLabel('Persentase zoom');
    const initialWidth = (await portrait.boundingBox())!.width;
    await zoomIn.click();
    await expect(zoomPercent).toHaveText('125%');
    await expect.poll(async () => (await portrait.boundingBox())!.width).toBeGreaterThan(initialWidth);
    await zoomOut.click();
    await expect(zoomPercent).toHaveText('100%');
    for (let step = 0; step < 4; step++) await zoomIn.click();
    await expect(zoomPercent).toHaveText('200%');
    await expect.poll(() => area.evaluate(element => element.scrollWidth - element.clientWidth)).toBeGreaterThan(50);
    await area.evaluate(element => { element.scrollLeft = element.scrollWidth; });
    await expect.poll(() => area.evaluate(element => element.scrollLeft)).toBeGreaterThan(50);
    const fit = detail.getByRole('button', { name: 'Pas ke layar' });
    await fit.click();
    await expect(fit).toHaveAttribute('aria-pressed', 'true');
    await expect(portrait).toBeInViewport({ ratio: 0.99 });
    await expect.poll(() => area.evaluate(element => element.scrollLeft)).toBe(0);
    await detail.getByRole('button', { name: 'Gambar berikutnya' }).click();
    await expect(zoomPercent).toHaveText('100%');
    const longCaption = contents.getByText(/^Jubah perjalanan\./);
    await expect(longCaption).toBeVisible();
    await expect.poll(async () => (await longCaption.boundingBox())!.y - ((await area.boundingBox())!.y + (await area.boundingBox())!.height))
      .toBeGreaterThanOrEqual(0);
    if (width >= 640) {
      await detail.getByRole('button', { name: 'Perluas', exact: true }).click();
      await expect.poll(async () => (await longCaption.boundingBox())!.x - ((await area.boundingBox())!.x + (await area.boundingBox())!.width))
        .toBeGreaterThan(16);
      expect((await longCaption.boundingBox())!.width).toBeLessThan(360);
      const screenshot = testInfo.outputPath('codex-keterangan-panjang.png');
      await detail.screenshot({ path: screenshot });
      await testInfo.attach('Keterangan panjang di samping gambar', { path: screenshot, contentType: 'image/png' });
      await detail.getByRole('button', { name: 'Perkecil', exact: true }).click();
    }
    await detail.getByRole('button', { name: 'Edit gambar' }).click();
    await detail.getByRole('textbox', { name: 'Keterangan gambar' }).fill('Jubah setelah pengasingan.');
    await detail.getByLabel('Ganti file gambar').setInputFiles(red);
    await detail.getByRole('button', { name: 'Simpan perubahan gambar' }).click();
    await expect(contents.getByText('Jubah setelah pengasingan.', { exact: true })).toBeVisible();
    await detail.getByRole('button', { name: 'Hapus gambar', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Hapus gambar', exact: true }).click();
    await expect(detail.getByRole('tab', { name: 'Gambar (1)', exact: true })).toBeVisible();
    await detail.getByRole('button', { name: 'Tambah gambar' }).click();
    await detail.getByLabel('Pilih gambar referensi').setInputFiles(blue);
    await detail.getByLabel('Keterangan jubah.png').fill('Referensi baru dari tab.');
    await detail.getByRole('button', { name: 'Simpan gambar', exact: true }).click();
    await expect(detail.getByRole('tab', { name: 'Gambar (2)', exact: true })).toBeVisible();
    await detail.getByRole('button', { name: 'Tambah gambar' }).click();
    await detail.getByLabel('Pilih gambar referensi').setInputFiles(red);
    await expect(detail.getByLabel('Keterangan seragam.png')).toBeVisible();
    await detail.getByRole('button', { name: 'Batal', exact: true }).click();
    await expect(detail.getByRole('tab', { name: 'Gambar (2)', exact: true })).toBeVisible();
    await openCodex(page, width);
    await context.setOffline(true);
    await page.getByRole('article').getByRole('heading', { name: 'Laras', exact: true }).click();
    await detail.getByRole('tab', { name: 'Gambar (2)', exact: true }).click();
    await detail.getByRole('button', { name: 'Buka gambar 2' }).click();
    await expect(detail.getByRole('region', { name: 'Pratinjau gambar' }).getByText('Referensi baru dari tab.', { exact: true })).toBeVisible();
    await expect(detail.getByRole('img', { name: 'Gambar referensi 2' })).toBeVisible();
  });
}

test('a 1,000-image archive exceeds the legacy cap and round-trips in browser IndexedDB', async ({ page }) => {
  test.setTimeout(90_000);
  const result = await page.evaluate(async () => {
    const dbPath = '/src/db.ts';
    const opsPath = '/src/services/moodboardOperations.ts';
    const servicePath = '/src/services/backupService.ts';
    const moodboardPath = '/src/lib/moodboard.ts';
    const ioPath = '/src/lib/backupIO.ts';
    const { db }: typeof import('../src/db') = await import(dbPath);
    const { addMoodboardImages }: typeof import('../src/services/moodboardOperations') = await import(opsPath);
    const { backupService }: typeof import('../src/services/backupService') = await import(servicePath);
    const { moodboardHash }: typeof import('../src/lib/moodboard') = await import(moodboardPath);
    const { readBackupFile }: typeof import('../src/lib/backupIO') = await import(ioPath);
    const binary = Uint8Array.from(atob('UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoIAAgAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA='), char => char.charCodeAt(0));
    const thumbnailBlob = new Blob([binary], { type: 'image/webp' });
    const thumbnail = { hash: await moodboardHash(thumbnailBlob), blob: thumbnailBlob };
    // A legal opaque RIFF chunk varies the bytes of each otherwise identical image.
    const payload = new Uint8Array(248 * 1024);
    const expanded = new Uint8Array(binary.length + 8);
    expanded.set(binary);
    expanded.set(new TextEncoder().encode('JUNK'), binary.length);
    const sizes = new DataView(expanded.buffer);
    sizes.setUint32(4, expanded.length + payload.length - 8, true);
    sizes.setUint32(binary.length + 4, payload.length, true);
    const drafts: import('../src/lib/moodboard').MoodboardDraft[] = [];
    for (let index = 0; index < 1000; index++) {
      new DataView(payload.buffer).setUint32(0, index, true);
      const blob = new Blob([expanded, payload], { type: 'image/webp' });
      drafts.push({ caption: `Gambar ${index + 1}\n\nCatatan uji.`, image: { hash: await moodboardHash(blob), blob }, thumbnail });
    }
    const tick = () => performance.now();
    const start = tick();
    await addMoodboardImages(1, drafts);
    const saveMs = Math.round(tick() - start);
    const exportStart = tick();
    const project = await backupService.prepareBackupDownload(await backupService.collectProjectData(1));
    const full = await backupService.prepareBackupDownload(await backupService.collectAllData());
    const exportMs = Math.round(tick() - exportStart);
    const importStart = tick();
    const { projectId } = await backupService.importProjectData(await readBackupFile(project.blob));
    const importMs = Math.round(tick() - importStart);
    const copy = await db.moodboardImages.where('projectId').equals(projectId).sortBy('position');
    const copiedCodex = (await db.codex.where('projectId').equals(projectId).first())?.id;
    const restoreStart = tick();
    await backupService.restoreData(await readBackupFile(full.blob));
    const restoreMs = Math.round(tick() - restoreStart);
    const restored = await db.moodboardImages.where('codexId').equals(1).sortBy('position');
    const matches = (rows: typeof restored, owner?: number) => rows.length === drafts.length && rows.every((image, index) =>
      image.codexId === owner && image.position === index && image.caption === drafts[index].caption &&
      image.imageHash === drafts[index].image.hash && image.thumbnailHash === thumbnail.hash);
    return {
      projectBytes: project.blob.size, fullBytes: full.blob.size, saveMs, exportMs, importMs, restoreMs,
      copyOk: copiedCodex !== 1 && matches(copy, copiedCodex),
      restoredOk: matches(restored, 1) && await db.moodboardAssets.count() === drafts.length + 1,
      chapter: (await db.chapters.get(1))?.content,
    };
  });
  console.log('Moodboard IndexedDB', result);
  expect(result.projectBytes).toBeGreaterThan(64 * 1024 ** 2);
  expect(result.fullBytes).toBeGreaterThan(64 * 1024 ** 2);
  expect(result.copyOk && result.restoredOk).toBe(true);
  expect(result.chapter).toBe(manuscript);
  await openCodex(page, 1280);
  await page.getByRole('article').getByRole('heading', { name: 'Mira', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Mira' });
  await dialog.getByRole('tab', { name: 'Gambar (1000)', exact: true }).click();
  const grid = dialog.getByRole('region', { name: 'Kisi gambar referensi' });
  await expect(grid.getByRole('button', { name: 'Buka gambar 1', exact: true })).toBeVisible();
  expect(await grid.getByRole('button').count()).toBeLessThan(50);
  await grid.evaluate(node => { node.scrollTop = node.scrollHeight; });
  const last = grid.getByRole('button', { name: 'Buka gambar 1000', exact: true });
  await last.click();
  await expect(dialog.getByRole('region', { name: 'Pratinjau gambar' })).toContainText('Catatan uji.');
  await expect(dialog.getByRole('img', { name: 'Gambar referensi 1000' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Kembali ke galeri' }).click();
  await expect(last).toBeInViewport();
});

test('settings downloads and accepts Moodboard workspace and project archives', async ({ page }) => {
  await openCodex(page, 1280);
  await page.getByRole('article').getByRole('heading', { name: 'Mira', exact: true }).click();
  const detail = page.getByRole('dialog', { name: 'Mira' });
  await detail.getByRole('tab', { name: 'Gambar', exact: true }).click();
  await expect(detail.getByText('Belum ada gambar referensi.')).toBeVisible();
  await detail.getByRole('button', { name: 'Tambah gambar' }).click();
  await detail.getByLabel('Pilih gambar referensi').setInputFiles(await picture(page, '#9C3936', 'arsip.png'));
  await detail.getByLabel('Keterangan arsip.png').fill('Referensi cadangan.');
  await detail.getByRole('button', { name: 'Simpan gambar', exact: true }).click();
  await expect(detail.getByRole('tab', { name: 'Gambar (1)', exact: true })).toBeVisible();
  await detail.getByRole('button', { name: 'Tutup', exact: true }).click();
  await page.getByRole('button', { name: 'Pengaturan Aplikasi', exact: true }).click();
  await page.getByRole('button', { name: 'Data & Cadangan' }).click();
  async function download(label: string) {
    const waiting = page.waitForEvent('download');
    await page.getByRole('button', { name: label, exact: true }).click();
    const file = await waiting;
    expect(file.suggestedFilename()).toMatch(/\.aetherscribe$/);
    return { name: file.suggestedFilename(), mimeType: 'application/octet-stream', buffer: await readFile((await file.path())!) };
  }
  async function upload(label: string, file: Awaited<ReturnType<typeof download>>) {
    const waiting = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: label, exact: true }).click();
    await (await waiting).setFiles(file);
  }
  const full = await download('Unduh cadangan ruang kerja');
  const project = await download('Ekspor Novel Ini');
  await upload('Impor satu novel sebagai proyek baru', project);
  await page.getByRole('alertdialog', { name: 'Impor sebagai proyek baru?' }).getByRole('button', { name: 'Ya, impor' }).click();
  await expect.poll(() => page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    return (await db.moodboardImages.toArray()).map(row => row.caption);
  })).toEqual(['Referensi cadangan.', 'Referensi cadangan.']);
  await expect(page.getByRole('button', { name: 'Novel referensi (impor)', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Pengaturan Aplikasi', exact: true }).click();
  await page.getByRole('button', { name: 'Data & Cadangan' }).click();
  await upload('Pulihkan seluruh ruang kerja', full);
  await page.getByRole('alertdialog', { name: 'Timpa semua data?' }).getByRole('button', { name: 'Ya, pulihkan' }).click();
  await expect.poll(() => page.evaluate(async () => {
    const path = '/src/db.ts';
    const { db }: typeof import('../src/db') = await import(path);
    return (await db.moodboardImages.toArray()).map(row => row.caption);
  })).toEqual(['Referensi cadangan.']);
});
