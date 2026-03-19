"use client";

import { useState, useMemo } from "react";
import { getTodayMX, MONTH_NAMES } from "@/lib/agenda-helpers";

interface MiniCalendarProps {
  currentDate: string;
  onSelect: (d: string) => void;
  inline?: boolean;
}

export function MiniCalendar({ currentDate, onSelect, inline }: MiniCalendarProps) {
  const [viewYear, viewMonth] = useMemo(() => {
    const [y, m] = currentDate.split("-").map(Number);
    return [y, m - 1];
  }, [currentDate]);

  const [year, setYear] = useState(viewYear);
  const [month, setMonth] = useState(viewMonth);
  const today = useMemo(() => getTodayMX(), []);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();
  const days: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) days.push(null);
  for (let d = 1; d <= daysInMonth; d++) days.push(d);

  const prevMonth = () => {
    if (month === 0) { setMonth(11); setYear((y) => y - 1); }
    else setMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setMonth(0); setYear((y) => y + 1); }
    else setMonth((m) => m + 1);
  };

  return (
    <div className={inline
      ? "bg-surface border border-bdr rounded-xl p-4 w-full"
      : "absolute z-50 mt-2 bg-surface border border-bdr rounded-xl shadow-xl p-4 w-72"
    }>
      <div className="flex items-center justify-between mb-3">
        <button onClick={prevMonth} className="p-1 hover:bg-hover rounded">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <span className="text-sm font-medium font-heading text-txt">{MONTH_NAMES[month]} {year}</span>
        <button onClick={nextMonth} className="p-1 hover:bg-hover rounded">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sa"].map((d) => (
          <span key={d} className="text-xs text-txt-3 font-medium py-1">{d}</span>
        ))}
        {days.map((d, i) => {
          if (d === null) return <span key={`e-${i}`} />;
          const dateStr = `${year}-${(month + 1).toString().padStart(2, "0")}-${d.toString().padStart(2, "0")}`;
          const isSelected = dateStr === currentDate;
          const isToday = dateStr === today;
          return (
            <button
              key={dateStr}
              onClick={() => onSelect(dateStr)}
              className={`text-sm py-1 rounded transition ${
                isSelected
                  ? "bg-brand text-txt-inv"
                  : isToday
                  ? "bg-brand-soft text-brand font-medium"
                  : "text-txt hover:bg-hover"
              }`}
            >
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}
