import { useState } from 'react';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { useToast } from '@/src/hooks/useToast';

interface DeleteRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  run: () => void | Promise<void>;
}

export function useDeleteConfirmation() {
  const { toast } = useToast();
  const [request, requestDelete] = useState<DeleteRequest | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirmDelete() {
    if (!request || busy) return;
    setBusy(true);
    try {
      await request.run();
      requestDelete(null);
    } catch {
      toast.error('Penghapusan gagal. Silakan coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  const deleteDialog = request && (
    <ConfirmDialog open busy={busy} title={request.title} message={request.message}
      confirmLabel={request.confirmLabel ?? 'Hapus'} onCancel={() => requestDelete(null)}
      onConfirm={() => void confirmDelete()} />
  );
  return { requestDelete, deleteDialog };
}
