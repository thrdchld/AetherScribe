import type {
  WorkshopChapterSources, WorkshopEvidenceChapter, WorkshopEvidenceRequest, WorkshopScanRequest,
} from '@/src/lib/workshopSources';

type ScanResponse = { chapters: WorkshopChapterSources[] } | { error: true };

export function scanWorkshopSources(request: WorkshopEvidenceRequest, signal: AbortSignal): Promise<WorkshopEvidenceChapter[]>;
export function scanWorkshopSources(request: WorkshopScanRequest, signal: AbortSignal): Promise<WorkshopChapterSources[]>;
export function scanWorkshopSources(request: WorkshopScanRequest, signal: AbortSignal): Promise<WorkshopChapterSources[]> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('../workers/workshopSourcesWorker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      worker.terminate();
      signal.removeEventListener('abort', cancel);
    };
    const cancel = () => {
      cleanup();
      reject(signal.reason);
    };
    const fail = () => {
      cleanup();
      reject(new Error('Cuplikan naskah gagal diperiksa.'));
    };
    signal.addEventListener('abort', cancel, { once: true });
    worker.onerror = worker.onmessageerror = fail;
    worker.onmessage = ({ data }: MessageEvent<ScanResponse>) => {
      if ('error' in data) return fail();
      cleanup();
      resolve(data.chapters);
    };
    try {
      worker.postMessage(request);
    } catch {
      fail();
    }
  });
}
