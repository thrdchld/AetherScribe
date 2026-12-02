import { expect, test } from '@playwright/test';

for (const width of [1280, 390]) {
  test(`Cek AI membedakan kutipan yang cocok dan dugaan pada lebar ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.route('**/__seed_consistency', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto('/__seed_consistency');
    await page.evaluate(async () => {
      localStorage.setItem('ai_local_only', 'true');
      localStorage.setItem('ai_provider', 'ollama');
      localStorage.setItem('aether_view_mode', 'consistency');
      const path = '/src/db.ts';
      const { db }: typeof import('../src/db') = await import(path);
      await db.projects.add({ id: 1, name: 'Cedera Raka', description: '', createdAt: 1, lastOpened: 1 });
      await db.bible.bulkAdd([
        { projectId: 1, key: 'Isyarat pelabuhan', instruction: 'Dua dentang mengizinkan perahu berangkat.' },
        { projectId: 1, key: '__GENRES__', instruction: '[]' },
      ]);
      await db.codex.add({ projectId: 1, name: 'Raka', category: 'character', tags: [], aliases: [], description: 'Tangan kanan Raka pernah terluka.' });
      await db.chapters.add({ projectId: 1, order: 0, title: 'Surat', content: '<p>Raka menggenggam pena. ' + 'Raka menulis surat. '.repeat(2500) + 'Ia keluar rumah.</p>', lastModified: 1 });
    });
    await page.route('**/api/ai/ollama-models', route => route.fulfill({ json: { models: [] } }));
    await page.route('**/api/ai/proxy', route => {
      const response = [
        { quote: 'Raka menggenggam pena.', sourceKind: 'codex', sourceQuote: 'Tangan kanan Raka pernah terluka.', explanation: 'Periksa waktu cedera.', reviewQuestion: 'Apakah Raka sudah pulih?' },
        { quote: 'Ia keluar rumah.', sourceKind: 'timeline', sourceQuote: 'Ia pergi ke klinik.', explanation: 'Periksa lokasinya.' },
      ];
      return route.fulfill({ json: { choices: [{ message: { content: JSON.stringify(response) } }] } });
    });
    await page.goto('/');
    if (width < 768) await page.locator('div.fixed.inset-0.z-40.backdrop-blur-sm').click({ position: { x: 370, y: 400 } });
    if (width < 768) {
      await page.getByRole('button', { name: 'Beberapa bab', exact: true }).click();
      await page.getByRole('checkbox', { name: /Surat/ }).check();
    }
    await expect(page.getByText(/48.000 karakter pertama dari/)).toBeVisible();
    await page.getByText('Lihat isi sumber pembanding', { exact: true }).click();
    await expect(page.locator('dd').filter({ hasText: 'Tangan kanan Raka pernah terluka.' })).toBeVisible();
    await expect(page.getByText(/mencakup 1 entri Codex, 1 isian Buku Cerita/)).toBeVisible();
    await page.getByRole('button', { name: 'Lihat di Buku Cerita' }).click();
    const section = page.getByRole('region', { name: 'Aturan tambahan' });
    await expect(section.getByText('Dua dentang mengizinkan perahu berangkat.')).toBeVisible();
    await section.getByRole('button', { name: 'Ubah aturan' }).click();
    await section.getByRole('textbox', { name: 'Isyarat pelabuhan' }).fill('Tiga dentang menutup pelabuhan.');
    await section.getByRole('button', { name: 'Simpan aturan' }).click();
    await page.getByRole('button', { name: 'Kembali ke Cek AI' }).click();
    await expect(page.locator('dd').filter({ hasText: 'Isyarat pelabuhan: Tiga dentang menutup pelabuhan.' })).toBeVisible();
    await page.getByRole('button', { name: 'Lihat di Buku Cerita' }).click();
    await section.getByRole('button', { name: 'Ubah aturan' }).click();
    await section.getByRole('textbox', { name: 'Isyarat pelabuhan' }).fill('   ');
    await section.getByRole('button', { name: 'Simpan aturan' }).click();
    await expect(section).toHaveCount(0);
    await page.getByRole('button', { name: 'Kembali ke Cek AI' }).click();
    await expect(page.getByText(/mencakup 1 entri Codex, 0 isian Buku Cerita/)).toBeVisible();
    await page.getByText('Lihat isi sumber pembanding', { exact: true }).click();
    await page.getByRole('button', { name: width < 768 ? 'Periksa 1 bab' : 'Periksa Konsistensi' }).click();
    await expect(page.getByText('Pembanding ditemukan di Codex · Raka')).toBeVisible();
    await expect(page.getByText('Sumber pembanding belum terverifikasi.')).toBeVisible();
    await expect(page.getByText('Kutipan AI belum cocok dengan teks yang diperiksa')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Buka di editor' })).toHaveCount(1);
    await page.getByText('Cara menggunakan', { exact: true }).click();
    await page.getByRole('button', { name: 'Baca panduan lengkap Cek AI' }).click();
    const topic = page.getByRole('button', { name: /^Cek AI/, expanded: true });
    await expect(topic).toBeInViewport();
    await topic.locator('..').getByRole('button', { name: 'Buka', exact: true }).click();
    await expect(page.getByText('Apakah Raka sudah pulih?', { exact: false })).toBeVisible();
  });
}
