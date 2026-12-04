import React, { useId, useState } from 'react';
import { Wand2, Check, AlertTriangle, Loader2, Database, ShieldCheck, ScanText } from 'lucide-react';
import { CodexEntry, CodexCategory } from '@/src/types';
import { cn } from '@/src/lib/utils';
import type { CategoryDef } from '@/src/lib/codexCategories';

interface WorkshopDraftPaneProps {
  draft: Partial<CodexEntry>;
  setDraft: React.Dispatch<React.SetStateAction<Partial<CodexEntry>>>;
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
  /** 'edit' menampilkan badge perubahan per-field & label tombol "Simpan perubahan". */
  mode: 'create' | 'edit';
  /** Nama field yang berbeda dari entri asli (mode edit). */
  changedFields: Set<string>;
}

/** Badge kecil penanda field yang berubah dari entri asli. */
function ChangedBadge() {
  return (
    <span className="text-[9px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-500 bg-amber-50 dark:bg-amber-900/30 px-1.5 py-0.5 rounded">
      diubah
    </span>
  );
}

/**
 * Formulir draf Codex di samping diskusi. Mode edit dimuat dari entri yang sudah ada.
 */
export function WorkshopDraftPane({
  draft,
  setDraft,
  categories,
  isDuplicateName,
  isHarvesting,
  onHarvest,
  isSaving,
  canSave,
  onSave,
  isAuditing,
  canAudit,
  onAudit,
  isAuditingDeep,
  canAuditDeep,
  onAuditDeep,
  mode,
  changedFields,
}: WorkshopDraftPaneProps) {
  const inputId = useId();
  const isEdit = mode === 'edit';
  // Simpan teks saat mengetik agar koma terakhir tetap ada sebelum nilai berikutnya.
  const [aliasInput, setAliasInput] = useState(() => draft.aliases?.join(', ') ?? '');
  const [tagInput, setTagInput] = useState(() => draft.tags?.join(', ') ?? '');
  const hasOriginalCategory = categories.some(category => category.slug === draft.category);
  return (
    <div className="w-full md:w-[380px] shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-full">
      <div className="h-14 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 px-5 bg-slate-50 dark:bg-slate-800/50 shrink-0">
        <Database size={16} className="text-indigo-500" />
        <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200 tracking-tight">Draf Entitas</h3>
      </div>

      <fieldset disabled={isEdit && isSaving} className="min-w-0 flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
        {isEdit && (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Sunting sendiri kolom yang ingin kamu ubah. Usulan AI muncul di Diskusi.
          </p>
        )}
        <div>
          <label htmlFor={`${inputId}-name`} className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Nama Entri * {changedFields.has('name') && <ChangedBadge />}
          </label>
          <input
            id={`${inputId}-name`}
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow dark:text-slate-100"
            placeholder="misal: Aldric"
            value={draft.name ?? ''}
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
          />
          {isDuplicateName && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-500">
              <AlertTriangle size={12} className="shrink-0" />
              Sudah ada entri dengan nama ini — nama ganda bisa membingungkan injeksi konteks AI.
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`${inputId}-category`} className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Kategori {changedFields.has('category') && <ChangedBadge />}
          </label>
          <select
            id={`${inputId}-category`}
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow dark:text-slate-100"
            value={isEdit ? draft.category ?? '' : draft.category}
            onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value as CodexCategory }))}
          >
            {isEdit && !hasOriginalCategory && (
              <option value={draft.category ?? ''} disabled>{draft.category || 'Kategori belum dipilih'}</option>
            )}
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>{cat.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${inputId}-aliases`} className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Alias {changedFields.has('aliases') && <ChangedBadge />}
          </label>
          <input
            id={`${inputId}-aliases`}
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow dark:text-slate-100"
            placeholder="Pisahkan dengan koma"
            value={isEdit ? aliasInput : draft.aliases?.join(', ') ?? ''}
            onChange={(e) => {
              const text = e.target.value;
              if (isEdit) setAliasInput(text);
              setDraft(d => ({ ...d, aliases: text.split(',').map(alias => alias.trim()).filter(Boolean) }));
            }}
          />
        </div>

        <div>
          <label htmlFor={`${inputId}-tags`} className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Tag {changedFields.has('tags') && <ChangedBadge />}
          </label>
          <input
            id={`${inputId}-tags`}
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow dark:text-slate-100"
            placeholder="Pisahkan dengan koma (misal: protagonis)"
            value={isEdit ? tagInput : draft.tags?.join(', ') ?? ''}
            onChange={(e) => {
              const text = e.target.value;
              if (isEdit) setTagInput(text);
              setDraft(d => ({ ...d, tags: text.split(',').map(tag => tag.trim()).filter(Boolean) }));
            }}
          />
        </div>

        <div className="flex flex-col">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor={`${inputId}-description`} className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Deskripsi (Markdown){!isEdit && ' *'} {changedFields.has('description') && <ChangedBadge />}
            </label>
            {!isEdit && <button
              type="button"
              onClick={onHarvest}
              disabled={isHarvesting || !draft.name?.trim()}
              className={cn(
                'flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider px-3 py-1 rounded-full transition-all border',
                isHarvesting
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-transparent animate-pulse'
                  : 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 disabled:opacity-50 disabled:cursor-not-allowed'
              )}
              title={!draft.name?.trim() ? 'Isi Nama terlebih dahulu' : 'Ringkas diskusi menjadi field entri menggunakan AI'}
            >
              <Wand2 size={12} className={isHarvesting ? 'animate-spin' : ''} />
              {isHarvesting ? 'Menarik...' : 'Tarik dari diskusi'}
            </button>}
          </div>
          <textarea
            id={`${inputId}-description`}
            className="w-full min-h-[200px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow dark:text-slate-100 resize-y font-serif leading-relaxed"
            placeholder={isEdit ? 'Tulis deskripsi entri.' : 'Hasil diskusi muncul di sini — atau tulis sendiri. Deskripsi inilah yang dibaca AI sebagai lore.'}
            value={draft.description ?? ''}
            onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
          />
        </div>
      </fieldset>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 shrink-0 space-y-2">
        <div className="flex gap-2">
          <button
            onClick={onAudit}
            disabled={!canAudit}
            className="flex-1 px-3 py-2 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 text-[11px] font-bold uppercase tracking-wider rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
            title="Periksa entri ini terhadap Codex, Story Bible & relasi (tanpa membaca isi bab)"
          >
            {isAuditing ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
            {isAuditing ? 'Mengaudit...' : 'Audit'}
          </button>
          <button
            onClick={onAuditDeep}
            disabled={!canAuditDeep}
            className="flex-1 px-3 py-2 bg-white dark:bg-slate-800 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-800/60 text-[11px] font-bold uppercase tracking-wider rounded-lg hover:bg-violet-50 dark:hover:bg-violet-900/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
            title="Bandingkan entri dengan prosa bab tempat entitas muncul (memakai token bab)"
          >
            {isAuditingDeep ? <Loader2 size={14} className="animate-spin" /> : <ScanText size={14} />}
            {isAuditingDeep ? 'Menyisir...' : 'Mendalam'}
          </button>
        </div>
        <button
          onClick={onSave}
          disabled={!canSave}
          className="w-full px-5 py-2.5 bg-indigo-600 text-white text-sm font-bold rounded-lg shadow-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
        >
          {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          {isSaving ? 'Menyimpan...' : mode === 'edit' ? 'Simpan perubahan' : 'Simpan ke Codex'}
        </button>
      </div>
    </div>
  );
}
