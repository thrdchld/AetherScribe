import { useId, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { AlertTriangle, Check, ChevronDown, Database, Loader2, ScanText, ShieldCheck, Wand2 } from 'lucide-react';
import { ModalDialog } from '@/src/components/common/ModalDialog';
import type { CodexEntry } from '@/src/types';
import type { CategoryDef } from '@/src/lib/codexCategories';
import { cn } from '@/src/lib/utils';

interface WorkshopDraftPaneProps {
  draft: Partial<CodexEntry>;
  setDraft: Dispatch<SetStateAction<Partial<CodexEntry>>>;
  autoFill?: boolean;
  onAutoFillChange: (enabled: boolean) => void;
  categories: CategoryDef[];
  isDuplicateName: boolean;
  isHarvesting: boolean;
  onHarvest: () => void;
  isSaving: boolean;
  canSave: boolean;
  onSave: () => void;
  isAuditing: boolean;
  canAudit: boolean;
  onAudit: () => void;
  isAuditingDeep: boolean;
  canAuditDeep: boolean;
  onAuditDeep: () => void;
  mode: 'create' | 'edit';
  changedFields: ReadonlySet<string>;
}

const muted = 'text-slate-600 dark:text-slate-300';
const label = 'mb-1.5 flex items-center gap-2 text-sm font-medium';
const control = 'w-full rounded-xl border border-[var(--border-primary)] bg-background px-3 py-2 text-base focus-visible:border-indigo-500 focus-visible:ring-1 focus-visible:ring-offset-0 sm:text-sm';
const secondaryButton = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border-primary)] px-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 dark:text-indigo-300 dark:hover:bg-indigo-500/10';

function ChangedBadge() {
  return <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">diubah</span>;
}

