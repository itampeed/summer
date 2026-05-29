"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts";
import { ChevronLeft, Flame, CheckCircle2, Target, Mail, X, Clock, Lock, Trophy } from "lucide-react";
import {
  getStudent,
  subscribeClass,
  getDaysInRange,
  computeStreakFromDays,
  completionPctOf,
} from "@/lib/firestore";
import type { Task, DayDoc, UserProfile } from "@/lib/types";
import { CATEGORY_META } from "@/lib/types";
import {
  lastNDates,
  formatShortDate,
  formatDateLong,
  formatTime,
} from "@/lib/dateUtils";
import { StatTile } from "@/components/admin/StatTile";
import { evaluateAchievements, TIER_STYLES } from "@/lib/achievements";
import { useAuth } from "@/lib/auth";

const CAT_COLORS: Record<string, string> = {
  study: "#3b82f6",
  health: "#10b981",
  spiritual: "#8b5cf6",
  personal: "#f59e0b",
  fun: "#ec4899",
};

export default function StudentDetailPage() {
  const { uid } = useParams<{ uid: string }>();
  const { role, profile: viewerProfile } = useAuth();
  const [student, setStudent] = useState<UserProfile | null | undefined>(undefined);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [days, setDays] = useState<Record<string, DayDoc>>({});
  const [range, setRange] = useState<7 | 14 | 30>(14);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const dates = useMemo(() => lastNDates(range), [range]);

  useEffect(() => {
    if (!uid) return;
    getStudent(uid).then(setStudent);
  }, [uid]);

  // Tasks come from the student's class
  useEffect(() => {
    if (!student?.classId) {
      setTasks([]);
      return;
    }
    const unsub = subscribeClass(student.classId, (c) => setTasks(c?.tasks ?? []));
    return () => unsub();
  }, [student?.classId]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const map = await getDaysInRange(uid, dates);
      setDays(map);
    })();
  }, [uid, dates]);

  /* ----- derived stats ----- */

  const streak = useMemo(
    () => computeStreakFromDays(days, [...dates].reverse()),
    [days, dates]
  );

  const totalChecks = useMemo(() => {
    let n = 0;
    for (const d of dates) n += Object.keys(days[d]?.checks ?? {}).length;
    return n;
  }, [days, dates]);

  const avgPct = useMemo(() => {
    if (tasks.length === 0) return 0;
    const total = tasks.length * dates.length;
    return total > 0 ? Math.round((totalChecks / total) * 100) : 0;
  }, [totalChecks, tasks, dates]);

  const activeDays = useMemo(
    () =>
      dates.filter((d) => Object.keys(days[d]?.checks ?? {}).length > 0).length,
    [days, dates]
  );

  const chartData = useMemo(
    () =>
      dates.map((iso) => ({
        date: iso,
        label: formatShortDate(iso),
        pct: days[iso] ? completionPctOf(days[iso], tasks.length) : 0,
      })),
    [dates, days, tasks]
  );

  /* per-task completion for this student */
  const perTaskData = useMemo(() => {
    return tasks.map((t) => {
      let count = 0;
      for (const d of dates) {
        if (days[d]?.checks?.[t.id]) count++;
      }
      return {
        name: t.title.length > 22 ? t.title.slice(0, 21) + "…" : t.title,
        emoji: t.emoji,
        pct: dates.length > 0 ? Math.round((count / dates.length) * 100) : 0,
        completed: count,
        category: t.category,
      };
    });
  }, [tasks, dates, days]);

  /* time-of-day histogram for this student */
  const hourlyData = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, h) => ({
      hour: `${h}`,
      label: h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`,
      count: 0,
    }));
    for (const d of dates) {
      const checks = days[d]?.checks ?? {};
      for (const id in checks) {
        const at = checks[id]?.at;
        if (!at) continue;
        const h = new Date(at).getHours();
        buckets[h].count++;
      }
    }
    return buckets;
  }, [dates, days]);

  /* achievements (computed against the visible range) */
  const achievements = useMemo(
    () => evaluateAchievements(days, tasks),
    [days, tasks]
  );

  /* mood distribution */
  const moodCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const d of dates) {
      const m = days[d]?.mood;
      if (m) counts[m] = (counts[m] || 0) + 1;
    }
    return counts;
  }, [dates, days]);

  if (student === undefined) {
    return <div className="text-sm text-slate-400">Loading…</div>;
  }

  if (student === null) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/students"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
        >
          <ChevronLeft className="h-4 w-4" /> Back to students
        </Link>
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Student not found.
        </div>
      </div>
    );
  }

  // Teacher access guard: can only view students in their own class
  if (
    role === "teacher" &&
    (!viewerProfile?.classId || student.classId !== viewerProfile.classId)
  ) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/students"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
        >
          <ChevronLeft className="h-4 w-4" /> Back to students
        </Link>
        <div className="rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50 p-12 text-center">
          <p className="text-sm font-semibold text-rose-900">
            This student isn&apos;t in your class.
          </p>
          <p className="mt-1 text-xs text-rose-700">
            You can only view students assigned to your class.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/admin/students"
          className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> All students
        </Link>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{student.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="font-mono font-semibold">{student.regNumber}</span>
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3 w-3" />
                {student.email}
              </span>
            </div>
          </div>
          <div className="flex gap-1.5">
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
                {n} days
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label="Current streak"
          value={`${streak}`}
          sub={streak === 1 ? "day" : "days"}
          accent="rose"
        />
        <StatTile
          label="Avg completion"
          value={`${avgPct}%`}
          sub={`last ${range} days`}
          accent="emerald"
        />
        <StatTile
          label="Active days"
          value={`${activeDays}/${range}`}
          sub="days with activity"
          accent="sky"
        />
        <StatTile
          label="Tasks done"
          value={totalChecks}
          sub={`across ${range} days`}
          accent="amber"
        />
      </div>

      {/* Completion trend */}
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Target className="h-4 w-4 text-slate-400" />
          Completion trend
        </h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
            >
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
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Per-task completion */}
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <CheckCircle2 className="h-4 w-4 text-slate-400" />
            Per-task completion (% of days)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={perTaskData}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  unit="%"
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  width={140}
                />
                <Tooltip
                  formatter={(v) => [`${v}%`, "Done"]}
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid #e2e8f0",
                  }}
                />
                <Bar dataKey="pct" radius={[0, 4, 4, 0]}>
                  {perTaskData.map((d, i) => (
                    <Cell key={i} fill={CAT_COLORS[d.category]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Time of day */}
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Flame className="h-4 w-4 text-slate-400" />
            When they check tasks
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={hourlyData}
                margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  interval={2}
                />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid #e2e8f0",
                  }}
                />
                <Bar dataKey="count" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Achievements */}
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Trophy className="h-4 w-4 text-amber-500" />
          Achievements
          <span className="text-xs font-normal text-slate-400">
            ({achievements.filter((a) => a.unlocked).length}/{achievements.length})
          </span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {achievements.map((p) => {
            const tier = TIER_STYLES[p.achievement.tier];
            return (
              <div
                key={p.achievement.id}
                title={`${p.achievement.description}${p.unlocked && p.unlockedDate ? ` — earned ${formatShortDate(p.unlockedDate)}` : ""}`}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                  p.unlocked
                    ? `${tier.bg} ${tier.text} ring-1 ${tier.ring}`
                    : "bg-slate-50 text-slate-400 ring-1 ring-slate-200 opacity-60"
                }`}
              >
                <span className={p.unlocked ? "" : "grayscale"}>{p.achievement.emoji}</span>
                {p.achievement.name}
              </div>
            );
          })}
        </div>
      </section>

      {/* Mood summary (compact) */}
      {Object.keys(moodCounts).length > 0 && (
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">
            Mood — last {range} days
          </h2>
          <div className="flex flex-wrap gap-2">
            {[
              { v: 1, emoji: "😞" },
              { v: 2, emoji: "😕" },
              { v: 3, emoji: "😐" },
              { v: 4, emoji: "🙂" },
              { v: 5, emoji: "😄" },
            ].map((m) => (
              <div
                key={m.v}
                className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm"
              >
                <span className="text-xl">{m.emoji}</span>
                <span className="font-semibold text-slate-700">
                  {moodCounts[m.v] ?? 0}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Day-by-day breakdown */}
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">
          Day-by-day
        </h2>
        <p className="mb-3 text-xs text-slate-400">
          Click a day to see exactly which tasks were completed and when.
        </p>
        <div className="space-y-1.5">
          {[...dates].reverse().map((iso) => {
            const d = days[iso];
            const done = d ? Object.keys(d.checks ?? {}).length : 0;
            const total = tasks.length;
            const pct = total ? Math.round((done / total) * 100) : 0;
            return (
              <button
                key={iso}
                onClick={() => setSelectedDate(iso)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-slate-50"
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
            );
          })}
        </div>
      </section>

      {selectedDate && (
        <DayDetailModal
          date={selectedDate}
          day={days[selectedDate]}
          tasks={tasks}
          studentName={student.name}
          onClose={() => setSelectedDate(null)}
        />
      )}
    </div>
  );
}

function DayDetailModal({
  date,
  day,
  tasks,
  studentName,
  onClose,
}: {
  date: string;
  day: DayDoc | undefined;
  tasks: Task[];
  studentName: string;
  onClose: () => void;
}) {
  const checks = day?.checks ?? {};

  // Tasks completed, sorted by time
  const completed = tasks
    .filter((t) => checks[t.id])
    .map((t) => ({ task: t, at: checks[t.id].at }))
    .sort((a, b) => a.at - b.at);

  const missed = tasks.filter((t) => !checks[t.id]);

  const pct =
    tasks.length > 0
      ? Math.round((completed.length / tasks.length) * 100)
      : 0;

  // Span (first → last)
  const span =
    completed.length >= 2
      ? `${formatTime(completed[0].at)} → ${formatTime(
          completed[completed.length - 1].at
        )}`
      : completed.length === 1
      ? formatTime(completed[0].at)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-slate-100 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {studentName}
              </div>
              <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                {formatDateLong(date)}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              {completed.length}/{tasks.length} tasks · {pct}%
            </span>
            {span && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                <Clock className="h-3 w-3" />
                {span}
              </span>
            )}
            {day?.mood && (
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                Mood: {moodEmoji(day.mood)}
              </span>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              No tasks were defined.
            </p>
          ) : (
            <>
              {completed.length > 0 && (
                <div className="mb-5">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Completed ({completed.length})
                  </h3>
                  <ul className="space-y-1.5">
                    {completed.map(({ task, at }) => {
                      const meta = CATEGORY_META[task.category];
                      return (
                        <li
                          key={task.id}
                          className="flex items-center gap-3 rounded-lg border border-emerald-100 bg-emerald-50/40 px-3 py-2"
                        >
                          <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                          <span className="text-lg">{task.emoji}</span>
                          <span className="flex-1 text-sm font-medium text-slate-800">
                            {task.title}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-mono text-emerald-700">
                            <Lock className="h-3 w-3" />
                            {formatTime(at)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {missed.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Not done ({missed.length})
                  </h3>
                  <ul className="space-y-1.5">
                    {missed.map((t) => {
                      const meta = CATEGORY_META[t.category];
                      return (
                        <li
                          key={t.id}
                          className="flex items-center gap-3 rounded-lg border border-slate-100 bg-white px-3 py-2"
                        >
                          <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                          <span className="text-lg opacity-50">{t.emoji}</span>
                          <span className="flex-1 text-sm text-slate-400 line-through">
                            {t.title}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {day?.note && (
                <div className="mt-5 rounded-lg bg-amber-50 px-3 py-2.5 ring-1 ring-amber-100">
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                    Reflection
                  </div>
                  <p className="text-sm text-amber-900">{day.note}</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function moodEmoji(m: 1 | 2 | 3 | 4 | 5): string {
  return ["😞", "😕", "😐", "🙂", "😄"][m - 1];
}
