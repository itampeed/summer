"use client";

import { useEffect, useState } from "react";
import { School } from "lucide-react";
import { subscribeClasses } from "@/lib/firestore";
import { useAuth } from "@/lib/auth";
import type { ClassDoc } from "@/lib/types";

/**
 * Resolves the effective class scope for the current admin user:
 *  - Teacher: locked to their own classId
 *  - Superadmin: lets them pick from the dropdown (default: first class)
 *
 * Returns the currently selected ClassDoc (or null while loading / no classes).
 */
export function useClassScope(): {
  classes: ClassDoc[];
  selected: ClassDoc | null;
  setSelectedId: (id: string) => void;
  picker: React.ReactNode;
  loading: boolean;
} {
  const { profile, role } = useAuth();
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const unsub = subscribeClasses((cs) => {
      setClasses(cs);
      setLoaded(true);
    });
    return () => unsub();
  }, []);

  // Initial selection:
  //  - Teacher → locked to their own class
  //  - Superadmin → defaults to their own class if assigned, else first class
  useEffect(() => {
    if (!loaded || selectedId) return;
    if (role === "teacher") {
      setSelectedId(profile?.classId ?? "");
    } else if (
      profile?.classId &&
      classes.some((c) => c.id === profile.classId)
    ) {
      setSelectedId(profile.classId);
    } else if (classes.length > 0) {
      setSelectedId(classes[0].id);
    }
  }, [loaded, role, profile?.classId, classes, selectedId]);

  const selected = classes.find((c) => c.id === selectedId) ?? null;

  const picker =
    role === "teacher" ? (
      selected ? (
        <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100">
          <School className="h-3.5 w-3.5" />
          {selected.name}
        </span>
      ) : (
        <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-100">
          No class assigned
        </span>
      )
    ) : classes.length > 0 ? (
      <div className="inline-flex items-center gap-2">
        <School className="h-4 w-4 text-slate-400" />
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium focus:border-slate-400 focus:outline-none"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
    ) : (
      <span className="text-xs italic text-slate-400">No classes yet</span>
    );

  return { classes, selected, setSelectedId, picker, loading: !loaded };
}