export function WorkshopDraftPane({
  draft, setDraft, autoFill, onAutoFillChange, categories, isDuplicateName, isHarvesting, onHarvest,
  isSaving, canSave, onSave, isAuditing, canAudit, onAudit, isAuditingDeep, canAuditDeep, onAuditDeep,
  mode, changedFields,
}: WorkshopDraftPaneProps) {
  const id = useId();
  const isEdit = mode === 'edit';
  const [auditOpen, setAuditOpen] = useState(false);
  const closeAudit = useRef<HTMLButtonElement>(null);
  // Biarkan koma dan spasi tetap terlihat saat mengetik.
  const [aliasInput, setAliasInput] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState<string | null>(null);
  const category = draft.category ?? '';
  const missingName = !draft.name?.trim();
  const missingDescription = !draft.description?.trim();
  const missingFields = [missingName && 'nama', !isEdit && missingDescription && 'deskripsi'].filter(Boolean).join(' dan ');
  const showSaveHint = !!missingFields && (!isEdit || changedFields.has('name'));
  const metadataChanged = changedFields.has('aliases') || changedFields.has('tags');
  const aliases = draft.aliases ?? [];
  const tags = draft.tags ?? [];
  const metadataSummary = [aliases.length && `${aliases.length} alias`, tags.length && `${tags.length} tag`].filter(Boolean).join(' · ');
  const auditBusy = isAuditing || isAuditingDeep;
  const auditStatus = isAuditing ? 'Audit lore sedang berjalan.' : isAuditingDeep ? 'Audit naskah sedang berjalan.' : '';

  return (
    <div className="flex h-full w-full flex-col bg-[var(--bg-secondary)]">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-[var(--border-primary)] p-3.5 sm:px-4">
        <div className="flex min-w-0 items-start gap-2">
          <Database size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-300" />
          <div>
            <h3 className="text-sm font-semibold">{isEdit ? 'Profil entitas' : 'Draf Entitas'}</h3>
            {isEdit && <p role="status" className={cn('mt-0.5 text-xs', muted)}>
              {changedFields.size ? `${changedFields.size} kolom diubah` : 'Belum ada perubahan'}
            </p>}
          </div>
        </div>
        {autoFill !== undefined && (
          <button type="button" role="switch" aria-checked={autoFill} disabled={isSaving}
            onClick={() => onAutoFillChange(!autoFill)}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-xs font-medium hover:bg-[var(--bg-tertiary)] disabled:opacity-60">
            Isi draf otomatis
            <span aria-hidden="true" className={cn('relative h-4 w-7 shrink-0 rounded-full', autoFill ? 'bg-indigo-600 dark:bg-indigo-500' : 'bg-slate-500')}>
              <span className={cn('absolute left-0.5 top-0.5 size-3 rounded-full bg-white transition-transform', autoFill && 'translate-x-3')} />
            </span>
          </button>
        )}
      </header>

      <fieldset disabled={isSaving} aria-label={isEdit ? 'Sunting profil entitas' : 'Isi draf entitas'}
        className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 custom-scrollbar">
        <div>
          <label htmlFor={`${id}-name`} className={label}>
            Nama Entri * {changedFields.has('name') && <ChangedBadge />}
          </label>
          <input id={`${id}-name`} className={control} placeholder="misal: Aldric" aria-required="true"
            aria-describedby={isDuplicateName ? `${id}-duplicate` : undefined}
            value={draft.name ?? ''} onChange={event => setDraft(d => ({ ...d, name: event.target.value }))} />
          {isDuplicateName && (
            <p id={`${id}-duplicate`} className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200">
              <AlertTriangle size={13} aria-hidden="true" className="shrink-0" /> Nama ini sudah dipakai oleh entri lain.
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`${id}-category`} className={label}>
            Kategori {changedFields.has('category') && <ChangedBadge />}
          </label>
          <select id={`${id}-category`} className={control} value={category}
            onChange={event => setDraft(d => ({ ...d, category: event.target.value }))}>
            {!categories.some(item => item.slug === category) && (
              <option value={category} disabled>{category || 'Kategori belum dipilih'}</option>
            )}
            {categories.map(item => <option key={item.slug} value={item.slug}>{item.label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor={`${id}-description`} className={label}>
            Deskripsi (Markdown){!isEdit && ' *'} {changedFields.has('description') && <ChangedBadge />}
          </label>
          <textarea id={`${id}-description`} className={cn(control, 'block min-h-36 resize-y py-2.5 font-serif leading-relaxed')}
            placeholder={isEdit || !autoFill ? 'Tulis deskripsi entri.' : 'Hasil diskusi muncul di sini. Kamu juga bisa menulis sendiri.'}
            aria-required={!isEdit} value={draft.description ?? ''}
            onChange={event => setDraft(d => ({ ...d, description: event.target.value }))} />
          {!isEdit && (
            <button type="button" onClick={onHarvest} disabled={isHarvesting || missingName}
              className="mt-1 inline-flex min-h-9 items-center gap-2 rounded-lg px-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
              title={missingName ? 'Isi nama entri terlebih dahulu' : undefined}>
              {isHarvesting ? <Loader2 size={14} aria-hidden="true" className="animate-spin" /> : <Wand2 size={14} aria-hidden="true" />}
              {isHarvesting ? 'Menarik dari diskusi…' : 'Tarik dari diskusi'}
            </button>
          )}
        </div>

        <details className="group rounded-xl border border-[var(--border-primary)] bg-background">
          <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 rounded-xl px-3 py-2 text-sm font-medium hover:bg-[var(--bg-tertiary)] [&::-webkit-details-marker]:hidden">
            Alias dan tag {metadataChanged && <ChangedBadge />}
            {metadataSummary && <span className={cn('text-xs', muted)}>{metadataSummary}</span>}
            <ChevronDown size={16} aria-hidden="true" className="ml-auto shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-3 border-t border-[var(--border-primary)] px-3 py-3">
            <div>
              <label htmlFor={`${id}-aliases`} className={label}>Alias {changedFields.has('aliases') && <ChangedBadge />}</label>
              <input id={`${id}-aliases`} className={control} placeholder="Pisahkan dengan koma"
                value={aliasInput ?? aliases.join(', ')} onBlur={() => setAliasInput(null)} onChange={event => {
                  const text = event.target.value;
                  setAliasInput(text);
                  setDraft(d => ({ ...d, aliases: text.split(',').map(alias => alias.trim()).filter(Boolean) }));
                }} />
            </div>
            <div>
              <label htmlFor={`${id}-tags`} className={label}>Tag {changedFields.has('tags') && <ChangedBadge />}</label>
              <input id={`${id}-tags`} className={control} placeholder="Pisahkan dengan koma (misal: protagonis)"
                value={tagInput ?? tags.join(', ')} onBlur={() => setTagInput(null)} onChange={event => {
                  const text = event.target.value;
                  setTagInput(text);
                  setDraft(d => ({ ...d, tags: text.split(',').map(tag => tag.trim()).filter(Boolean) }));
                }} />
            </div>
          </div>
        </details>
      </fieldset>

      <footer className="shrink-0 space-y-2 border-t border-[var(--border-primary)] px-3.5 py-3 sm:px-4">
        {showSaveHint && <p className={cn('text-xs', muted)}>Isi {missingFields} untuk menyimpan.</p>}
        {auditBusy && <p role="status" className={cn('text-xs', muted)}>{auditStatus}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setAuditOpen(true)} disabled={isSaving} aria-haspopup="dialog" className={secondaryButton}>
            <ShieldCheck size={15} aria-hidden="true" /> Audit
          </button>
          <button type="button" onClick={onSave} disabled={!canSave}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-600">
            {isSaving ? <Loader2 size={15} aria-hidden="true" className="animate-spin" /> : <Check size={15} aria-hidden="true" />}
            {isSaving ? 'Menyimpan…' : isEdit ? 'Simpan perubahan' : 'Simpan ke Codex'}
          </button>
        </div>
      </footer>

      {auditOpen && (
        <ModalDialog titleId={`${id}-audit-title`} descriptionId={`${id}-audit-description`}
          initialFocus={closeAudit} onClose={() => setAuditOpen(false)} className="max-w-sm" closeOnBackdrop>
          <div className="max-h-[85dvh] space-y-3 overflow-y-auto rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-4 text-foreground">
            <div className="flex items-center justify-between gap-2">
              <h3 id={`${id}-audit-title`} className="text-base font-semibold">Audit konsistensi</h3>
              <button ref={closeAudit} type="button" onClick={() => setAuditOpen(false)}
                className="min-h-9 rounded-lg px-2 text-sm font-medium hover:bg-[var(--bg-tertiary)]">Tutup</button>
            </div>
            <p id={`${id}-audit-description`} className={cn('text-sm', muted)}>Hasil audit tampil di obrolan.</p>
            {missingName || missingDescription ? (
              <p className={cn('rounded-lg bg-[var(--bg-tertiary)] px-3 py-2 text-xs', muted)}>Isi nama dan deskripsi sebelum menjalankan audit.</p>
            ) : !canAudit && (
              <p role="status" className={cn('text-xs', muted)}>{auditStatus || 'Tunggu proses diskusi selesai.'}</p>
            )}
            <div className="space-y-2">
              <button type="button" disabled={!canAudit || isSaving || isHarvesting}
                onClick={() => { setAuditOpen(false); onAudit(); }} className={cn(secondaryButton, 'w-full justify-start py-2 text-left')}>
                <ShieldCheck size={17} aria-hidden="true" className="shrink-0" />
                <span><span className="block">Audit lore</span>
                  <span className={cn('block text-xs font-normal', muted)}>Bandingkan dengan Codex, Story Bible, dan relasi.</span></span>
              </button>
              <button type="button" disabled={!canAuditDeep || isSaving || isHarvesting}
                onClick={() => { setAuditOpen(false); onAuditDeep(); }} className={cn(secondaryButton, 'w-full justify-start py-2 text-left')}>
                <ScanText size={17} aria-hidden="true" className="shrink-0" />
                <span><span className="block">Audit naskah</span>
                  <span className={cn('block text-xs font-normal', muted)}>Bandingkan dengan kutipan bab yang menyebut entri.</span></span>
              </button>
              {canAudit && !canAuditDeep && <p className={cn('px-1 text-xs', muted)}>Tambahkan bab untuk memakai Audit naskah.</p>}
            </div>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
