import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { useToast } from '@/src/hooks/useToast';
import { deleteWorkshopSession } from '@/src/services/chatSessionOperations';

export function WorkshopDeleteButton({ projectId, sessionId, entryId, name }: {
  projectId: number;
  sessionId: number;
  entryId?: number;
  name: string;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const isDraft = entryId === undefined;
  const action = isDraft ? 'Hapus draf' : 'Hapus percakapan';

  const confirmDelete = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteWorkshopSession(projectId, sessionId, entryId);
      setOpen(false);
      toast.success(isDraft ? 'Draf dihapus.' : 'Percakapan dihapus.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Penghapusan gagal.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${action} ${name}`} title={action} aria-haspopup="dialog"
        className="mr-2 grid size-11 shrink-0 place-items-center self-center rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-700 dark:text-slate-300 dark:hover:bg-red-500/15 dark:hover:text-red-300">
        <Trash2 size={16} aria-hidden="true" />
      </button>
      {open && <ConfirmDialog open busy={busy} title={`${action}?`} confirmLabel={action}
        message={<><strong className="line-clamp-3 wrap-anywhere">{name}</strong><p className="mt-2">{isDraft
          ? 'Formulir draf dan percakapannya akan dihapus permanen.'
          : 'Topik percakapan yang dipilih akan dihapus permanen.'}</p></>}
        onCancel={() => setOpen(false)} onConfirm={() => void confirmDelete()} />}
    </>
  );
}
