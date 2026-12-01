/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2, Book, ChevronRight, X } from 'lucide-react';
import { db } from '@/src/db';
import { useProject } from '@/src/contexts/ProjectContext';
import { useUI } from '@/src/contexts/UIContext';
import { motion } from 'motion/react';
import { ModalDialog } from '@/src/components/common/ModalDialog';

export function ProjectManagerModal() {
  const { 
    projectId: currentProjectId,
    switchProject,
    createProject,
    deleteProject
  } = useProject();

  const { isProjectManagerOpen, setIsProjectManagerOpen } = useUI();

  const projects = useLiveQuery(() => db.projects.orderBy('lastOpened').reverse().toArray());
  const [newProjectName, setNewProjectName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  if (!isProjectManagerOpen) return null;

  const onClose = () => {
    setErrorMessage('');
    setIsProjectManagerOpen(false);
  };

  const runProjectAction = async (action: () => Promise<void>, errorMessage: string) => {
    if (isSaving) return;
    setErrorMessage('');
    setIsSaving(true);
    try {
      await action();
    } catch {
      setErrorMessage(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    const name = newProjectName.trim();
    if (!name) return;
    void runProjectAction(async () => {
      await createProject(name);
      setNewProjectName('');
      setIsCreating(false);
    }, 'Gagal membuat naskah. Silakan coba lagi.');
  };

  return (
    <ModalDialog titleId={titleId} descriptionId={descriptionId} initialFocus={closeRef} onClose={onClose} busy={isSaving} closeOnBackdrop className="max-w-2xl rounded-xl">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full bg-background rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90dvh] overflow-hidden"
      >
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 id={titleId} className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Book className="text-indigo-500" size={24} />
              Naskah Anda
            </h2>
            <p id={descriptionId} className="text-sm text-slate-500 mt-1">Kelola dan beralih antar proyek tulisan Anda.</p>
          </div>
          <button 
            ref={closeRef}
            type="button"
            aria-label="Tutup"
            disabled={isSaving}
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 gap-3">
            {projects?.map((p) => (
              <div 
                key={p.id}
                className={`group relative p-4 rounded-xl border transition-all duration-200 ${
                  currentProjectId === p.id 
                    ? 'bg-indigo-50/50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800 ring-1 ring-indigo-500/20' 
                    : 'bg-white dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700'
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className={`p-3 rounded-lg ${
                      currentProjectId === p.id ? 'bg-indigo-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}>
                      <Book size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {p.name}
                        </h3>
                        {currentProjectId === p.id && (
                          <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded">
                            Aktif
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Terakhir dibuka {new Date(p.lastOpened).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {confirmDeleteId === p.id ? (
                      <div className="flex items-center gap-1.5 bg-red-50 dark:bg-red-950/20 p-1 rounded-lg border border-red-200 dark:border-red-900/40">
                        <span className="text-[10px] font-bold text-red-600 dark:text-red-400 px-1.5">
                          Hapus?
                        </span>
                        <button
                          disabled={isSaving}
                          onClick={() => void runProjectAction(async () => {
                            await deleteProject(p.id!);
                            setConfirmDeleteId(null);
                          }, 'Gagal menghapus naskah. Periksa status simpan di editor, lalu coba lagi.')}
                          className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-md text-[11px] font-semibold transition-colors"
                        >
                          Konfirmasi
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isSaving}
                          className="px-2.5 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-md text-[11px] font-semibold transition-colors"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <>
                        {currentProjectId !== p.id && (
                          <button 
                            disabled={isSaving}
                            onClick={() => void runProjectAction(() => switchProject(p.id!), 'Gagal beralih naskah. Periksa status simpan di editor, lalu coba lagi.')}
                            className="flex items-center gap-2 px-3 py-1.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white rounded-lg text-xs font-medium transition-colors"
                          >
                            Ganti
                            <ChevronRight size={14} />
                          </button>
                        )}
                        {projects && projects.length > 1 && (
                          <button 
                            onClick={() => setConfirmDeleteId(p.id!)}
                            disabled={isSaving}
                            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-all"
                            title="Hapus Naskah"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800">
          {errorMessage && <p role="alert" className="mb-3 text-sm text-red-700 dark:text-red-300">{errorMessage}</p>}
          {!isCreating ? (
            <button 
              onClick={() => setIsCreating(true)}
              disabled={isSaving}
              className="w-full py-3 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center gap-2 text-slate-500 hover:text-indigo-600 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all group"
            >
              <Plus size={18} className="group-hover:scale-110 transition-transform" />
              <span className="font-medium text-sm">Buat Naskah Baru</span>
            </button>
          ) : (
            <form onSubmit={handleCreate} className="space-y-3">
              <input 
                autoFocus
                type="text"
                aria-label="Judul Naskah"
                disabled={isSaving}
                placeholder="Judul Naskah..."
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                className="w-full bg-background border border-indigo-200 dark:border-indigo-800 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
              <div className="flex items-center gap-2">
                <button 
                  type="submit"
                  disabled={!newProjectName.trim() || isSaving}
                  className="flex-1 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg text-sm transition-all"
                >
                  Buat Naskah
                </button>
                <button 
                  type="button"
                  onClick={() => setIsCreating(false)}
                  disabled={isSaving}
                  className="px-4 py-2.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-sm transition-all"
                >
                  Batal
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </ModalDialog>
  );
}
