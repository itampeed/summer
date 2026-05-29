"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, GripVertical, Save, Clock } from "lucide-react";
import { saveClassTasks, subscribeClass } from "@/lib/firestore";
import type { Task, Category } from "@/lib/types";
import { CATEGORY_META } from "@/lib/types";
import { useClassScope } from "@/components/admin/ClassScope";
import { normalizeTargetTime, formatTargetTime } from "@/lib/points";

const newId = () => Math.random().toString(36).slice(2, 10);

export default function TasksPage() {
  const { selected, picker, classes, loading } = useClassScope();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selected) {
      setTasks([]);
      return;
    }
    const unsub = subscribeClass(selected.id, (c) => {
      if (!dirty && c) setTasks(c.tasks);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const update = (id: string, patch: Partial<Task>) => {
    setDirty(true);
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const remove = (id: string) => {
    setDirty(true);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const add = () => {
    setDirty(true);
    setTasks((prev) => [
      ...prev,
      { id: newId(), title: "New task", emoji: "✨", category: "personal" },
    ]);
  };

  const move = (id: string, dir: -1 | 1) => {
    setDirty(true);
    setTasks((prev) => {
      const i = prev.findIndex((t) => t.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await saveClassTasks(selected.id, tasks);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daily tasks</h1>
          <p className="text-sm text-slate-500">
            Every student in this class sees this list. Add a target time to award time-based points.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {picker}
          <button
            onClick={save}
            disabled={!dirty || saving || !selected}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-md hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading…</div>
      ) : classes.length === 0 ? (
        <EmptyClasses />
      ) : !selected ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Pick a class to edit its tasks.
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {tasks.map((t, idx) => (
              <TaskEditor
                key={t.id}
                task={t}
                onChange={(patch) => update(t.id, patch)}
                onDelete={() => remove(t.id)}
                onMoveUp={idx > 0 ? () => move(t.id, -1) : null}
                onMoveDown={idx < tasks.length - 1 ? () => move(t.id, 1) : null}
              />
            ))}
            <button
              onClick={add}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-white py-3 text-sm font-medium text-slate-500 transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" />
              Add task
            </button>
          </div>

          {dirty && (
            <div className="sticky bottom-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Unsaved changes. Click <strong>Save changes</strong> at the top to publish.
            </div>
          )}
        </>
      )}
    </div>
  );
}

function TaskEditor({
  task,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
}: {
  task: Task;
  onChange: (p: Partial<Task>) => void;
  onDelete: () => void;
  onMoveUp: (() => void) | null;
  onMoveDown: (() => void) | null;
}) {
  const targetDisplay = useMemo(
    () => (task.targetTime ? formatTargetTime(task.targetTime) : null),
    [task.targetTime]
  );

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 bg-white p-3">
      <div className="flex flex-col text-slate-300">
        <button
          onClick={onMoveUp ?? undefined}
          disabled={!onMoveUp}
          className="hover:text-slate-700 disabled:opacity-30"
        >
          <GripVertical className="h-4 w-4 rotate-90" />
        </button>
        <button
          onClick={onMoveDown ?? undefined}
          disabled={!onMoveDown}
          className="hover:text-slate-700 disabled:opacity-30"
        >
          <GripVertical className="h-4 w-4 -rotate-90" />
        </button>
      </div>
      <input
        type="text"
        value={task.emoji}
        onChange={(e) => onChange({ emoji: e.target.value })}
        maxLength={2}
        className="w-12 rounded-lg border border-slate-200 px-2 py-2 text-center text-xl focus:border-slate-400 focus:outline-none"
      />
      <input
        type="text"
        value={task.title}
        onChange={(e) => onChange({ title: e.target.value })}
        className="min-w-[160px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
      />
      <select
        value={task.category}
        onChange={(e) => onChange({ category: e.target.value as Category })}
        className="rounded-lg border border-slate-200 px-2 py-2 text-xs font-medium focus:border-slate-400 focus:outline-none"
      >
        {(Object.keys(CATEGORY_META) as Category[]).map((c) => (
          <option key={c} value={c}>
            {CATEGORY_META[c].label}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1">
        <Clock className="h-3.5 w-3.5 text-slate-400" />
        <input
          type="time"
          value={task.targetTime ?? ""}
          onChange={(e) => {
            const norm = normalizeTargetTime(e.target.value);
            onChange({ targetTime: norm ?? undefined });
          }}
          className="bg-transparent text-xs focus:outline-none"
          title="Target time (optional). Closer to this time = more points."
        />
        {targetDisplay && (
          <button
            onClick={() => onChange({ targetTime: undefined })}
            className="text-[10px] text-slate-400 hover:text-rose-600"
            title="Clear target time"
          >
            ✕
          </button>
        )}
      </div>
      <button
        onClick={onDelete}
        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function EmptyClasses() {
  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
      <p className="text-sm text-slate-500">
        No classes yet. Go to the Classes tab to create one — tasks are managed per class.
      </p>
    </div>
  );
}
