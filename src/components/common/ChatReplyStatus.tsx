import type { ChatMessage } from '@/src/types';

const finishNotes = {
  complete: '',
  length: 'Jawaban mencapai batas panjang.',
  interrupted: 'Respons terputus. Teks yang sudah diterima tersimpan.',
  stopped: 'Jawaban dihentikan.',
  'provider-stop': 'Penyedia AI menghentikan jawaban.',
};

export function ChatReplyStatus({ message, disabled, onContinue }: {
  message: ChatMessage;
  disabled: boolean;
  onContinue: () => void;
}) {
  if (message.role !== 'model' || !message.finishStatus || message.finishStatus === 'complete') return null;
  const canContinue = message.finishStatus === 'length' || (message.finishStatus === 'interrupted' && !!message.content.trim());
  return (
    <>
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{finishNotes[message.finishStatus]}</p>
      {canContinue && (
        <button type="button" disabled={disabled} onClick={onContinue}
          className="mt-2 rounded-lg border px-3 py-1.5 text-xs font-semibold text-indigo-600 disabled:opacity-50 dark:text-indigo-300">
          Lanjutkan jawaban
        </button>
      )}
    </>
  );
}
