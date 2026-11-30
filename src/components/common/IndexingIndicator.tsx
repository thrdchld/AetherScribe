import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Loader2, Database } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { isContextProgress, record } from '@/src/services/contextProtocol';

type IndexingStatus = { label: string; progress?: number; active: boolean };

export function IndexingIndicator({ inline = false }: { inline?: boolean }) {
  const [status, setStatus] = useState<IndexingStatus | null>(null);

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const show = (next: IndexingStatus) => {
      clearTimeout(hideTimer);
      setStatus(next);
      if (!next.active) hideTimer = setTimeout(() => setStatus(null), 3000);
    };
    const handleProgress = (e: Event) => {
      const payload = (e as CustomEvent<unknown>).detail;
      if (!isContextProgress(payload)) return;

      if (payload.type === 'model_download' && record(payload.info)) {
        const { status: phase, progress } = payload.info;
        if (phase === 'initiate') show({ label: 'Initializing AI models...', active: true });
        if (phase === 'download' || phase === 'progress') {
          show({ label: 'Downloading models...', active: true, progress: typeof progress === 'number' ? Math.round(progress) : undefined });
        }
      } else if (payload.type === 'model_ready') {
        show({ label: 'Model loaded.', active: false });
      } else if (payload.type === 'model_error') {
        show({ label: 'Failed to load AI models.', active: false });
      } else if (payload.type === 'embedding_start') {
        show({ label: 'Indexing Lore...', active: true });
      } else if (payload.type === 'embedding_progress') {
        const { completed, total } = payload;
        show({ label: 'Generating Embeddings...', active: true, progress: total ? Math.round((completed / total) * 100) : undefined });
      } else if (payload.type === 'embedding_done') {
        show({ label: 'Indexing Complete.', active: false, progress: 100 });
      }
    };

    window.addEventListener('semantic-indexing-progress', handleProgress);
    return () => {
      clearTimeout(hideTimer);
      window.removeEventListener('semantic-indexing-progress', handleProgress);
    };
  }, []);

  const progress = status?.progress ?? 0;

  return (
    <AnimatePresence>
      {status && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="status"
          className={cn(
            'relative flex shrink-0 items-center gap-3 overflow-hidden border-t border-slate-200 bg-white px-4 py-2 text-slate-800 dark:border-slate-700/50 dark:bg-slate-800 dark:text-white',
            !inline && 'lg:pointer-events-none lg:fixed lg:bottom-6 lg:right-6 lg:z-[9999] lg:min-w-[200px] lg:rounded-xl lg:border lg:py-3 lg:shadow-lg',
          )}
        >
           <div 
             className="absolute bottom-0 left-0 h-1 bg-indigo-500 transition-all duration-300 ease-out" 
             style={{ width: `${progress}%` }} 
           />
           <div className="relative">
             <Database className="w-5 h-5 text-indigo-400" />
             {status.active && (
               <Loader2 className="w-3 h-3 animate-spin text-indigo-500 absolute -bottom-1 -right-1 bg-white dark:bg-slate-800 rounded-full" />
             )}
           </div>
           
           <div className="flex flex-col">
             <span className="text-sm font-medium pr-4">{status.label}</span>
             {progress > 0 && progress < 100 && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {progress}% complete
                </span>
             )}
           </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
