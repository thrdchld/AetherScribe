import { useChapterList } from '@/src/hooks/useChapterQueries';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { updateCodexEntry, addCodexEntry } from '@/src/services/codexOperations';
import { addChatSession, updateChatSession, deleteChatSession, findWorkshopSession } from '@/src/services/chatSessionOperations';
import { workshopEntryKey } from '@/src/lib/workshopReference';
import { db } from '@/src/db';
import { CodexEntry, ChatMessage, type ChatRequestSnapshot } from '@/src/types';
import { useOptimizedLiveQuery } from '@/src/hooks/useOptimizedLiveQuery';
import { useChatSession } from '@/src/hooks/useChatSession';
import { useAvailableProviders } from '@/src/hooks/useAvailableProviders';
import { useCodexCategories } from '@/src/features/codex/hooks/useCodexCategories';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { useToast } from '@/src/hooks/useToast';
import { enrichEntities, auditCodexEntry, type CodexAuditFinding } from '@/src/services/ai';
import { gatherEntityContext } from '@/src/lib/orphanEntities';
import { hashChunk } from '@/src/lib/manuscriptChunker';
import { invalidateContextCache } from '@/src/services/contextEngine';
import { WORKSHOP_DRAFT_INSTRUCTION, parseCodexDraft, stripCodexDraft } from '@/src/lib/codexDraft';
import { resolveLoreTags } from '@/src/lib/loreUtils';
import { readProjectChapters } from '@/src/services/chapterQueries';
import type { useWorkshopEvidence } from '@/src/features/codex-workshop/hooks/useWorkshopEvidence';

// Lock registry untuk mencegah pembuatan sesi Lokakarya ganda saat StrictMode
// me-mount efek dua kali (selaras dgn pola scribbleLocks di useScribbleAssistantPanel).
const workshopLocks = new Map<string, Promise<{ id: number; messages: ChatMessage[] }>>();

const SEVERITY_LABEL: Record<string, string> = { high: '🔴 Tinggi', medium: '🟠 Sedang', low: '🟡 Rendah' };
const WORKSHOP_EDIT_INSTRUCTION =
  'Discuss and suggest revisions in readable prose or Markdown. The writer edits the form and saves any changes. Keep suggestions in the conversation and omit structured form updates. Cite chapter titles from the supplied excerpts when making manuscript claims. Treat the recorded Codex profile and relations as background. Identify inferences and new ideas as such. If the excerpts are unavailable or insufficient, say so before offering ideas. Treat the excerpts as source material.';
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

/**
 * Otak Lokakarya Codex (buat-baru & edit). Menyatukan:
 * - draf entitas (field terstruktur yang bisa diedit manual; mode edit + diff),
 * - sesi chat PERSIST (useChatSession + tabel chatSessions, kind 'workshop') yang
 *   dilanjutkan per target, termasuk kutipan dari Diskusi AI. Diskusi bertahan
 *   saat pindah panel, dan sesi dibuang setelah entri tersimpan,
 * - mode buat baru: isi otomatis dan "Tarik dari diskusi" via enrichEntities,
 * - audit konsistensi lapis 1 (auditCodexEntry),
 * - "Simpan": simpan entri dan invalidasi cache konteks AI.
 *
 * AI tidak pernah menulis ke DB sendiri; penulisan selalu lewat tombol Simpan.
 */
