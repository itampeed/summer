"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Trash2, X, ChevronRight, Upload, School, AlertTriangle } from "lucide-react";
import {
  subscribeStudents,
  subscribeStudentsInClass,
  createStudent,
  deleteStudentProfile,
  subscribeClasses,
} from "@/lib/firestore";
import type { UserProfile, ClassDoc } from "@/lib/types";
import { BulkImportModal } from "@/components/admin/BulkImportModal";
import { useAuth } from "@/lib/auth";

export default function StudentsPage() {
  const { role, profile } = useAuth();
  const [allStudents, setAllStudents] = useState<UserProfile[]>([]);
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [filterClass, setFilterClass] = useState<string>("__all__");
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const router = useRouter();

  // Subscribers depend on role: teachers can ONLY query their own class
  // (Firestore rules enforce this server-side).
  useEffect(() => {
    if (role === "teacher") {
      if (!profile?.classId) {
        setAllStudents([]);
        return;
      }
      return subscribeStudentsInClass(profile.classId, setAllStudents);
    }
    if (role === "superadmin") {
      return subscribeStudents(setAllStudents);
    }
    return;
  }, [role, profile?.classId]);

  useEffect(() => subscribeClasses(setClasses), []);

  // Teachers are locked to their own class for the filter dropdown
  useEffect(() => {
    if (role === "teacher" && profile?.classId) {
      setFilterClass(profile.classId);
    }
  }, [role, profile?.classId]);

  const classById = useMemo(
    () => new Map(classes.map((c) => [c.id, c])),
    [classes]
  );

  const students = useMemo(() => {
    if (filterClass === "__all__") return allStudents;
    if (filterClass === "__unassigned__")
      return allStudents.filter((s) => !s.classId);
    return allStudents.filter((s) => s.classId === filterClass);
  }, [allStudents, filterClass]);

  const teacherClass =
    role === "teacher" && profile?.classId
      ? classById.get(profile.classId)
      : null;
  const teacherHasNoClass = role === "teacher" && !profile?.classId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Students</h1>
            {teacherClass && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100">
                <School className="h-3 w-3" />
                {teacherClass.name}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            {students.length} {students.length === 1 ? "student" : "students"}
            {filterClass !== "__all__" && filterClass !== "__unassigned__" && role === "superadmin"
              ? ` in ${classById.get(filterClass)?.name ?? "this class"}`
              : ""}
            {role === "teacher" ? " in your class" : ""}
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {role === "superadmin" && classes.length > 0 && (
            <div className="inline-flex items-center gap-2">
              <School className="h-4 w-4 text-slate-400" />
              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium focus:border-slate-400 focus:outline-none"
              >
                <option value="__all__">All classes</option>
                <option value="__unassigned__">Unassigned</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            onClick={() => setShowImport(true)}
            disabled={teacherHasNoClass}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Upload className="h-4 w-4" />
            Bulk import
          </button>
          <button
            onClick={() => setShowAdd(true)}
            disabled={teacherHasNoClass}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-md hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <UserPlus className="h-4 w-4" />
            Add student
          </button>
        </div>
      </div>

      {teacherHasNoClass && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <div>
            <strong>You haven&apos;t been assigned to a class yet.</strong> Ask
            the admin to assign you in the Classes tab — until then, you can&apos;t
            add or see any students.
          </div>
        </div>
      )}

      {students.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
          <p className="text-sm text-slate-500">
            {teacherHasNoClass
              ? "You have no class assigned."
              : classes.length === 0
              ? "Create a class first, then add students."
              : "No students in this view yet."}
          </p>
          <button
            onClick={() => setShowAdd(true)}
            className="mt-3 text-sm font-semibold text-slate-900 hover:underline"
          >
            Add a student →
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Reg #</th>
                <th className="px-4 py-3 text-left font-semibold">Name</th>
                <th className="px-4 py-3 text-left font-semibold">Class</th>
                <th className="px-4 py-3 text-right font-semibold">Points</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => {
                const cls = s.classId ? classById.get(s.classId) : null;
                return (
                  <tr
                    key={s.uid}
                    onClick={() => router.push(`/admin/students/${s.uid}`)}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {s.regNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        {s.name}
                        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                      </span>
                    </td>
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
                    <td className="px-4 py-3 text-right font-semibold text-slate-700">
                      {s.points ?? 0}
                    </td>
                    <td
                      className="px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              `Remove ${s.name}? Their data will be deleted, but their auth account (${s.email}) will remain. Use Firebase console to fully delete.`
                            )
                          ) {
                            deleteStudentProfile(s.uid);
                          }
                        }}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Delete"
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

      {showAdd && (
        <AddStudentModal
          classes={classes}
          defaultClassId={
            role === "teacher" && profile?.classId
              ? profile.classId
              : filterClass !== "__all__" && filterClass !== "__unassigned__"
              ? filterClass
              : null
          }
          lockClass={role === "teacher"}
          onClose={() => setShowAdd(false)}
        />
      )}
      {showImport && (
        <BulkImportModal
          classes={classes}
          defaultClassId={
            role === "teacher" && profile?.classId
              ? profile.classId
              : filterClass !== "__all__" && filterClass !== "__unassigned__"
              ? filterClass
              : null
          }
          lockClass={role === "teacher"}
          onClose={() => setShowImport(false)}
        />
      )}
    </div>
  );
}

function AddStudentModal({
  classes,
  defaultClassId,
  lockClass,
  onClose,
}: {
  classes: ClassDoc[];
  defaultClassId: string | null;
  lockClass: boolean;
  onClose: () => void;
}) {
  const [regNumber, setRegNumber] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [classId, setClassId] = useState<string>(defaultClassId ?? "");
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
      await createStudent(regNumber, name, password, classId || null);
      onClose();
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (code === "auth/email-already-in-use")
        setError("That reg number is already taken.");
      else if (code === "auth/invalid-email")
        setError("Reg number contains invalid characters.");
      else setError(`Couldn't add student: ${code || (err as Error).message}`);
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
          <h2 className="text-lg font-bold text-slate-900">Add a student</h2>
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
              Registration number
            </label>
            <input
              autoFocus
              type="text"
              value={regNumber}
              onChange={(e) => setRegNumber(e.target.value)}
              required
              placeholder="e.g. 2024-CS-101"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Full name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Student's name"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Class
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              disabled={lockClass}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none disabled:bg-slate-50"
            >
              <option value="">— Unassigned —</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {classes.length === 0 && (
              <p className="mt-1 text-[11px] text-amber-600">
                Tip: create a class first in the Classes tab — students need a class to see tasks.
              </p>
            )}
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
            <p className="mt-1 text-[11px] text-slate-400">
              Give this to the student. They can change it later.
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
              disabled={busy}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {busy ? "Adding…" : "Add student"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
