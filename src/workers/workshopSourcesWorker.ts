import type { WorkshopScanRequest } from '@/src/lib/workshopSources';
import { collectWorkshopSources } from '@/src/workers/workshopSources';

self.onmessage = ({ data }: MessageEvent<WorkshopScanRequest>) => {
  try {
    self.postMessage({ chapters: collectWorkshopSources(data) });
  } catch {
    self.postMessage({ error: true });
  }
};
