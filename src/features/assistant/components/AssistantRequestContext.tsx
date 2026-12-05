import { useState, type ReactNode } from 'react';
import type { ChatRequestSnapshot, ChatSentContext } from '@/src/types';

function ContextSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="min-w-0 rounded-md border border-current/20 px-2 py-1">
      <summary className="cursor-pointer break-words font-medium">{label}</summary>
      {children}
    </details>
  );
}

function SourceText({ children }: { children: string }) {
  return <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-words font-sans">{children}</pre>;
}

export function AssistantRequestContext({ sent, snapshot, continuation = false, manuscriptAction, chapterReferenceAction }: {
  sent: ChatSentContext;
  snapshot?: ChatRequestSnapshot;
  continuation?: boolean;
  manuscriptAction?: (text: string) => ReactNode;
  chapterReferenceAction?: (chapterId: number, text: string) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const manuscript = sent.manuscript ?? snapshot?.chapterContext;
  const expandedMessage = sent.message ?? snapshot?.message;
  const chapterReferences = snapshot?.chapterReferences ?? [];
  return (
    <details onToggle={event => setOpen(event.currentTarget.open)} className="mt-2 min-w-0 border-t border-current/20 pt-2 text-xs">
      <summary className="cursor-pointer font-semibold">
        {continuation ? 'Konteks sambungan terakhir' : 'Konteks permintaan'}
      </summary>
      {open && <div className="mt-2 space-y-1.5 font-normal">
        <p className="break-words">{sent.provider} · {sent.model}</p>
        <p>Rincian ini mencatat bahan yang dikirim aplikasi. Rujukan di jawaban menunjukkan bukti yang disebut AI.</p>
        {manuscript && (
          <ContextSection label={`Naskah · ${snapshot?.chapterTitle || 'Cuplikan bab'}`}>
            <SourceText>{manuscript}</SourceText>
            {manuscriptAction?.(manuscript)}
          </ContextSection>
        )}
        {!manuscript && !chapterReferences.some(reference => reference.text) && <p>Tidak ada cuplikan atau ringkasan bab yang dikirim.</p>}
        {chapterReferences.map(({ title, chapterId, text, status }, index) => text ? (
          <ContextSection key={index} label={`Naskah · ${title}`}>
            {status === 'truncated' && <p className="mt-1">Cuplikan dipotong agar muat dalam batas konteks.</p>}
            <SourceText>{text}</SourceText>
            {chapterId !== undefined && chapterReferenceAction?.(chapterId, text)}
          </ContextSection>
        ) : (
          <p key={index} className="break-words">
            {title} · {status === 'limit' ? 'Melebihi batas lampiran' : status === 'empty' ? 'Tidak ada teks untuk dilampirkan' : 'Bab tidak tersedia'}
          </p>
        ))}
        {!continuation && expandedMessage && (
          <ContextSection label={snapshot?.loreNames?.length ? `Pertanyaan dan lampiran · ${snapshot.loreNames.join(', ')}` : 'Pertanyaan dengan rujukan yang diperluas'}>
            <SourceText>{expandedMessage}</SourceText>
          </ContextSection>
        )}
        {sent.codex && <ContextSection label="Codex"><SourceText>{sent.codex}</SourceText></ContextSection>}
        {sent.bible && <ContextSection label="Buku Cerita"><SourceText>{sent.bible}</SourceText></ContextSection>}
        {sent.relationship && <ContextSection label="Relasi"><SourceText>{sent.relationship}</SourceText></ContextSection>}
        {snapshot?.timelineContext && <ContextSection label="Linimasa"><SourceText>{snapshot.timelineContext}</SourceText></ContextSection>}
        {!!sent.history.length && (
          <ContextSection label={`Percakapan · ${sent.history.length} pesan`}>
            <div className="mt-2 max-h-60 space-y-2 overflow-auto">
              {sent.history.map((item, index) => (
                <div key={index}>
                  <p className="font-medium">{item.role === 'user' ? 'Anda' : 'Asisten'}</p>
                  <p className="whitespace-pre-wrap break-words">{item.text}</p>
                </div>
              ))}
            </div>
          </ContextSection>
        )}
      </div>}
    </details>
  );
}
