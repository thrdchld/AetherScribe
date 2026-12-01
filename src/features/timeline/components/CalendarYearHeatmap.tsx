/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import type { TimelineEvent, WorldCalendar, WorldDate } from '@/src/types';
import { calendarEventOverlaps, daysInMonth, holidaysOnDate, seasonForMonth, weekdayOfFirst } from '@/src/lib/worldCalendar';
import { cn } from '@/src/lib/utils';

export function CalendarYearHeatmap({
  cal,
  events,
  era,
  year,
  onSelectDay,
}: {
  cal: WorldCalendar;
  events: readonly TimelineEvent[];
  era: number;
  year: number;
  onSelectDay: (month: number, day: number) => void;
}) {
  const wk = cal.weekdays.length;

  const eventsInThisYear = useMemo(() => {
    const lastMonth = cal.months.length;
    return events.filter(event => calendarEventOverlaps(
      event,
      { era, year, month: 1, day: 1 },
      { era, year, month: lastMonth, day: daysInMonth(cal, lastMonth) },
    ));
  }, [cal, events, era, year]);

  const holidaysCount = cal.holidays?.length ?? 0;

  return (
    <div className="space-y-4">
      {/* Stat Bar */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-xl text-xs text-slate-500 dark:text-slate-400 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <span>Total: <strong className="text-slate-800 dark:text-slate-200">{eventsInThisYear.length}</strong> peristiwa berlangsung di tahun ini</span>
          {holidaysCount > 0 && (
            <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
              <Sparkles size={12} /> {holidaysCount} festival tahunan
            </span>
          )}
        </div>
        <span className="text-[11px] italic text-slate-400">Klik sebuah tanggal untuk memperbesar ke tampilan bulan</span>
      </div>

      {/* Grid of Months */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {cal.months.map((mInfo, mIdx) => {
          const mNum = mIdx + 1;
          const mDays = daysInMonth(cal, mNum);
          const season = seasonForMonth(cal, mNum);
          const leadBlanks = wk > 0 ? Math.max(0, weekdayOfFirst(cal, era, year, mNum)) : 0;
          const firstDay: WorldDate = { era, year, month: mNum, day: 1 };
          const lastDay: WorldDate = { ...firstDay, day: mDays };
          const monthEvents = eventsInThisYear.filter(event => calendarEventOverlaps(event, firstDay, lastDay));

          return (
            <div
              key={mIdx}
              className="p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-900/50 hover:border-indigo-200 dark:hover:border-indigo-900/50 transition-colors flex flex-col justify-between"
            >
              <div>
                {/* Month Card Header */}
                <div className="flex items-center justify-between gap-1 mb-2">
                  <button
                    type="button"
                    onClick={() => onSelectDay(mNum, 1)}
                    className="font-serif font-bold text-sm text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 text-left transition-colors flex items-center gap-1.5 group cursor-pointer"
                    title={`Buka bulan ${mInfo.name}`}
                  >
                    <span className="group-hover:underline">{mInfo.name}</span>
                    {season && (
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: season.color }} title={season.name} />
                    )}
                  </button>
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    {monthEvents.length > 0 ? `${monthEvents.length} ev` : `${mDays} hr`}
                  </span>
                </div>

                {/* Weekday initials if defined */}
                {wk > 0 && (
                  <div className="grid gap-0.5 mb-1" style={{ gridTemplateColumns: `repeat(${wk}, minmax(0,1fr))` }}>
                    {cal.weekdays.map((w, wi) => (
                      <div key={wi} className="text-[8px] font-bold text-slate-400 text-center uppercase truncate">
                        {w.slice(0, 1)}
                      </div>
                    ))}
                  </div>
                )}

                {/* Mini Day Heatmap Grid */}
                <div className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${wk > 0 ? wk : 7}, minmax(0,1fr))` }}>
                  {Array.from({ length: leadBlanks }).map((_, bi) => (
                    <div key={`b-${bi}`} className="aspect-square" />
                  ))}
                  {Array.from({ length: mDays }).map((_, di) => {
                    const d = di + 1;
                    const cell: WorldDate = { era, year, month: mNum, day: d };
                    const count = monthEvents.filter(event => calendarEventOverlaps(event, cell)).length;
                    const holidays = holidaysOnDate(cal, mNum, d);

                    let bgCls = 'bg-slate-100/80 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500';
                    if (count >= 2) {
                      bgCls = 'bg-indigo-600 text-white font-bold shadow-xs';
                    } else if (count === 1) {
                      bgCls = 'bg-indigo-200 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 font-semibold border border-indigo-300 dark:border-indigo-700/60';
                    } else if (holidays.length > 0) {
                      bgCls = 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold border border-amber-300 dark:border-amber-700/80';
                    }

                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onSelectDay(mNum, d)}
                        className={cn(
                          'aspect-square rounded-[4px] text-[8px] md:text-[9px] flex items-center justify-center transition-all hover:scale-115 hover:z-10 relative cursor-pointer',
                          bgCls,
                          holidays.length > 0 && count > 0 && 'ring-1 ring-amber-400',
                        )}
                        title={`${mInfo.name} ${d}: ${count} peristiwa${holidays.length ? ` · Festival: ${holidays.map(h => h.name).join(', ')}` : ''}`}
                      >
                        {d}
                        {holidays.length > 0 && count === 0 && (
                          <span className="absolute -top-0.5 -right-0.5 w-1 h-1 rounded-full bg-amber-500" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Heatmap Legend */}
      <div className="flex items-center justify-between gap-3 flex-wrap pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-bold uppercase tracking-wider text-[10px] text-slate-400">Keterangan Heatmap:</span>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-[4px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            <span>0 peristiwa</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-[4px] bg-indigo-200 dark:bg-indigo-900/60 border border-indigo-300 dark:border-indigo-700/60" />
            <span>1 peristiwa</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-[4px] bg-indigo-600 shadow-xs" />
            <span>2+ peristiwa (padat)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-[4px] bg-rose-50 dark:bg-rose-950/40 ring-1 ring-rose-400/80" />
            <span>Rentang waktu</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-[4px] bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/80" />
            <span className="text-amber-700 dark:text-amber-300 font-medium">Hari Libur / Festival</span>
          </div>
        </div>
      </div>
    </div>
  );
}
