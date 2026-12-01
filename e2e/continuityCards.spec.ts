import { expect, test } from '@playwright/test';

for (const width of [1280, 390]) {
  test(`kartu jeda membuka bab pembanding pada lebar ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.route('**/__seed_continuity', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_continuity');
    await page.evaluate(async () => {
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('aether_view_mode', 'continuity');
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.add({ id: 1, name: 'Keluarga Kael', description: '', createdAt: 1, lastOpened: 1 });
      await db.codex.add({ projectId: 1, name: 'Kael', aliases: ['Pak Guru'], category: 'character', tags: [], description: '' });
      const titles = ['Dermaga', 'Surat', 'Kabar', 'Pasar', 'Senja', 'Kepulangan'];
      const paragraphs = ['Pak Guru berlayar.', 'Ayah menulis.', 'Ayah menunggu.', 'Ayah bekerja.', 'Ayah berkemas.', 'Kael tiba.'];
      await db.chapters.bulkAdd(titles.map((title, order) => ({
        projectId: 1, order, title, content: '<p>' + paragraphs[order] + '</p>', lastModified: 1,
      })));
    });
    await page.goto('/');
    if (width < 768) await page.locator('div.fixed.inset-0.z-40.backdrop-blur-sm').click({ position: { x: 370, y: 400 } });
    await page.getByRole('button', { name: 'Pindai Kontinuitas' }).click();
    await expect(page.getByRole('heading', { name: 'Nama Kael tidak terdeteksi di Bab 2–5' })).toBeVisible();
    const first = page.getByRole('button', { name: 'Buka Bab 1 · Dermaga' });
    const help = page.getByText('Cara menggunakan', { exact: true });
    await help.click();
    await help.click();
    await expect(page.getByText('Baca panduan lengkap Kontinuitas')).toBeHidden();
    await help.click();
    await page.getByRole('button', { name: 'Baca panduan lengkap Kontinuitas' }).click();
    const topic = page.getByRole('button', { name: /^Peta Kontinuitas/, expanded: true });
    await expect(topic).toBeInViewport();
    await page.getByText('Apa bedanya “Sengaja” dan “Abaikan”?', { exact: true }).click();
    await expect(page.getByText(/Pilih “Sengaja” ketika kamu sudah memeriksa/)).toBeVisible();
    await topic.locator('..').getByRole('button', { name: 'Buka', exact: true }).click();
    const last = page.getByRole('button', { name: 'Buka Bab 6 · Kepulangan' });
    await expect(first).toBeVisible();
    await expect(last).toBeVisible();
    await (width < 768 ? first : last).click();
    await expect(page.locator('.tiptap[contenteditable="true"]')).toContainText(width < 768 ? 'Pak Guru berlayar.' : 'Kael tiba.');
  });
}