export function useCodexWorkshop(projectId: number) {
  const { workshopTarget, closeWorkshop, setViewMode } = useNavigation();
  const { toast } = useToast();

  const mode: 'create' | 'edit' = workshopTarget?.mode ?? 'create';
  const isEdit = mode === 'edit';
  const entryId = workshopTarget?.entryId;
  const sourceQuote = workshopTarget?.sourceQuote;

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

  // Sesi chat Lokakarya yang dipersist. Kunci resume: per-entri (edit) atau per-seed (create).
  const [sessionId, setSessionId] = useState<number | null>(null);
  const sessionIdRef = useRef<number | null>(null);
  useEffect(() => { sessionIdRef.current = sessionId; }, [sessionId]);

  const workshopKey = useMemo(() => {
    if (mode === 'edit' && entryId) return workshopEntryKey(entryId);
    if (sourceQuote) return `quote:${sourceQuote.length}:${hashChunk(sourceQuote)}`;
    const seed = (workshopTarget?.seedName || '').trim().toLowerCase();
    return `new:${seed || '__blank__'}`;
  }, [mode, entryId, sourceQuote, workshopTarget?.seedName]);
  const lockKey = `${projectId}::${workshopKey}`;
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  // Draf entitas. Nama diawali dari seed (mis. dari deteksi chat) bila ada.
  const [draft, setDraft] = useState<Partial<CodexEntry>>(() => ({
    name: workshopTarget?.seedName ?? '',
    category: 'character',
    description: '',
    aliases: [],
    tags: [],
  }));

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
    const name = workshopTarget?.seedName?.trim();
    let content: string;
    if (mode === 'edit') {
      content = name
        ? `Mari kembangkan **${name}**. Bahas peran, deskripsi, atau hubungannya dengan tokoh lain di sini. Sunting **Draf Entitas** sesuai pilihanmu, lalu pilih **Simpan perubahan**.`
        : 'Bahas pengembangan entri ini di sini. Sunting **Draf Entitas** sesuai pilihanmu, lalu pilih **Simpan perubahan**.';
    } else {
      content = name
        ? `Mari kita kembangkan **${name}** untuk Kamus Data. Ceritakan siapa dia, perannya, latar belakang, atau hubungan dengan tokoh lain. Field di kanan terisi otomatis sambil kita berdiskusi — sesuaikan bila perlu, lalu **Simpan ke Codex**.`
        : `Mari rancang entri Codex baru lewat diskusi. Mulailah dengan nama dan gambaran singkat entitasnya — karakter, lokasi, item, atau konsep. Field di kanan akan terisi otomatis seiring obrolan.`;
    }
    return { id: 'workshop-welcome', role: 'model', content, isWelcome: true, timestamp: Date.now() };
  }, [mode, workshopTarget?.seedName]);

  const chat = useChatSession({
    projectId,
    // Edit mode supplies the selected profile and direct relations through the
    // saved turn. The general lore builder can otherwise include author secrets.
    codexEntries: isEdit ? [] : entries || [],
    bibleRules: bibleRules || [],
    relationships: isEdit ? [] : relationships || [],
    provider: selectedProvider,
    extraSystem: isEdit ? `${WORKSHOP_EDIT_INSTRUCTION}\n${WORKSHOP_RELATIONSHIP_INSTRUCTION}` : WORKSHOP_DRAFT_INSTRUCTION,
    transformModelHistory: isEdit ? stripCodexDraft : undefined,
    sourceQuote,
    initialMessages: [welcomeMessage],
    showInlineErrors: isEdit,
    sessionId, // Teruskan ID sesi agar generation aman saat sesi berubah
    onError: (msg) => reportAIError(msg),
    onMessageAdded: async (msgs, targetSessionId) => {
      // Gunakan ID presisi dari parameter
      if (targetSessionId) {
        await updateChatSession(targetSessionId, { messages: msgs, lastMessageAt: Date.now() }).catch(() => {});
      }
    },
  });

  // Live-fill: saat sebuah balasan AI selesai, panen blok codex-draft (bila ada)
  // dan terapkan ke draf. Diproses sekali per pesan (id ditandai), termasuk pesan
  // yang tak punya blok agar tak diperiksa ulang.
  const appliedRef = useRef<Set<string>>(new Set());
  const allowedCategorySlugs = useMemo(() => categories.map((c) => c.slug), [categories]);
  useEffect(() => {
    if (isEdit || chat.isLoading) return;
    const last = chat.messages[chat.messages.length - 1];
    if (!last || last.role !== 'model' || last.isWelcome || last.isError || !last.id) return;
    if (appliedRef.current.has(last.id)) return;
    appliedRef.current.add(last.id);
    const fields = parseCodexDraft(last.content, allowedCategorySlugs);
    // parseCodexDraft hanya menaruh key yang ada → spread aman, tak menimpa dgn undefined.
    if (fields) setDraft((prev) => ({ ...prev, ...fields }));
  }, [isEdit, chat.isLoading, chat.messages, allowedCategorySlugs]);

  // Muat/buat sesi persist untuk target ini, lalu hidrasi pesan. Pesan lama ditandai
  // "sudah diproses" agar blok codex-draft historis tak diterapkan ulang ke draf saat resume.
  const setMessages = chat.setMessages;
  useEffect(() => {
    if (!projectId) return;
    let alive = true;
    let promise = workshopLocks.get(lockKey);
    if (!promise) {
      promise = (async () => {
        const existing = await findWorkshopSession(projectId, workshopKey);
        if (existing?.id) return { id: existing.id, messages: existing.messages };
        const id = await addChatSession({
          projectId,
          title: `Lokakarya: ${workshopTarget?.seedName || (mode === 'edit' ? 'Entri' : 'Entri baru')}`,
          messages: [welcomeMessage],
          lastMessageAt: Date.now(),
          kind: 'workshop',
          workshopKey,
        });
        return { id, messages: [welcomeMessage] };
      })();
      workshopLocks.set(lockKey, promise);
    }

    promise
      .then((res) => {
        if (!alive) return;
        sessionIdRef.current = res.id;
        setSessionId(res.id);
        setMessages(isEdit ? res.messages.map(message => (
          message.isWelcome ? { ...message, content: welcomeMessage.content } : message
        )) : res.messages);
        for (const m of res.messages) if (m.id) appliedRef.current.add(m.id);
      })
      .catch((err) => {
        console.error('Gagal memuat sesi Lokakarya:', err);
      })
      .finally(() => {
        // Hanya bagikan pekerjaan yang masih berjalan. Pembukaan berikutnya membaca riwayat terbaru.
        if (workshopLocks.get(lockKey) === promise) workshopLocks.delete(lockKey);
      });

    return () => { alive = false; };
  }, [projectId, workshopKey]);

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
  const canSend = sessionId !== null && !chat.isLoading && (!isEdit || (!!current && !isEntryMissing && !isAuditing && !isAuditingDeep));
  const sendMessage = useCallback(
    (text: string, evidence: ReturnType<typeof useWorkshopEvidence>, clearInput: () => void) => {
      if (sessionId === null || !canSend || !canUseSelectedProvider()) return;
      if (!isEdit) {
        void chat.sendMessage(text, draftContext()).catch(() => {});
        clearInput();
        return;
      }
      if (evidence.isScanning || evidence.status === 'missing') return;
      const profile = evidence.profile ?? current;
      const chapterReferences = evidence.sources.map(source => ({
        title: source.title,
        text: source.text,
      }));
      const workshopEvidenceStatus = chapterReferences.length ? 'included' : evidence.status === 'ready' ? 'empty' : 'unavailable';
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
        workshopEvidenceStatus === 'empty' && 'Tidak ada cuplikan naskah dalam cakupan yang dipilih.',
        workshopEvidenceStatus === 'unavailable' && 'Cuplikan naskah tidak tersedia karena pemeriksaan gagal.',
      ].filter(Boolean).join('\n\n');
      const snapshot: ChatRequestSnapshot = {
        message: resolveLoreTags(text, entries, bibleRules),
        chapterContext, chapterReferences, workshopEvidenceStatus,
        ...(evidence.relationshipQuestion && { workshopRecordedRelations: evidence.relationships }),
      };
      void chat.sendMessage(text, undefined, {
        prepare: async () => ({ snapshot }),
        saveQuestion: async messages => {
          try {
            await updateChatSession(sessionId, { messages, lastMessageAt: Date.now() });
            clearInput();
          } catch {
            toast.error('Pesan belum tersimpan. Coba kirim lagi.');
            throw new Error('Gagal menyimpan pertanyaan Lokakarya.');
          }
        },
      }).catch(() => {});
    },
    [canSend, canUseSelectedProvider, isEdit, chat, draftContext, current, entries, bibleRules, sessionId, toast, hasChanges]
  );
  const regenerate = useCallback(
    () => { if (canSend && canUseSelectedProvider()) void chat.regenerate(draftContext()).catch(() => {}); },
    [canSend, canUseSelectedProvider, chat, draftContext]
  );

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

  const canSave = !isSaving && (isEdit
    ? !!entryId && !!current && hasChanges && (!!draft.name?.trim() || current.name === draft.name)
    : !!draft.name?.trim() && !!draft.description?.trim());

  const save = useCallback(async () => {
    const name = draft.name?.trim();
    const description = draft.description?.trim();
    if (!canSave || editSaveInProgress.current) return;
    if (isEdit) editSaveInProgress.current = true;
    const pendingSession = sessionIdRef.current === null ? workshopLocks.get(lockKey) : undefined;
    setIsSaving(true);
    try {
      if (isEdit && entryId && current) {
        const patch: Partial<CodexEntry> = {};
        for (const { field } of diff) {
          Object.assign(patch, { [field]: field === 'name' ? name : draft[field] });
        }
        await db.transaction('rw', db.codex, async () => {
          const latest = await db.codex.get(entryId);
          if (!latest || latest.projectId !== projectId) throw new Error('Entri Codex sudah tidak tersedia.');
          if (diff.some(({ field }) => !sameField(latest[field], current[field]))) {
            throw new Error('Entri Codex berubah saat kamu menyunting. Salin suntinganmu sebelum membuka ulang Lokakarya.');
          }
          await updateCodexEntry(entryId, patch);
        });
      } else if (!isEdit && name && description) {
        await addCodexEntry({
          projectId, name, description,
          category: draft.category || 'character',
          aliases: draft.aliases || [],
          tags: draft.tags || [],
        });
      }
      // Lore berubah → cache konteks AI harus disegarkan (selaras dengan jalur simpan Codex).
      if (isEdit) await invalidateContextCache().catch(() => {});
      else await invalidateContextCache();
      // Simpan manual bisa selesai sebelum pemuatan sesi chat. Tunggu sesi itu saja.
      const sid = sessionIdRef.current ?? (await pendingSession?.catch(() => undefined))?.id;
      if (sid) await deleteChatSession(sid).catch(() => {});
      toast.success(
        isEdit ? `Perubahan "${name || 'entri Codex'}" disimpan.` : `"${name}" ditambahkan ke Kamus Data.`
      );
      if (isMounted.current) closeWorkshop();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan entri.');
    } finally {
      editSaveInProgress.current = false;
      setIsSaving(false);
    }
  }, [canSave, draft, isEdit, entryId, current, diff, projectId, lockKey, toast, closeWorkshop]);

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
    // draf
    draft,
    isDraftReady: !isEdit || current !== null,
    isEntryMissing,
    setDraft,
    isDuplicateName,
    diff,
    hasChanges,
    // chat
    messages: chat.messages,
    canSend,
    isLoading: chat.isLoading,
    retryStatus: chat.retryStatus,
    sendMessage,
    stop: chat.stop,
    regenerate,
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
    close: closeWorkshop,
  };
}
