const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export function WorkshopActivityDate({ timestamp, className }: { timestamp: number; className?: string }) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return null;
  return <time dateTime={date.toISOString()} className={className}>{dateFormat.format(date)}</time>;
}
