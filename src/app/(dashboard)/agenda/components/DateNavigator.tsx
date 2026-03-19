"use client";

import { formatDateLong } from "@/lib/agenda-helpers";
import { MiniCalendar } from "./MiniCalendar";

interface DateNavigatorProps {
  currentDate: string;
  isToday: boolean;
  showCalendar: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onToggleCalendar: () => void;
  onSelectDate: (d: string) => void;
}

export function DateNavigator({
  currentDate,
  isToday,
  showCalendar,
  onPrev,
  onNext,
  onToday,
  onToggleCalendar,
  onSelectDate,
}: DateNavigatorProps) {
  return (
    <div className="relative">
      <div className="flex items-center gap-2 bg-surface rounded-xl border border-bdr shadow-sm p-2">
        <button onClick={onPrev} className="p-2 hover:bg-hover rounded-lg transition" title="Dia anterior">
          <svg className="w-5 h-5 text-txt-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <button onClick={onToggleCalendar} className="flex-1 text-center px-4 py-1 hover:bg-hover rounded-lg transition">
          <span className="text-lg font-semibold font-heading text-txt">{formatDateLong(currentDate)}</span>
        </button>

        <button onClick={onNext} className="p-2 hover:bg-hover rounded-lg transition" title="Dia siguiente">
          <svg className="w-5 h-5 text-txt-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>

        {!isToday && (
          <button onClick={onToday} className="px-3 py-1.5 text-sm bg-brand-soft text-brand-soft-text rounded-lg hover:bg-brand-soft-hover transition">
            Hoy
          </button>
        )}
      </div>

      {showCalendar && (
        <MiniCalendar currentDate={currentDate} onSelect={onSelectDate} />
      )}
    </div>
  );
}
