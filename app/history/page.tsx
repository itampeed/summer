"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { AuthGuard } from "@/components/AuthGuard";
import { useAuth } from "@/lib/auth";
import {
  subscribeClass,
  getDaysInRange,
  completionPctOf,
} from "@/lib/firestore";
import type { Task, DayDoc } from "@/lib/types";
import { CATEGORY_META } from "@/lib/types";
import {
  lastNDates,
  formatShortDate,
  formatDateLong,
  formatTime,
} from "@/lib/dateUtils";

function HistoryInner() {
  const { profile } = useAuth();
  const [range, setRange] = useState<7 | 14 | 30>(14);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [daysMap, setDaysMap] = useState<Record<string, DayDoc>>({});
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const dates = useMemo(() => lastNDates(range), [range]);

  useEffect(() => {
    if (!profile?.classId) {
      setTasks([]);
      return;
    }
    const unsub = subscribeClass(profile.classId, (c) => setTasks(c?.tasks ?? []));
    return () => unsub();
  }, [profile?.classId]);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      const map = await getDaysInRange(profile.uid, dates);
      setDaysMap(map);
    })();
  }, [profile, dates]);

  const chartData = useMemo(
    () =>
      dates.map((iso) => ({
        date: iso,
        label: formatShortDate(iso),
        pct: daysMap[iso] ? completionPctOf(daysMap[iso], tasks.length) : 0,
      })),
    [dates, daysMap, tasks]
  );

  const selectedDay = selectedDate ? daysMap[selectedDate] : null;
  const tasksById = useMemo(
    () => Object.fromEntries(tasks.map((t) => [t.id, t])),
    [tasks]
  );

  if (!profile) return null;

  return (
    <main className="min-h-screen bg-gradient-to-b from-sky-50 via-slate-50 to-slate-50 pb-12">
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <div className="mb-6 flex items-center gap-2">
          <Link
            href="/"
            className="rounded-xl p-2 text-slate-500 transition hover:bg-white hover:text-slate-900"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">Your history</h1>
        </div>

        <div className="mb-4 flex gap-2">
          {([7, 14, 30] as const).map((n) => (
            <button
              key={n}
              onClick={() => setRange(n)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                range === n
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
              }`}
            >
              Last {n} days
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">
            Completion %
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  unit="%"
                />
                <Tooltip
                  formatter={(v) => [`${v}%`, "Complete"]}
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid #e2e8f0",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="pct"
                  stroke="#0f172a"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#0f172a" }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">By day</h2>
          <div className="space-y-1.5">
            {[...dates].reverse().map((iso) => {
              const d = daysMap[iso];
              const done = d ? Object.keys(d.checks).length : 0;
              const total = tasks.length;
              const pct = total ? Math.round((done / total) * 100) : 0;
              const open = selectedDate === iso;
              return (
                <div key={iso}>
                  <button
                    onClick={() => setSelectedDate(open ? null : iso)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition ${
                      open ? "bg-slate-100" : "hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex-1 text-sm font-medium text-slate-700">
                      {formatDateLong(iso)}
                    </span>
                    <span className="text-xs text-slate-500">
                      {done}/{total}
                    </span>
                    <span className="w-12 text-right text-xs font-semibold text-slate-700">
                      {pct}%
                    </span>
                  </button>
                  {open && d && (
                    <div className="mt-1 mb-2 ml-3 space-y-1 border-l-2 border-slate-200 pl-3 animate-fade-in">
                      {tasks.length === 0 && (
                        <p className="text-xs text-slate-400">No tasks defined.</p>
                      )}
                      {tasks.map((t) => {
                        const c = d.checks[t.id];
                        const meta = CATEGORY_META[t.category];
                        return (
                          <div
                            key={t.id}
                            className="flex items-center gap-2 text-xs"
                          >
                            <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                            <span className="text-base">{t.emoji}</span>
                            <span
                              className={`flex-1 ${
                                c ? "text-slate-800" : "text-slate-400 line-through"
                              }`}
                            >
                              {t.title}
                            </span>
                            {c && (
                              <span className="text-[10px] text-emerald-700">
                                ✓ {formatTime(c.at)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {d.note && (
                        <div className="mt-2 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
                          📝 {d.note}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function HistoryPage() {
  return (
    <AuthGuard mode="student">
      <HistoryInner />
    </AuthGuard>
  );
}
