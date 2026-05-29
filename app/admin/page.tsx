"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  subscribeStudentsInClass,
  subscribeClass,
  getAllStudentDays,
} from "@/lib/firestore";
import type { Task, DayDoc, UserProfile } from "@/lib/types";
import { lastNDates, todayISO, formatShortDate } from "@/lib/dateUtils";
import { StatTile } from "@/components/admin/StatTile";
import { useClassScope } from "@/components/admin/ClassScope";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

export default function AdminOverview() {
  const { selected, picker, classes, loading } = useClassScope();
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [days, setDays] = useState<Record<string, Record<string, DayDoc>>>({});

  useEffect(() => {
    if (!selected) {
      setStudents([]);
      setTasks([]);
      return;
    }
    const unsubStudents = subscribeStudentsInClass(selected.id, setStudents);
    const unsubClass = subscribeClass(selected.id, (c) => {
      setTasks(c?.tasks ?? []);
    });
    return () => {
      unsubStudents();
      unsubClass();
    };
  }, [selected?.id]);

  const dates = useMemo(() => lastNDates(14), []);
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

  const today = todayISO();
  const studentCount = students.length;
  const taskCount = tasks.length;

  const completedTodayStudents = students.filter((s) => {
    const t = days[s.uid]?.[today];
    return t && Object.keys(t.checks).length > 0;
  }).length;

  const avgCompletionToday = useMemo(() => {
    if (students.length === 0 || tasks.length === 0) return 0;
    const total = students.reduce((acc, s) => {
      const d = days[s.uid]?.[today];
      return acc + (d ? Object.keys(d.checks).length : 0);
    }, 0);
    return Math.round((total / (students.length * tasks.length)) * 100);
  }, [students, days, tasks, today]);

  const chartData = useMemo(() => {
    return dates.map((iso) => {
      const total = students.reduce((acc, s) => {
        const d = days[s.uid]?.[iso];
        return acc + (d ? Object.keys(d.checks).length : 0);
      }, 0);
      const pct =
        students.length && tasks.length
          ? Math.round((total / (students.length * tasks.length)) * 100)
          : 0;
      return { label: formatShortDate(iso), pct };
    });
  }, [dates, students, days, tasks]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Overview</h1>
          <p className="text-sm text-slate-500">
            Snapshot of activity{selected ? ` in ${selected.name}` : ""}.
          </p>
        </div>
        {picker}
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading…</div>
      ) : classes.length === 0 ? (
        <EmptyClasses />
      ) : !selected ? (
        <div className="text-sm text-slate-400">Pick a class to view its overview.</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label="Students" value={studentCount} accent="sky" />
            <StatTile label="Tasks defined" value={taskCount} accent="violet" />
            <StatTile
              label="Active today"
              value={completedTodayStudents}
              sub={`${studentCount} total`}
              accent="emerald"
            />
            <StatTile
              label="Avg completion today"
              value={`${avgCompletionToday}%`}
              accent="amber"
            />
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-4 text-sm font-semibold text-slate-700">
              Cohort completion — last 14 days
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
                    formatter={(v) => [`${v}%`, "Avg complete"]}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <QuickLink href="/admin/students" title="Students" desc="Add or view rosters" />
            <QuickLink href="/admin/tasks" title="Tasks" desc="Edit the daily checklist" />
            <QuickLink href="/admin/analytics" title="Analytics" desc="Charts & leaderboard" />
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
        No classes yet. Go to the <strong>Classes</strong> tab to create one, then add students and tasks.
      </p>
    </div>
  );
}

function QuickLink({
  href,
  title,
  desc,
}: {
  href: string;
  title: string;
  desc: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100 transition hover:ring-slate-300"
    >
      <div>
        <div className="font-semibold text-slate-900">{title}</div>
        <div className="text-xs text-slate-500">{desc}</div>
      </div>
      <ChevronRight className="h-5 w-5 text-slate-300 transition group-hover:text-slate-700" />
    </Link>
  );
}
