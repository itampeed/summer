"use client";

import { useEffect, useMemo, useState } from "react";
import {
  GraduationCap,
  Trash2,
  X,
  UserPlus,
  ShieldCheck,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import {
  subscribeTeachers,
  subscribeClasses,
  createTeacher,
  deleteUserProfile,
  updateClass,
} from "@/lib/firestore";
import type { UserProfile, ClassDoc } from "@/lib/types";

function TeachersInner() {
  const [all, setAll] = useState<UserProfile[]>([]);
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [showAdd, setShowAdd] = useState(false);

  useEffect(() => subscribeTeachers(setAll), []);
  useEffect(() => subscribeClasses(setClasses), []);

  const admins = useMemo(() => all.filter((u) => u.role === "superadmin"), [all]);
  const teachers = useMemo(() => all.filter((u) => u.role === "teacher"), [all]);
  const classById = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff</h1>
          <p className="text-sm text-slate-500">
            {admins.length} admin{admins.length === 1 ? "" : "s"} ·{" "}
            {teachers.length} teacher{teachers.length === 1 ? "" : "s"}
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-md hover:bg-slate-800"
        >
          <UserPlus className="h-4 w-4" />
          Add teacher
        </button>
      </div>

      {/* Admins section */}
      <section>
        <SectionHeader
          icon={<ShieldCheck className="h-4 w-4 text-amber-500" />}
          title="Admins"
          subtitle="Full access. Can manage everyone."
        />
        {admins.length === 0 ? (
          <EmptyCard>No admins yet.</EmptyCard>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-amber-100">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-amber-50/60 text-xs uppercase tracking-wider text-amber-800">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Name</th>
                  <th className="px-4 py-3 text-left font-semibold">Email</th>
                  <th className="px-4 py-3 text-left font-semibold">Class</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100">
                {admins.map((a) => {
                  const cls = a.classId ? classById.get(a.classId) : null;
                  return (
                    <tr key={a.uid} className="bg-amber-50/20">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {a.name}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800 ring-1 ring-amber-200">
                            <ShieldCheck className="h-3 w-3" />
                            Admin
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{a.email}</td>
                      <td className="px-4 py-3">
                        {cls ? (
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-indigo-100">
                            {cls.name}
                          </span>
                        ) : (
                          <span className="text-xs italic text-slate-400">
                            Not teaching a class
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Teachers section */}
      <section>
        <SectionHeader
          icon={<GraduationCap className="h-4 w-4 text-indigo-500" />}
          title="Teachers"
          subtitle="Same dashboard as admin, scoped to their assigned class."
        />
        {teachers.length === 0 ? (
          <EmptyCard>
            No teachers yet.{" "}
            <button
              onClick={() => setShowAdd(true)}
              className="font-semibold text-slate-900 hover:underline"
            >
              Add one →
            </button>
          </EmptyCard>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Name</th>
                  <th className="px-4 py-3 text-left font-semibold">Email</th>
                  <th className="px-4 py-3 text-left font-semibold">Class</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teachers.map((t) => {
                  const cls = t.classId ? classById.get(t.classId) : null;
                  return (
                    <tr key={t.uid} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {t.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{t.email}</td>
                      <td className="px-4 py-3">
                        {cls ? (
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-indigo-100">
                            {cls.name}
                          </span>
                        ) : (
                          <span className="text-xs italic text-slate-400">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={async () => {
                            if (
                              confirm(
                                `Remove teacher "${t.name}"? Their class becomes unassigned. Auth account is not deleted; remove from Firebase Console if needed.`
                              )
                            ) {
                              if (t.classId) {
                                await updateClass(t.classId, { teacherUid: null });
                              }
                              await deleteUserProfile(t.uid);
                            }
                          }}
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Delete teacher"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showAdd && (
        <AddTeacherModal classes={classes} onClose={() => setShowAdd(false)} />
      )}
    </div>
  );
}

function SectionHeader({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mb-3 flex items-start gap-2">
      <div className="mt-0.5">{icon}</div>
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
          {title}
        </h2>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

function EmptyCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
      {children}
    </div>
  );
}

function AddTeacherModal({
  classes,
  onClose,
}: {
  classes: ClassDoc[];
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [classId, setClassId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createTeacher(email, name, password, classId || null);
      onClose();
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (code === "auth/email-already-in-use") setError("That email is already used.");
      else if (code === "auth/invalid-email") setError("Invalid email.");
      else setError(`Couldn't add teacher: ${code || (err as Error).message}`);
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
          <h2 className="text-lg font-bold text-slate-900">Add a teacher</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Full name
            </label>
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="teacher@school.com"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Teacher signs in with this email + password.
            </p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Initial password
            </label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="At least 6 characters"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Assign to class
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            >
              <option value="">— No class —</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {classes.length === 0 && (
              <p className="mt-1 text-[11px] text-amber-600">
                Tip: create at least one class first in the Classes tab.
              </p>
            )}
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
              disabled={busy}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {busy ? "Adding…" : "Add teacher"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function TeachersPage() {
  return (
    <AuthGuard mode="superadmin">
      <TeachersInner />
    </AuthGuard>
  );
}
