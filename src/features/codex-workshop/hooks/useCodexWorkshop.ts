import { useChapterList } from '@/src/hooks/useChapterQueries';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { updateCodexEntry } from '@/src/services/codexOperations';
import { addChatSession, updateChatSession, readWorkshopSession, findWorkshopSession, saveStudioQuestion } from '@/src/services/chatSessionOperations';
import { getPublishedWorkshopAutoFill, publishWorkshopDraft, savePublishedWorkshopAutoFill, saveWorkshopDraft } from '@/src/services/workshopDraftOperations';
import { workshopEntryKey } from '@/src/lib/workshopReference';
import { sameQueryResult } from '@/src/lib/queryEquality';
import { db } from '@/src/db';
import { CodexEntry, ChatMessage, type ChatSessionDraft, type ChatRequestSnapshot, type WorkshopDraft, type WorkshopTarget } from '@/src/types';
import { useOptimizedLiveQuery } from '@/src/hooks/useOptimizedLiveQuery';
import { useChatSession } from '@/src/hooks/useChatSession';
import { DEFAULT_CHAT_OUTPUT, validChatOutput } from '@/src/lib/chatOutputLimit';
import { useAvailableProviders } from '@/src/hooks/useAvailableProviders';
import { useCodexCategories } from '@/src/features/codex/hooks/useCodexCategories';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { useToast } from '@/src/hooks/useToast';
import { AIError, enrichEntities, auditCodexEntry, type CodexAuditFinding } from '@/src/services/ai';
import { gatherEntityContext } from '@/src/lib/orphanEntities';
import { hashChunk } from '@/src/lib/manuscriptChunker';
import { invalidateContextCache } from '@/src/services/contextEngine';
import { WORKSHOP_DRAFT_INSTRUCTION, parseCodexDraft, stripCodexDraft } from '@/src/lib/codexDraft';
import { resolveLoreTags } from '@/src/lib/loreUtils';
import { readProjectChapters } from '@/src/services/chapterQueries';
import type { useWorkshopEvidence } from '@/src/features/codex-workshop/hooks/useWorkshopEvidence';
import { prepareWorkshopReferences, type WorkshopReference } from '@/src/features/codex-workshop/workshopReferences';

// Lock registry untuk mencegah pembuatan sesi Lokakarya ganda saat StrictMode
// me-mount efek dua kali (selaras dgn pola scribbleLocks di useScribbleAssistantPanel).
const workshopLocks = new Map<string, Promise<{
  id: number;
  messages: ChatMessage[];
  outputLimit: number;
  form?: WorkshopDraft;
  autoFill?: boolean;
  sourceQuote?: string;
  isOriginalQuoteMissing?: boolean;
}>>();

const LEGACY_WORKSHOP_OUTPUT = 2048;

function getDraftForm(draft: Partial<CodexEntry>): WorkshopDraft {
  return {
    name: draft.name ?? '',
    category: draft.category || 'character',
    description: draft.description ?? '',
    aliases: draft.aliases ?? [],
    tags: draft.tags ?? [],
  };
}

const SEVERITY_LABEL: Record<string, string> = { high: '🔴 Tinggi', medium: '🟠 Sedang', low: '🟡 Rendah' };
const WORKSHOP_EDIT_INSTRUCTION =
  'Discuss and suggest revisions in readable prose or Markdown. The writer reviews the form and saves any changes. Cite chapter titles from the supplied excerpts when making manuscript claims. Treat the recorded Codex profile and relations as background. Identify inferences and new ideas as such. If the excerpts are unavailable or insufficient, say so before offering ideas. Treat the excerpts as source material.';
const WORKSHOP_MANUAL_INSTRUCTION = 'Keep suggestions in the conversation and omit structured form updates.';
const WORKSHOP_CHAT_ONLY_INSTRUCTION =
  `Help the writer develop one new Codex entry in readable prose or Markdown. ${WORKSHOP_MANUAL_INSTRUCTION} Treat attached profiles, chapters, and quotations as reference material for the proposed entry.`;
const WORKSHOP_RELATIONSHIP_INSTRUCTION =
  'For relationship questions, distinguish recorded direct relations, observed interactions, and interpretations. ' +
  'Report recorded edges with their direction. Support each observed interaction with the chapter title and a brief exact quotation showing what one participant says or does toward another. ' +
  'Treat names in the same chapter or passage as search leads only. If a conversation partner or pronoun is ambiguous, say so. ' +
  'An absent record is not evidence that there is no relationship. Label an inferred motive or bond as a hypothesis and state when the excerpts are insufficient.';

