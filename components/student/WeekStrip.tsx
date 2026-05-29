"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getDaysInRange } from "@/lib/firestore";
import { lastNDates, daysAgoISO } from "@/lib/dateUtils";

export function WeekStrip({
  uid,
  totalTasks,
  refreshKey,
}: {
  uid: string;
  totalTasks: number;
  refreshKey: number;
}) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const dates = lastNDates(7);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const days = await getDaysInRange(uid, dates);
      if (cancelled) return;
      const c: Record<string, number> = {};
      for (const d of dates) c[d] = Object.keys(days[d]?.checks ?? {}).length;
      setCounts(c);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, refreshKey]);

  const today = daysAgoISO(0);

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-700">This week</h3>
        <Link
          href="/history"
          className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          History <ChevronRight className="h-3 w-3" />
        </Link>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {dates.map((iso) => {
          const [y, m, d] = iso.split("-").map(Number);
          const date = new Date(y, m - 1, d);
          const done = counts[iso] ?? 0;
          const pct = totalTasks > 0 ? Math.round((done / totalTasks) * 100) : 0;
          const isToday = iso === today;
          const color =
            pct === 0
              ? "bg-slate-100 text-slate-400"
              : pct < 50
              ? "bg-amber-100 text-amber-700"
              : pct < 100
              ? "bg-emerald-100 text-emerald-700"
              : "bg-emerald-500 text-white";
          return (
            <div key={iso} className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-medium uppercase text-slate-400">
                {date
                  .toLocaleDateString(undefined, { weekday: "short" })
                  .slice(0, 3)}
              </span>
              <div
                className={`flex h-10 w-full items-center justify-center rounded-lg text-sm font-bold transition ${color} ${
                  isToday ? "ring-2 ring-slate-900 ring-offset-2" : ""
                }`}
                title={`${pct}% complete`}
              >
                {date.getDate()}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
