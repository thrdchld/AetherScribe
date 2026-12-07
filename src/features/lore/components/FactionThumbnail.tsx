import type { ReactNode } from 'react';
import { useCodexCover, useCoverUrl } from '@/src/features/codex/hooks/useCodexCover';
import { cn } from '@/src/lib/utils';

export function FactionThumbnail({ entryId, className, fit, color, fallback }: {
  entryId?: number;
  className: string;
  fit: 'contain' | 'cover';
  color?: string;
  fallback?: ReactNode;
}) {
  const url = useCoverUrl(useCodexCover(entryId, 'thumbnail'));
  return (
    <span aria-hidden="true"
      className={cn('grid shrink-0 place-items-center overflow-hidden', className, url && color && 'bg-white dark:bg-slate-900')}
      style={color ? url ? { boxShadow: `inset 0 0 0 1px ${color}` } : { backgroundColor: color } : undefined}>
      {url ? (
        <img src={url} alt="" loading="lazy" decoding="async"
          className={cn('size-full min-h-0 min-w-0', fit === 'contain' ? 'object-contain p-0.5' : 'object-cover')} />
      ) : fallback}
    </span>
  );
}