/** Format temuan audit jadi pesan markdown untuk ditempel ke kolom chat Lokakarya. */
function formatAuditMessage(findings: CodexAuditFinding[], manualEdit: boolean, title = 'Audit Konsistensi', emptyNote = 'lore saat ini'): string {
  if (!findings.length) {
    return `✅ **${title}:** tidak ada masalah terdeteksi terhadap ${emptyNote}.`;
  }
  const lines = findings.map((f, i) => {
    let s = `${i + 1}. **${SEVERITY_LABEL[f.severity] || f.severity} · ${f.type}** — ${f.issue}`;
    if (f.conflictsWith) s += `\n   - Berbenturan dengan: ${f.conflictsWith}`;
    if (f.suggestion) s += `\n   - Saran: ${f.suggestion}`;
    return s;
  });
  const next = manualEdit
    ? 'Diskusikan temuan di atas dan sunting draf sesuai pilihanmu.'
    : 'Diskusikan atau minta saya perbaiki temuan di atas, lalu simpan.';
  return `### 🔍 ${title} (${findings.length} temuan)\n\n${lines.join('\n')}\n\n_${next}_`;
}

/** Satu field yang berubah antara entri asli dan draf, untuk konfirmasi diff sebelum menimpa. */
const DIFF_FIELDS = ['name', 'category', 'description', 'aliases', 'tags'] as const;
type DraftField = typeof DIFF_FIELDS[number];

export interface FieldDiff {
  field: DraftField;
  label: string;
  before: string;
  after: string;
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Nama',
  category: 'Kategori',
  description: 'Deskripsi',
  aliases: 'Alias',
  tags: 'Tag',
};

/** Normalisasi nilai field jadi string untuk perbandingan diff (array → daftar dipisah koma). */
function fmtField(v: unknown): string {
  if (Array.isArray(v)) return v.join(', ');
  return (v ?? '').toString();
}

function sameField(before: CodexEntry[DraftField] | undefined, after: CodexEntry[DraftField] | undefined): boolean {
  if (Array.isArray(before) || Array.isArray(after)) {
    return JSON.stringify(before ?? []) === JSON.stringify(after ?? []);
  }
  return (before ?? '') === (after ?? '');
}

