"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, X, School, UserCog } from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import {
  subscribeClasses,
  subscribeTeachers,
  createClass,
  updateClass,
  deleteClass,
} from "@/lib/firestore";
import type { ClassDoc, UserProfile } from "@/lib/types";

function ClassesInner() {
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [teachers, setTeachers] = useState<UserProfile[]>([]);
  const [showAdd, setShowAdd] = useState(false);

  useEffect(() => subscribeClasses(setClasses), []);
  useEffect(() => subscribeTeachers(setTeachers), []);

  const teacherById = new Map(teachers.map((t) => [t.uid, t]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Classes</h1>
          <p className="text-sm text-slate-500">
            {classes.length} {classes.length === 1 ? "class" : "classes"}.
            Each class has its own task list, students, and (optional) teacher.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-md hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          New class
        </button>
      </div>

      {classes.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
          <School className="mx-auto mb-3 h-8 w-8 text-slate-300" />
          <p className="text-sm text-slate-500">No classes yet.</p>
          <button
            onClick={() => setShowAdd(true)}
            className="mt-3 text-sm font-semibold text-slate-900 hover:underline"
          >
            Create your first class →
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {classes.map((c) => (
            <ClassCard
              key={c.id}
              cls={c}
              teachers={teachers}
              teacher={c.teacherUid ? teacherById.get(c.teacherUid) ?? null : null}
            />
          ))}
        </div>
      )}

      {showAdd && (
        <AddClassModal
          teachers={teachers}
          onClose={() => setShowAdd(false)}
        />
      )}
    </div>
  );
}

function ClassCard({
  cls,
  teachers,
  teacher,
}: {
  cls: ClassDoc;
  teachers: UserProfile[];
  teacher: UserProfile | null;
}) {
  const [editTeacher, setEditTeacher] = useState(false);
  const [newTeacher, setNewTeacher] = useState<string>(cls.teacherUid ?? "");

  const handleSave = async () => {
    await updateClass(cls.id, { teacherUid: newTeacher || null });
    setEditTeacher(false);
  };

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-100 to-indigo-100 text-indigo-700">
            <School className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900">{cls.name}</h3>
            <p className="text-xs text-slate-500">
              {cls.tasks.length} {cls.tasks.length === 1 ? "task" : "tasks"} defined
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            if (
              confirm(
                `Delete class "${cls.name}"? Students and teacher will be unassigned. This does not delete users.`
              )
            ) {
              deleteClass(cls.id);
            }
          }}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
          aria-label="Delete class"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <UserCog className="h-3 w-3" />
            Teacher
          </span>
          {!editTeacher && (
            <button
              onClick={() => setEditTeacher(true)}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              {teacher ? "Change" : "Assign"}
            </button>
          )}
        </div>
        {editTeacher ? (
          <div className="flex gap-2">
            <select
              value={newTeacher}
              onChange={(e) => setNewTeacher(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 px-2 py-1.5 text-sm focus:border-slate-400 focus:outline-none"
            >
              <option value="">— None —</option>
              {teachers.map((t) => (
                <option key={t.uid} value={t.uid}>
                  {t.name} ({t.email})
                </option>
              ))}
            </select>
            <button
              onClick={handleSave}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Save
            </button>
            <button
              onClick={() => {
                setEditTeacher(false);
                setNewTeacher(cls.teacherUid ?? "");
              }}
              className="rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-100"
            >
              Cancel
            </button>
          </div>
        ) : (
          <p className="text-sm text-slate-700">
            {teacher ? (
              <>
                {teacher.name}{" "}
                <span className="text-xs text-slate-500">({teacher.email})</span>
              </>
            ) : (
              <span className="italic text-slate-400">Unassigned</span>
            )}
          </p>
        )}
      </div>
    </div>
  );
}

function AddClassModal({
  teachers,
  onClose,
}: {
  teachers: UserProfile[];
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [teacherUid, setTeacherUid] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await createClass(name, teacherUid || null);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h2 className="text-lg font-bold text-slate-900">New class</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Class name
            </label>
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="e.g. Grade 8 — Section A"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Assign teacher (optional)
            </label>
            <select
              value={teacherUid}
              onChange={(e) => setTeacherUid(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            >
              <option value="">— None for now —</option>
              {teachers.map((t) => (
                <option key={t.uid} value={t.uid}>
                  {t.name} ({t.email})
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-400">
              You can change this later. Create teachers in the Teachers tab.
            </p>
          </div>
          {error && (
            <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 ring-1 ring-rose-200">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-slate-500 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {busy ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ClassesPage() {
  return (
    <AuthGuard mode="superadmin">
      <ClassesInner />
    </AuthGuard>
  );
}
