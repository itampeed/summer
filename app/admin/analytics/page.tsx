"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Flame, Trophy, Sparkles } from "lucide-react";
import {
  subscribeStudentsInClass,
  subscribeClass,
  getAllStudentDays,
  computeStreakFromDays,
} from "@/lib/firestore";
import type { Task, DayDoc, UserProfile } from "@/lib/types";
import { CATEGORY_META } from "@/lib/types";
import { lastNDates } from "@/lib/dateUtils";
import { evaluateAchievements, ACHIEVEMENTS } from "@/lib/achievements";
import { useClassScope } from "@/components/admin/ClassScope";

export default function AnalyticsPage() {
  const { selected, picker, classes, loading } = useClassScope();
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [days, setDays] = useState<Record<string, Record<string, DayDoc>>>({});
  const [range, setRange] = useState<7 | 14 | 30>(14);

  useEffect(() => {
    if (!selected) {
      setStudents([]);
      setTasks([]);
      return;
    }
    const u1 = subscribeStudentsInClass(selected.id, setStudents);
    const u2 = subscribeClass(selected.id, (c) => setTasks(c?.tasks ?? []));
    return () => {
      u1();
      u2();
    };
  }, [selected?.id]);

  const dates = useMemo(() => lastNDates(range), [range]);
  useEffect(() => {
    if (students.length === 0) {
      setDays({});
      return;
    }
    (async () => {
      const map = await getAllStudentDays(students.map((s) => s.uid), dates);
      setDays(map);
    })();
  }, [students, dates]);

  const perTaskData = useMemo(() => {
    const max = students.length * dates.length;
    return tasks.map((t) => {
      let count = 0;
      for (const s of students) {
        for (const d of dates) {
          if (days[s.uid]?.[d]?.checks?.[t.id]) count++;
        }
      }
      return {
        name: t.title.length > 18 ? t.title.slice(0, 17) + "…" : t.title,
        emoji: t.emoji,
        completed: count,
        pct: max > 0 ? Math.round((count / max) * 100) : 0,
        category: t.category,
      };
    });
  }, [tasks, students, dates, days]);

  const leaderboard = useMemo(() => {
    const max = tasks.length * dates.length;
    const arr = students.map((s) => {
      let count = 0;
      for (const d of dates) {
        count += Object.keys(days[s.uid]?.[d]?.checks ?? {}).length;
      }
      const studentDays = days[s.uid] ?? {};
      const streak = computeStreakFromDays(studentDays, [...dates].reverse());
      const ach = evaluateAchievements(studentDays, tasks);
      const achUnlocked = ach.filter((a) => a.unlocked).length;
      return {
        student: s,
        completed: count,
        pct: max > 0 ? Math.round((count / max) * 100) : 0,
        streak,
        achUnlocked,
      };
    });
    arr.sort((a, b) => {
      if (b.pct !== a.pct) return b.pct - a.pct;
      if (b.achUnlocked !== a.achUnlocked) return b.achUnlocked - a.achUnlocked;
      return b.streak - a.streak;
    });
    return arr.slice(0, 3);
  }, [students, tasks, dates, days]);

  const totalAchievements = ACHIEVEMENTS.length;

  const hourlyData = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, h) => ({
      hour: `${h}`,
      label: h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`,
      count: 0,
    }));
    for (const s of students) {
      for (const d of dates) {
        const checks = days[s.uid]?.[d]?.checks ?? {};
        for (const id in checks) {
          const at = checks[id].at;
          if (!at) continue;
          const h = new Date(at).getHours();
          buckets[h].count++;
        }
      }
    }
    return buckets;
  }, [students, dates, days]);

  const categoryData = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const t of tasks) totals[t.category] = totals[t.category] || 0;
    for (const s of students) {
      for (const d of dates) {
        const checks = days[s.uid]?.[d]?.checks ?? {};
        for (const id in checks) {
          const task = tasks.find((t) => t.id === id);
          if (task) totals[task.category] = (totals[task.category] || 0) + 1;
        }
      }
    }
    return Object.entries(totals).map(([cat, count]) => ({
      name: CATEGORY_META[cat as keyof typeof CATEGORY_META]?.label ?? cat,
      value: count,
      key: cat,
    }));
  }, [tasks, students, dates, days]);

  const CAT_COLORS: Record<string, string> = {
    study: "#3b82f6",
    health: "#10b981",
    spiritual: "#8b5cf6",
    personal: "#f59e0b",
    fun: "#ec4899",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>
          <p className="text-sm text-slate-500">
            Patterns{selected ? ` in ${selected.name}` : ""} across the selected period.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {picker}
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

      {loading ? (
        <div className="text-sm text-slate-400">Loading…</div>
      ) : classes.length === 0 ? (
        <EmptyClasses />
      ) : !selected ? (
        <div className="text-sm text-slate-400">Pick a class to view analytics.</div>
      ) : students.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Trophy className="h-4 w-4 text-amber-500" />
              Top 3 students
              <span className="text-xs font-normal text-slate-400">· last {range} days</span>
            </h2>
            {leaderboard.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No activity yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-100">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2 text-left font-semibold">Rank</th>
                      <th className="px-4 py-2 text-left font-semibold">Student</th>
                      <th className="px-4 py-2 text-left font-semibold">Reg #</th>
                      <th className="px-4 py-2 text-right font-semibold">Streak</th>
                      <th className="px-4 py-2 text-right font-semibold">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="h-3 w-3" />
                          Badges
                        </span>
                      </th>
                      <th className="px-4 py-2 text-right font-semibold">Tasks</th>
                      <th className="px-4 py-2 text-right font-semibold">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaderboard.map((row, i) => {
                      const medal = ["🥇", "🥈", "🥉"][i] ?? "";
                      const rowAccent =
                        i === 0
                          ? "bg-gradient-to-r from-amber-50 to-transparent"
                          : "";
                      return (
                        <tr
                          key={row.student.uid}
                          className={`hover:bg-slate-50 ${rowAccent}`}
                        >
                          <td className="px-4 py-3">
                            <span className="text-2xl">{medal}</span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {row.student.name}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">
                            {row.student.regNumber}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600">
                              <Flame className="h-3 w-3" />
                              {row.streak}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                              {row.achUnlocked}/{totalAchievements}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right text-xs text-slate-600">
                            {row.completed}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="text-base font-bold text-slate-900">
                              {row.pct}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-4 text-sm font-semibold text-slate-700">
              Completion per task (% of student-days)
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={perTaskData}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 0, bottom: 0 }}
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
                    formatter={(v) => [`${v}%`, "Completion"]}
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

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
              <h2 className="mb-4 text-sm font-semibold text-slate-700">
                When students check tasks (time of day)
              </h2>
              <div className="h-64">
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
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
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

            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
              <h2 className="mb-4 text-sm font-semibold text-slate-700">
                Checks by category
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      outerRadius={80}
                      label={(e: { name?: string; value?: number }) =>
                        `${e.name ?? ""} (${e.value ?? 0})`
                      }
                      labelLine={false}
                    >
                      {categoryData.map((d) => (
                        <Cell key={d.key} fill={CAT_COLORS[d.key] ?? "#94a3b8"} />
                      ))}
                    </Pie>
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function EmptyClasses() {
  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
      <p className="text-sm text-slate-500">
        No classes yet. Create one in the Classes tab to see analytics.
      </p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
      <p className="text-sm text-slate-500">
        No students in this class yet. Add some in the Students tab.
      </p>
    </div>
  );
}