/** Mengelola percakapan Lokakarya, formulir draf, dan penyimpanan manual ke Codex. */
export function useCodexWorkshop(projectId: number, target: WorkshopTarget, closeWorkshop: () => void) {
  const { setViewMode } = useNavigation();
  const { toast } = useToast();

  const { sessionId: selectedSessionId, seedName } = target;
  const [publishedEntryId, setPublishedEntryId] = useState<number>();
  const entryId = publishedEntryId ?? target.entryId;
  const mode = publishedEntryId === undefined ? target.mode : 'edit';
  const isEdit = mode === 'edit';
  const discussionId = useId();

  const entries = useOptimizedLiveQuery(
    () => db.codex.where('projectId').equals(projectId).toArray(),
    [projectId]
  );
  const bibleRules = useOptimizedLiveQuery(
    () => db.bible.where('projectId').equals(projectId).toArray(),
    [projectId]
  );
  const relationships = useOptimizedLiveQuery(
    () => db.relationships.where('projectId').equals(projectId).toArray(),
    [projectId]
  );
  const chapters = useChapterList(projectId);
  const { categories } = useCodexCategories(projectId);

  const { availableProviders, selectedProvider, setSelectedProvider, providerReady, providerNotice, canUseSelectedProvider } = useAvailableProviders();

  const [sessionId, setSessionId] = useState<number | null>(null);
  const [outputLimit, setOutputLimit] = useState(DEFAULT_CHAT_OUTPUT);
  const [isSavingOutputLimit, setIsSavingOutputLimit] = useState(false);
  const [sessionLoadError, setSessionLoadError] = useState('');
  const [draftSaveError, setDraftSaveError] = useState('');
  const [providerPause, setProviderPause] = useState<{ provider: string; retryAt: number }>();
  const [restoredQuote, setRestoredQuote] = useState<string>();
  const [isOriginalQuoteMissing, setIsOriginalQuoteMissing] = useState(false);
  const sessionIdRef = useRef<number | null>(null);
  useEffect(() => { sessionIdRef.current = sessionId; }, [sessionId]);

  const handoffQuote = target.sourceQuote;
  const handoffSeed = seedName?.trim().toLowerCase();
  let handoffKey: string | undefined;
  if (target.mode === 'create' && selectedSessionId === undefined) {
    if (handoffQuote) handoffKey = `quote:${handoffQuote.length}:${hashChunk(handoffQuote)}`;
    else if (handoffSeed) handoffKey = `new:${handoffSeed}`;
  }
  const workshopKey = isEdit && entryId ? workshopEntryKey(entryId) : handoffKey;
  const sourceQuote = target.sourceQuote ?? restoredQuote;
  const lockKey = `${projectId}::${selectedSessionId ?? handoffKey ?? discussionId}`;
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  // Draf entitas. Nama diawali dari seed (mis. dari deteksi chat) bila ada.
  const [draft, setDraft] = useState<Partial<CodexEntry>>(() => getDraftForm({ name: seedName }));
  const [autoFill, setAutoFill] = useState<boolean | undefined>(target.mode === 'create' ? true : undefined);
  const fillThisReply = useRef(false);
  const changeAutoFill = (enabled: boolean) => {
    if (!enabled) fillThisReply.current = false;
    setAutoFill(enabled);
  };
  const queuedDraft = useRef<{ form?: WorkshopDraft; autoFill: boolean; pending: Promise<void> } | undefined>(undefined);

  // Baseline untuk mode edit: snapshot entri asli, dipakai menghitung diff.
  const [current, setCurrent] = useState<Partial<CodexEntry> | null>(null);
  const initRef = useRef(false);

  // Pada mode edit, muat entri yang dibahas ke draf + baseline (sekali, saat data siap).
  useEffect(() => {
    if (initRef.current || mode !== 'edit' || !entryId || !entries) return;
    const entry = entries.find((e) => e.id === entryId);
    if (!entry) return;
    const base: Partial<CodexEntry> = {
      name: entry.name,
      category: entry.category,
      description: entry.description,
      aliases: [...(entry.aliases || [])],
      tags: [...(entry.tags || [])],
    };
    setDraft(base);
    setCurrent({ ...base });
    initRef.current = true;
  }, [mode, entryId, entries]);

  const [isHarvesting, setIsHarvesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const editSaveInProgress = useRef(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isAuditingDeep, setIsAuditingDeep] = useState(false);

  // Pesan pembuka — dibuat sekali agar tidak ter-reset saat re-render.
  // Nama diambil dari seedName (mode edit MENGIRIM nama entri saat dibuka) agar
  // tidak bergantung pada live query `entries` yang mungkin belum siap di render awal.
  const welcomeMessage = useMemo<ChatMessage>(() => {
    const name = seedName?.trim();
    let content: string;
    if (mode === 'edit') {
      content = name
        ? `Mari kembangkan **${name}**. Bahas peran, deskripsi, atau hubungannya dengan tokoh lain di sini. Jika ingin memperbarui entri, sunting profilnya lalu pilih **Simpan perubahan**.`
        : 'Bahas pengembangan entri ini di sini. Jika ingin memperbarui entri, sunting profilnya lalu pilih **Simpan perubahan**.';
    } else {
      content = name
        ? `Mari kita kembangkan **${name}** untuk Kamus Data. Ceritakan peran, latar belakang, atau hubungannya dengan tokoh lain.`
        : 'Mari rancang entri Codex baru lewat diskusi. Ceritakan ide tentang karakter, lokasi, item, atau konsep yang ingin kamu buat.';
    }
    return { id: 'workshop-welcome', role: 'model', content, isWelcome: true, timestamp: Date.now() };
  }, [mode, seedName]);

  const chat = useChatSession({
    projectId,
    // Edit mode supplies the selected profile and direct relations through the
    // saved turn. The general lore builder can otherwise include author secrets.
    codexEntries: isEdit ? [] : entries || [],
    bibleRules: bibleRules || [],
    relationships: isEdit ? [] : relationships || [],
    provider: selectedProvider,
    maxTokens: outputLimit,
    extraSystem: isEdit ? `${WORKSHOP_EDIT_INSTRUCTION}\n${WORKSHOP_RELATIONSHIP_INSTRUCTION}\n${autoFill ? WORKSHOP_DRAFT_INSTRUCTION : WORKSHOP_MANUAL_INSTRUCTION}` :
      autoFill ? WORKSHOP_DRAFT_INSTRUCTION : WORKSHOP_CHAT_ONLY_INSTRUCTION,
    transformModelHistory: isEdit || !autoFill ? stripCodexDraft : undefined,
    transformContinuationPrefix: stripCodexDraft,
    sourceQuote: isEdit ? undefined : sourceQuote,
    initialMessages: [welcomeMessage],
    showInlineErrors: true,
    preservePartialOnError: true,
    recordRequestSources: true,
    sessionId, // Teruskan ID sesi agar generation aman saat sesi berubah
    onError: (msg, error) => {
      if (error instanceof AIError && error.provider && error.retryAt !== undefined) {
        setProviderPause({ provider: error.provider, retryAt: error.retryAt });
      }
      reportAIError(msg, error instanceof AIError ? error.code : undefined);
    },
    onResponseReceived: (reply, targetSessionId, finishStatus) => {
      if (!isMounted.current || !fillThisReply.current || targetSessionId !== sessionIdRef.current) return;
      fillThisReply.current = false;
      if (finishStatus !== 'complete') return;
      const fields = parseCodexDraft(reply, categories.map(category => category.slug));
      if (fields) setDraft(currentDraft => ({ ...currentDraft, ...fields }));
    },
    onMessageAdded: async (msgs, targetSessionId) => {
      // Gunakan ID presisi dari parameter
      if (targetSessionId) {
        await updateChatSession(targetSessionId, { messages: msgs, lastMessageAt: Date.now() }).catch(error => {
          if (isMounted.current) toast.error('Perubahan percakapan gagal disimpan.');
          throw error;
        });
      }
    },
  });

  // Muat sesi dan isi formulir tersimpan. Blok pengisian hanya diproses pada balasan baru.
  const setMessages = chat.setMessages;
  useEffect(() => {
    if (!projectId) return;
    let alive = true;
    let promise = workshopLocks.get(lockKey);
    if (!promise) {
      promise = (async () => {
        const existing = selectedSessionId !== undefined
          ? await readWorkshopSession(projectId, selectedSessionId, entryId)
          : handoffKey ? await findWorkshopSession(projectId, handoffKey) : undefined;
        if (existing?.id !== undefined) {
          if (handoffQuote && !existing.workshopSourceQuote) {
            await updateChatSession(existing.id, { workshopSourceQuote: handoffQuote });
          }
          return {
            id: existing.id,
            messages: existing.messages,
            outputLimit: validChatOutput(existing.maxOutputTokens) ? existing.maxOutputTokens : LEGACY_WORKSHOP_OUTPUT,
            form: existing.workshopDraft,
            autoFill: isEdit ? getPublishedWorkshopAutoFill(existing) : existing.workshopAutoFill,
            sourceQuote: existing.workshopSourceQuote ?? handoffQuote,
            isOriginalQuoteMissing: !existing.workshopSourceQuote && !handoffQuote && existing.workshopKey?.startsWith('quote:') === true,
          };
        }
        const form = !isEdit && seedName?.trim()
          ? getDraftForm({ name: seedName })
          : undefined;
        const id = await addChatSession({
          projectId,
          title: `Lokakarya: ${seedName || (isEdit ? 'Entri' : 'Entri baru')}`,
          messages: [welcomeMessage],
          lastMessageAt: Date.now(),
          kind: 'workshop',
          maxOutputTokens: DEFAULT_CHAT_OUTPUT,
          workshopKey,
          workshopDraft: form,
          workshopSourceQuote: target.sourceQuote,
        });
        return { id, messages: [welcomeMessage], form, outputLimit: DEFAULT_CHAT_OUTPUT };
      })();
      workshopLocks.set(lockKey, promise);
    }

    promise
      .then((res) => {
        if (!alive) return;
        const form = isEdit ? undefined : res.form ?? getDraftForm({ name: seedName });
        const restoredAutoFill = isEdit ? res.autoFill : res.autoFill ?? true;
        if (restoredAutoFill !== undefined) queuedDraft.current = { form, autoFill: restoredAutoFill, pending: Promise.resolve() };
        if (form) setDraft(form);
        setAutoFill(restoredAutoFill);
        setRestoredQuote(res.sourceQuote);
        setOutputLimit(res.outputLimit);
        sessionIdRef.current = res.id;
        setSessionId(res.id);
        setIsOriginalQuoteMissing(res.isOriginalQuoteMissing === true);
        setMessages(res.messages.map(message => (
          message.isWelcome && !(isEdit && restoredAutoFill !== undefined) ? { ...message, content: welcomeMessage.content } : message
        )));
      })
      .catch((err) => {
        if (alive) setSessionLoadError(selectedSessionId === undefined
          ? 'Gagal memuat percakapan Lokakarya.'
          : 'Gagal membuka percakapan ini. Periksa kembali riwayat Lokakarya.');
        console.error('Gagal memuat sesi Lokakarya:', err);
      })
      .finally(() => {
        // Hanya bagikan pekerjaan yang masih berjalan. Pembukaan berikutnya membaca riwayat terbaru.
        if (workshopLocks.get(lockKey) === promise) workshopLocks.delete(lockKey);
      });

    return () => { alive = false; };
  }, [projectId, lockKey]);

  const flushDraft = useCallback((form?: WorkshopDraft) => {
    if (sessionId === null || autoFill === undefined) return Promise.resolve();
    const queued = queuedDraft.current;
    if (queued?.autoFill === autoFill && sameQueryResult(queued.form, form)) return queued.pending;
    const write = form ? saveWorkshopDraft(projectId, sessionId, form, autoFill) :
      entryId !== undefined ? savePublishedWorkshopAutoFill(projectId, sessionId, entryId, autoFill) : Promise.resolve();
    const pending = write.catch(error => {
      if (queuedDraft.current?.pending === pending) queuedDraft.current = undefined;
      throw error;
    });
    queuedDraft.current = { form, autoFill, pending };
    return pending;
  }, [projectId, sessionId, entryId, autoFill]);

  const draftToSave = isEdit ? undefined : draft;
  useEffect(() => {
    if (sessionId === null || autoFill === undefined) return;
    let current = true;
    void flushDraft(draftToSave && getDraftForm(draftToSave)).then(
      () => { if (current) setDraftSaveError(''); },
      () => { if (current) setDraftSaveError('Draf atau setelan pengisian gagal disimpan. Coba lagi sebelum meninggalkan Lokakarya.'); },
    );
    return () => { current = false; };
  }, [sessionId, draftToSave, autoFill, flushDraft]);

  // Ringkasan draf sebagai konteks dinamis supaya AI tahu apa yang sedang dibangun.
  const draftContext = useCallback(() => {
    const parts: string[] = [isEdit ? '[Draf entitas yang belum disimpan]' : '[Entitas Codex yang sedang dirancang di Lokakarya]'];
    if (draft.name) parts.push(`Nama: ${draft.name}`);
    if (draft.category) parts.push(`Kategori: ${draft.category}`);
    if (draft.aliases?.length) parts.push(`Alias: ${draft.aliases.join(', ')}`);
    if (draft.description) parts.push(`Deskripsi saat ini:\n${draft.description}`);
    return parts.join('\n');
  }, [draft, isEdit]);

  const draftRef = useRef(draft);
  draftRef.current = draft;

  function reportAIError(msg: string, code?: string) {
    if (code === 'INVALID_KEY' || code === 'QUOTA_EXCEEDED') {
      toast.error(msg, { action: { label: 'Buka Pengaturan', onClick: () => setViewMode('settings') } });
    } else {
      toast.error(msg);
    }
  }

  // Diff per-field draf vs baseline (hanya relevan di mode edit) untuk konfirmasi sebelum menimpa.
  const diff = useMemo<FieldDiff[]>(() => {
    if (mode !== 'edit' || !current) return [];
    return DIFF_FIELDS.flatMap((f) => {
      const before = current[f];
      const after = f === 'name' && draft.name !== before ? draft.name?.trim() : draft[f];
      return sameField(before, after) ? [] : [{ field: f, label: FIELD_LABELS[f], before: fmtField(before), after: fmtField(after) }];
    });
  }, [mode, current, draft]);

  const hasChanges = diff.length > 0;
  const isEntryMissing = isEdit && !!entries && !entries.some(entry => entry.id === entryId);
  const canSend = sessionId !== null && !isSavingOutputLimit && !isSaving && !chat.isLoading &&
    (!isEdit || (!!current && !isEntryMissing && !isAuditing && !isAuditingDeep));
  const saveOutputLimit = async (limit: number) => {
    if (sessionId === null) return;
    setIsSavingOutputLimit(true);
    try {
      await updateChatSession(sessionId, { maxOutputTokens: limit });
      if (isMounted.current) setOutputLimit(limit);
    } finally {
      if (isMounted.current) setIsSavingOutputLimit(false);
    }
  };
  const sendMessage = useCallback(
    (text: string, evidence: ReturnType<typeof useWorkshopEvidence>, submittedDraft: ChatSessionDraft,
      markSent: (sessionId: number, revision: string) => void, references: readonly WorkshopReference[], pendingSave?: Promise<boolean>) => {
      if (sessionId === null || !canSend || !canUseSelectedProvider()) return;
      const saveQuestion = async (messages: ChatMessage[]) => {
        try {
          if (await pendingSave === false) throw new Error('Draf belum tersimpan.');
          const cleared = await saveStudioQuestion(sessionId, { messages, lastMessageAt: Date.now() }, submittedDraft);
          if (cleared) markSent(sessionId, submittedDraft.revision);
        } catch {
          toast.error('Pesan belum tersimpan. Coba kirim lagi.');
          throw new Error('Gagal menyimpan pertanyaan Lokakarya.');
        }
      };
      const prepareAttachments = async (formContext: string, signal: AbortSignal) => {
        try {
          return await prepareWorkshopReferences(projectId, text, formContext, references, entries ?? [], bibleRules ?? [], signal);
        } catch (error) {
          if (!signal.aborted) toast.error(error instanceof Error ? error.message : 'Rujukan gagal disiapkan.');
          throw error;
        }
      };
      if (!isEdit) {
        fillThisReply.current = autoFill === true;
        const formContext = draftContext();
        void chat.sendMessage(text, undefined, {
          prepare: async signal => ({ snapshot: references.length ? await prepareAttachments(formContext, signal) : {
            message: resolveLoreTags(text, entries, bibleRules), chapterContext: formContext,
          } }),
          saveQuestion,
        }).catch(() => {});
        return;
      }
      if (evidence.isScanning || evidence.status === 'missing') return;
      fillThisReply.current = autoFill === true;
      const profile = evidence.profile ?? current;
      const evidenceReferences = evidence.sources.map(source => ({
        title: source.title,
        text: source.text,
      }));
      const chapterContext = [
        profile && [
          '[Profil tercatat di Codex]',
          `Nama: ${profile.name}`,
          `Kategori: ${profile.category}`,
          profile.aliases?.length && `Alias: ${profile.aliases.join(', ').slice(0, 1000)}`,
          profile.description && `Deskripsi: ${profile.description.slice(0, 6000)}`,
        ].filter(Boolean).join('\n'),
        !evidence.relationshipQuestion && evidence.relationships && `[Relasi langsung tercatat]\n${evidence.relationships}`,
        evidence.sceneLeads.length > 0 && `[Nama dan alias dalam kutipan. Periksa tindakan atau dialog sebelum menyimpulkan hubungan.]\n${evidence.sceneLeads.join('\n').slice(0, 1800)}`,
        hasChanges && draftContext().slice(0, 6000),
      ].filter(Boolean).join('\n\n');
      void chat.sendMessage(text, undefined, {
        prepare: async signal => {
          const attachments = references.length ? await prepareAttachments('', signal) : undefined;
          const attachedChapters = attachments?.chapterReferences ?? [];
          const chapterReferences: NonNullable<ChatRequestSnapshot['chapterReferences']> = [
            ...attachedChapters.map(reference => ({ ...reference, workshopAttachment: true as const })),
            ...evidenceReferences.filter(source => !attachedChapters.some(reference =>
              reference.title === source.title && reference.text === source.text)),
          ];
          const workshopEvidenceStatus = chapterReferences.some(reference => reference.text)
            ? 'included' : evidence.status === 'ready' ? 'empty' : 'unavailable';
          const evidenceNote = workshopEvidenceStatus === 'empty' ? 'Tidak ada cuplikan naskah dalam cakupan yang dipilih.'
            : workshopEvidenceStatus === 'unavailable' ? 'Cuplikan naskah tidak tersedia karena pemeriksaan gagal.' : '';
          return { snapshot: {
            message: attachments?.message ?? resolveLoreTags(text, entries, bibleRules),
            chapterContext: [chapterContext, evidenceNote].filter(Boolean).join('\n\n'),
            chapterReferences, workshopEvidenceStatus, loreNames: attachments?.loreNames,
            ...(evidence.relationshipQuestion && { workshopRecordedRelations: evidence.relationships }),
          } };
        },
        saveQuestion,
      }).catch(() => {});
    },
    [canSend, canUseSelectedProvider, isEdit, autoFill, chat, draftContext, current, entries, bibleRules, projectId, sessionId, toast, hasChanges]
  );
  const regenerate = useCallback(
    () => {
      if (!canSend || !canUseSelectedProvider()) return;
      fillThisReply.current = autoFill === true;
      void chat.regenerate(draftContext()).catch(() => {});
    },
    [canSend, canUseSelectedProvider, chat, draftContext, autoFill]
  );
  const continueReply = (index: number) => {
    if (!canSend || !canUseSelectedProvider()) return;
    fillThisReply.current = autoFill === true;
    void chat.continueReply(index, draftContext()).catch(() => {});
  };

  // Panen seluruh diskusi (di luar pesan pembuka) menjadi field entri via enrichEntities.
  const harvestFromDiscussion = useCallback(async () => {
    if (isEdit) return;
    if (!canUseSelectedProvider()) { toast.error(providerNotice); return; }
    const name = draftRef.current.name?.trim();
    if (!name) {
      toast.error('Isi Nama entri terlebih dahulu sebelum menarik dari diskusi.');
      return;
    }
    const transcript = chat.messages
      .filter((m) => !m.isWelcome && !m.isError && m.content.trim())
      // Buang blok codex-draft dari balasan AI agar JSON tak ikut diumpankan ke enrichEntities.
      .map((m) => `${m.role === 'user' ? 'Penulis' : 'AI'}: ${(m.role === 'model' ? stripCodexDraft(m.content) : m.content).trim()}`)
      .filter((line) => line.replace(/^(Penulis|AI):\s*/, '').length > 0)
      .join('\n\n');
    if (!transcript) {
      toast.error('Belum ada diskusi yang bisa ditarik. Mulai mengobrol dulu dengan AI.');
      return;
    }

    setIsHarvesting(true);
    try {
      const [enriched] = await enrichEntities([{ name, excerpts: transcript }], bibleRules || [], selectedProvider);
      if (!enriched) {
        toast.error('AI tidak menghasilkan ringkasan entitas. Coba perjelas diskusinya.');
        return;
      }
      setDraft((prev) => ({
        ...prev,
        category: enriched.category || prev.category,
        description: enriched.description || prev.description,
        aliases: enriched.aliases?.length ? enriched.aliases : prev.aliases,
      }));
      toast.success('Field diisi dari diskusi. Periksa dan sunting sebelum menyimpan.');
    } catch (e: any) {
      reportAIError(e?.message || 'Gagal menarik dari diskusi.', e?.code);
    } finally {
      setIsHarvesting(false);
    }
  }, [isEdit, canUseSelectedProvider, providerNotice, selectedProvider, chat.messages, bibleRules, toast]);

  const trimmedName = draft.name?.trim().toLowerCase() ?? '';
  const isDuplicateName =
    trimmedName.length > 0 &&
    (entries || []).some((e) => e.id !== entryId && e.name?.trim().toLowerCase() === trimmedName);

  const canSave = !isSaving && !chat.isLoading && !isHarvesting && !isAuditing && !isAuditingDeep &&
    ((isEdit && selectedSessionId === undefined) || sessionId !== null) && (isEdit
    ? !!entryId && !!current && hasChanges && (!!draft.name?.trim() || current.name === draft.name)
    : !!draft.name?.trim() && !!draft.description?.trim());

  const save = useCallback(async () => {
    const name = draft.name?.trim();
    if (!canSave || editSaveInProgress.current) return;
    editSaveInProgress.current = true;
    setIsSaving(true);
    try {
      if (isEdit && entryId && current) {
        const patch: Partial<CodexEntry> = {};
        for (const { field } of diff) {
          Object.assign(patch, { [field]: field === 'name' ? name : draft[field] });
        }
        const saved = await db.transaction('rw', db.codex, async () => {
          const latest = await db.codex.get(entryId);
          if (!latest || latest.projectId !== projectId) throw new Error('Entri Codex sudah tidak tersedia.');
          if (diff.some(({ field }) => !sameField(latest[field], current[field]))) {
            throw new Error('Entri Codex berubah saat kamu menyunting. Salin suntinganmu sebelum membuka ulang Lokakarya.');
          }
          await updateCodexEntry(entryId, patch);
          return getDraftForm({ ...latest, ...patch });
        });
        if (isMounted.current) {
          setCurrent(saved);
          setDraft(saved);
        }
      } else if (sessionId !== null && autoFill !== undefined) {
        const form = getDraftForm(draft);
        const saved = { ...form, name: form.name.trim(), description: form.description.trim() };
        const newEntryId = await publishWorkshopDraft(projectId, sessionId, saved, autoFill);
        if (isMounted.current) {
          queuedDraft.current = { autoFill, pending: Promise.resolve() };
          initRef.current = true;
          setCurrent(saved);
          setDraft(saved);
          setPublishedEntryId(newEntryId);
          setDraftSaveError('');
        }
      }
      // Lore berubah → cache konteks AI harus disegarkan (selaras dengan jalur simpan Codex).
      await invalidateContextCache().catch(() => {});
      toast.success(
        isEdit ? `Perubahan "${name || 'entri Codex'}" disimpan.` : `"${name}" ditambahkan ke Codex.`
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan entri.');
    } finally {
      editSaveInProgress.current = false;
      setIsSaving(false);
    }
  }, [canSave, draft, isEdit, entryId, current, diff, projectId, sessionId, autoFill, toast]);

  const close = async () => {
    if (sessionId !== null && autoFill !== undefined) {
      try {
        await flushDraft(isEdit ? undefined : getDraftForm(draftRef.current));
      } catch {
        setDraftSaveError('Draf atau setelan pengisian gagal disimpan. Coba lagi sebelum menutup Lokakarya.');
        return;
      }
    }
    if (isMounted.current) closeWorkshop();
  };

  const auditBusy = isAuditing || isAuditingDeep || chat.isLoading;
  const canAudit = !!draft.name?.trim() && !!draft.description?.trim() && !auditBusy;
  const canAuditDeep = canAudit && !!chapters?.length;

  // Tempel pesan temuan audit ke chat + persist (setMessages tak memicu onMessageAdded).
  const appendAuditMessage = useCallback((content: string) => {
    chat.setMessages((prev) => {
      const updated: ChatMessage[] = [...prev, { id: `audit-${Date.now()}`, role: 'model', content, timestamp: Date.now() }];
      const id = sessionIdRef.current;
      if (id) updateChatSession(id, { messages: updated, lastMessageAt: Date.now() }).catch(() => {});
      return updated;
    });
  }, [chat]);

  // Audit lapis 1: entri (draf saat ini) vs lore terstruktur. Temuan ditempel ke chat.
  const auditEntry = useCallback(async () => {
    if (!canUseSelectedProvider()) { toast.error(providerNotice); return; }
    const name = draftRef.current.name?.trim();
    const description = draftRef.current.description?.trim();
    if (!name || !description) {
      toast.error('Isi Nama & Deskripsi dulu sebelum mengaudit.');
      return;
    }
    setIsAuditing(true);
    try {
      const findings = await auditCodexEntry({
        entry: {
          name,
          category: draftRef.current.category || 'character',
          aliases: draftRef.current.aliases || [],
          description,
        },
        codexEntries: entries || [],
        bibleRules: bibleRules || [],
        relationships: relationships || [],
        provider: selectedProvider,
      });
      appendAuditMessage(formatAuditMessage(findings, isEdit));
    } catch (e: any) {
      reportAIError(e?.message || 'Audit konsistensi gagal.', e?.code);
    } finally {
      setIsAuditing(false);
    }
  }, [canUseSelectedProvider, providerNotice, entries, bibleRules, relationships, selectedProvider, appendAuditMessage, toast, isEdit]);

  // Audit lapis 2: entri vs cuplikan prosa bab tempat entitas (nama + alias) muncul.
  const auditDeep = useCallback(async () => {
    if (!canUseSelectedProvider()) { toast.error(providerNotice); return; }
    const name = draftRef.current.name?.trim();
    const description = draftRef.current.description?.trim();
    if (!name || !description) {
      toast.error('Isi Nama & Deskripsi dulu sebelum mengaudit.');
      return;
    }
    const terms = [name, ...(draftRef.current.aliases || [])].map((t) => t.trim()).filter(Boolean);
    setIsAuditingDeep(true);
    try {
      // Muat isi pada saat audit saja. Daftar bab dipakai untuk kesiapan tombol.
      const auditChapters = await readProjectChapters(projectId);
      const plainChapters = auditChapters.map(c => ({ content: (c.content || '').replace(/<[^>]*>/g, ' ') }));
      const cap = 4000;
      let excerpts = '';
      for (const term of terms) {
        if (excerpts.length >= cap) break;
        const context = gatherEntityContext(plainChapters, term, { maxSnippets: 6, window: 200, maxChars: cap - excerpts.length });
        if (context) excerpts += (excerpts ? '\n' : '') + context;
      }
      if (!excerpts.trim()) {
        toast.info(`"${name}" belum muncul di bab mana pun — tak ada prosa untuk diaudit.`);
        return;
      }
      const findings = await auditCodexEntry({
        entry: { name, category: draftRef.current.category || 'character', aliases: draftRef.current.aliases || [], description },
        codexEntries: entries || [],
        bibleRules: bibleRules || [],
        relationships: relationships || [],
        chapterExcerpts: excerpts,
        provider: selectedProvider,
      });
      appendAuditMessage(formatAuditMessage(findings, isEdit, 'Audit Mendalam (vs prosa bab)', 'prosa bab'));
    } catch (e: any) {
      reportAIError(e?.message || 'Audit mendalam gagal.', e?.code);
    } finally {
      setIsAuditingDeep(false);
    }
  }, [canUseSelectedProvider, providerNotice, projectId, entries, bibleRules, relationships, selectedProvider, appendAuditMessage, toast, isEdit]);

  return {
    // data
    entries: entries || [],
    categories,
    mode,
    entryId,
    entryName: current?.name ?? seedName,
    sessionLoadError,
    draftSaveError,
    sourceQuote,
    isOriginalQuoteMissing,
    // draf
    draft,
    isDraftReady: isEdit ? current !== null : sessionId !== null,
    isEntryMissing,
    setDraft,
    autoFill,
    changeAutoFill,
    isDuplicateName,
    diff,
    hasChanges,
    // chat
    sessionId,
    outputLimit,
    isSavingOutputLimit,
    saveOutputLimit,
    messages: chat.messages,
    canSend,
    isLoading: chat.isLoading,
    retryStatus: chat.retryStatus,
    sendMessage,
    stop: chat.stop,
    regenerate,
    continueReply,
    providerRetryAt: providerPause?.provider === selectedProvider ? providerPause.retryAt : undefined,
    availableProviders,
    selectedProvider,
    setSelectedProvider,
    providerReady,
    providerNotice,
    // aksi
    isHarvesting,
    harvestFromDiscussion,
    isAuditing,
    canAudit,
    auditEntry,
    isAuditingDeep,
    canAuditDeep,
    auditDeep,
    isSaving,
    canSave,
    save,
    close,
  };
}
