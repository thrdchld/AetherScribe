import type { WorkshopEvidenceRequest, WorkshopScanRequest } from '@/src/lib/workshopSources';
import { collectWorkshopEvidence, collectWorkshopSources } from '@/src/workers/workshopSources';

self.onmessage = ({ data }: MessageEvent<WorkshopScanRequest | WorkshopEvidenceRequest>) => {
  try {
    const chapters = 'evidence' in data ? collectWorkshopEvidence(data) : collectWorkshopSources(data);
    self.postMessage({ chapters });
  } catch {
    self.postMessage({ error: true });
  }
};
