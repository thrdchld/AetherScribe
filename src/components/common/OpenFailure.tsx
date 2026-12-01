export function OpenFailure({ title, onRetry }: { title: string; onRetry: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-background p-6 text-center text-foreground">
      <h2 role="alert" className="text-lg font-semibold">{title}</h2>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        Coba lagi
      </button>
    </div>
  );
}
