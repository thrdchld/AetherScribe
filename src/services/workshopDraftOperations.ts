import { db } from '@/src/db';
import { sameQueryResult } from '@/src/lib/queryEquality';
import { workshopEntryKey } from '@/src/lib/workshopReference';
import { addCodexEntry } from '@/src/services/codexOperations';
import { readWorkshopSession } from '@/src/services/chatSessionOperations';
import type { ChatSession, WorkshopDraft } from '@/src/types';

export function hasWorkshopDraft(draft: WorkshopDraft | undefined): boolean {
  return !!draft && !!(draft.name.trim() || draft.description.trim() ||
    (draft.category && draft.category !== 'character') || draft.aliases.length || draft.tags.length);
}

export function saveWorkshopDraft(projectId: number, sessionId: number, form: WorkshopDraft, autoFill: boolean) {
  const workshopDraft = hasWorkshopDraft(form) ? form : undefined;
  return db.transaction('rw', db.chatSessions, async () => {
    const session = await readWorkshopSession(projectId, sessionId, undefined);
    if (!sameQueryResult(session.workshopDraft, workshopDraft) || (session.workshopAutoFill ?? true) !== autoFill) {
      await db.chatSessions.update(sessionId, { workshopDraft, workshopAutoFill: autoFill, lastMessageAt: Date.now() });
    }
  });
}

export function getPublishedWorkshopAutoFill(session: ChatSession): boolean | undefined {
  if (session.workshopAutoFill !== undefined) return session.workshopAutoFill;
  // Versi lama menghapus setelan saat publikasi. Pesan pembuka atau kutipan asal
  // masih bisa menunjukkan sesi pembuatan, tetapi pilihan sebelumnya sudah hilang.
  const welcome = session.messages.find(message => message.isWelcome)?.content;
  if (session.workshopSourceQuote || welcome?.startsWith('Mari rancang entri Codex baru lewat diskusi.') ||
      (welcome?.startsWith('Mari kita kembangkan **') && welcome.includes('** untuk Kamus Data.'))) return false;
  return undefined;
}

export function savePublishedWorkshopAutoFill(projectId: number, sessionId: number, entryId: number, autoFill: boolean) {
  return db.transaction('rw', db.chatSessions, async () => {
    const session = await readWorkshopSession(projectId, sessionId, entryId);
    if (getPublishedWorkshopAutoFill(session) === undefined) throw new Error('Percakapan ini memakai penyuntingan manual.');
    if (session.workshopAutoFill !== autoFill) await db.chatSessions.update(sessionId, { workshopAutoFill: autoFill });
  });
}

export function publishWorkshopDraft(projectId: number, sessionId: number, form: WorkshopDraft, autoFill: boolean) {
  return db.transaction('rw', [db.projects, db.codex, db.chatSessions], async () => {
    await readWorkshopSession(projectId, sessionId, undefined);
    const name = form.name.trim();
    const description = form.description.trim();
    if (!name || !description) throw new Error('Isi nama dan deskripsi entri sebelum menyimpan.');
    const entryId = await addCodexEntry({ ...form, projectId, name, description });
    await db.chatSessions.update(sessionId, {
      workshopKey: workshopEntryKey(entryId),
      workshopDraft: undefined,
      workshopAutoFill: autoFill,
      title: `Lokakarya: ${name}`,
      lastMessageAt: Date.now(),
    });
    return entryId;
  });
}
