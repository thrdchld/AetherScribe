import { useState } from 'react';
import { Dices } from 'lucide-react';
import { generatePhonetic, PALETTE_PRESETS } from '@/src/lib/nameForge';

const styles = PALETTE_PRESETS.filter(p => p.id === 'flowing' || p.id === 'harsh');

export function NameIdeas({ onChoose }: { onChoose: (name: string) => void }) {
  const [ideas, setIdeas] = useState<{ style: typeof styles[number]; names: string[] } | null>(null);

  function suggest(preset: typeof styles[number]) {
    setIdeas({ style: preset, names: generatePhonetic(preset.palette, 6) });
  }

  return (
    <div className="mt-2 text-xs">
      <button type="button" aria-expanded={!!ideas}
        className="inline-flex items-center gap-1.5 py-1 font-medium text-indigo-700 dark:text-indigo-300"
        onClick={() => ideas ? setIdeas(null) : suggest(styles[0])}>
        <Dices size={15} /> Cari ide nama
      </button>
      {ideas && (
        <div className="mt-1 space-y-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <div role="group" aria-label="Gaya bunyi" className="flex flex-wrap gap-2">
            {styles.map(preset => (
              <button key={preset.id} type="button" aria-pressed={ideas.style.id === preset.id}
                className="rounded-md border border-slate-300 px-2 py-1.5 aria-pressed:border-indigo-600 aria-pressed:bg-indigo-600 aria-pressed:text-white dark:border-slate-600"
                onClick={() => suggest(preset)}>
                {preset.id === 'flowing' ? 'Lembut' : 'Keras'}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Pilihan nama" className="flex flex-wrap gap-2">
            {ideas.names.map(name => (
              <button key={name} type="button"
                className="max-w-full break-all rounded-md bg-slate-100 px-2 py-1.5 hover:underline dark:bg-slate-800"
                onClick={() => { onChoose(name); setIdeas(null); }}>
                {name}
              </button>
            ))}
          </div>
          <button type="button" className="py-1 font-medium text-indigo-700 dark:text-indigo-300"
            onClick={() => suggest(ideas.style)}>
            Cari lagi
          </button>
        </div>
      )}
    </div>
  );
}
