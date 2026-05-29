"use client";

import { useMemo, useState, useEffect } from "react";
import { Check, Lock, Save, Clock } from "lucide-react";
import type { Task, Category, DayDoc } from "@/lib/types";
import { CATEGORY_META } from "@/lib/types";
import { formatTime } from "@/lib/dateUtils";
import { formatTargetTime } from "@/lib/points";

export function TodayChecklist({
  tasks,
  day,
  onSave,
  saving,
}: {
  tasks: Task[];
  day: DayDoc;
  onSave: (newlyCheckedIds: string[]) => Promise<void>;
  saving: boolean;
}) {
  const [pending, setPending] = useState<Set<string>>(new Set());

  useEffect(() => {
    setPending((prev) => {
      const next = new Set(prev);
      for (const id of Array.from(next)) {
        if (day.checks[id]) next.delete(id);
      }
      return next;
    });
  }, [day.checks]);

  const grouped = useMemo(() => {
    const map: Record<Category, Task[]> = {
      study: [],
      health: [],
      spiritual: [],
      personal: [],
      fun: [],
    };
    for (const t of tasks) map[t.category].push(t);
    return map;
  }, [tasks]);

  const togglePending = (id: string) => {
    if (day.checks[id]) return;
    setPending((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSave = async () => {
    if (pending.size === 0) return;
    await onSave(Array.from(pending));
  };

  const savedCount = Object.keys(day.checks).length;
  const pendingCount = pending.size;
  const dayPoints = day.dayPoints ?? 0;

  return (
    <div className="space-y-4">
      {(Object.keys(grouped) as Category[]).map((cat) => {
        const list = grouped[cat];
        if (list.length === 0) return null;
        const meta = CATEGORY_META[cat];
        const catSaved = list.filter((t) => day.checks[t.id]).length;
        return (
          <section key={cat}>
            <div className="mb-2 flex items-center gap-2 px-1">
              <span className={`inline-flex h-2 w-2 rounded-full ${meta.dot}`} />
              <h3
                className={`text-xs font-semibold uppercase tracking-wider ${meta.color}`}
              >
                {meta.label}
              </h3>
              <span className="text-xs text-slate-400">
                {catSaved}/{list.length}
              </span>
            </div>
            <ul className="space-y-2">
              {list.map((task) => {
                const locked = !!day.checks[task.id];
                const isPending = pending.has(task.id);
                return (
                  <TaskRow
                    key={task.id}
                    task={task}
                    locked={locked}
                    pending={isPending}
                    lockedAt={day.checks[task.id]?.at}
                    points={day.checks[task.id]?.points}
                    onToggle={() => togglePending(task.id)}
                  />
                );
              })}
            </ul>
          </section>
        );
      })}

      <div className="sticky bottom-3 z-10 mt-6 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        <div className="text-xs text-slate-500">
          <div className="font-semibold text-slate-700">
            {savedCount} saved · {pendingCount} pending · <span className="text-amber-700">{dayPoints} pts today</span>
          </div>
          <div>Saved tasks lock — you can&apos;t uncheck them.</div>
        </div>
        <button
          onClick={handleSave}
          disabled={pendingCount === 0 || saving}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Save className="h-4 w-4" />
          {saving
            ? "Saving…"
            : pendingCount === 0
            ? "Nothing to save"
            : `Save ${pendingCount}`}
        </button>
      </div>
    </div>
  );
}

function TaskRow({
  task,
  locked,
  pending,
  lockedAt,
  points,
  onToggle,
}: {
  task: Task;
  locked: boolean;
  pending: boolean;
  lockedAt?: number;
  points?: number;
  onToggle: () => void;
}) {
  const meta = CATEGORY_META[task.category];
  return (
    <li
      className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 transition ${
        locked
          ? "border-emerald-100 bg-emerald-50/40"
          : pending
          ? "border-slate-300 bg-slate-50"
          : "border-slate-100 bg-white hover:border-slate-200"
      }`}
    >
      <button
        onClick={onToggle}
        disabled={locked}
        aria-label={locked ? "Locked" : pending ? "Uncheck" : "Check"}
        className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg border-2 transition ${
          locked
            ? "border-emerald-500 bg-emerald-500 text-white cursor-not-allowed"
            : pending
            ? "border-slate-900 bg-slate-900 text-white animate-pop"
            : `border-slate-200 ${meta.bg} hover:border-slate-300`
        }`}
      >
        {(locked || pending) && <Check className="h-4 w-4" strokeWidth={3} />}
      </button>
      <span className="text-xl">{task.emoji}</span>
      <div className="flex-1 min-w-0">
        <div
          className={`text-sm font-medium ${
            locked ? "text-slate-500" : "text-slate-800"
          }`}
        >
          {task.title}
        </div>
        {task.targetTime && (
          <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
            <Clock className="h-3 w-3" />
            target {formatTargetTime(task.targetTime)}
          </div>
        )}
      </div>
      {locked && lockedAt && (
        <div className="flex items-center gap-2">
          {typeof points === "number" && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200">
              +{points} pts
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
            <Lock className="h-3 w-3" />
            {formatTime(lockedAt)}
          </span>
        </div>
      )}
    </li>
  );
}
