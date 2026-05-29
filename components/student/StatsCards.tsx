"use client";

import { Flame, CheckCircle2, Target } from "lucide-react";

export function StatsCards({
  streak,
  completionPct,
  doneToday,
  totalToday,
}: {
  streak: number;
  completionPct: number;
  doneToday: number;
  totalToday: number;
}) {
  return (
    <div className="grid grid-cols-3 gap-3">
      <StatCard
        icon={<Flame className="h-5 w-5" />}
        label="Streak"
        value={`${streak}`}
        suffix={streak === 1 ? "day" : "days"}
        gradient="from-orange-400 to-rose-400"
      />
      <StatCard
        icon={<CheckCircle2 className="h-5 w-5" />}
        label="Today"
        value={`${doneToday}/${totalToday}`}
        suffix="tasks"
        gradient="from-emerald-400 to-teal-400"
      />
      <StatCard
        icon={<Target className="h-5 w-5" />}
        label="Progress"
        value={`${completionPct}%`}
        suffix="complete"
        gradient="from-sky-400 to-indigo-400"
      />
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  suffix,
  gradient,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  suffix: string;
  gradient: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <div
        className={`mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${gradient} text-white`}
      >
        {icon}
      </div>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <span className="text-2xl font-bold text-slate-900">{value}</span>
        <span className="text-xs text-slate-400">{suffix}</span>
      </div>
    </div>
  );
}
