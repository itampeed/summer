import {
  collection,
  doc,
  getDoc,
  setDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  deleteDoc,
  Unsubscribe,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import type {
  Task,
  DayDoc,
  UserProfile,
  CheckRecord,
  ClassDoc,
  Role,
} from "./types";
import { pointsForCheck } from "./points";
import { apiFetch } from "./api-client";

const newId = () => Math.random().toString(36).slice(2, 10);

/* ============================================================
 * CLASSES
 * ============================================================ */

const classesCol = collection(db, "classes");

export const subscribeClasses = (cb: (classes: ClassDoc[]) => void): Unsubscribe => {
  return onSnapshot(classesCol, (snap) => {
    const arr: ClassDoc[] = [];
    snap.forEach((d) => {
      const data = d.data() as Omit<ClassDoc, "id">;
      arr.push({ id: d.id, ...data, tasks: data.tasks ?? [] });
    });
    arr.sort((a, b) => a.name.localeCompare(b.name));
    cb(arr);
  });
};

export const getClass = async (classId: string): Promise<ClassDoc | null> => {
  const snap = await getDoc(doc(db, "classes", classId));
  if (!snap.exists()) return null;
  const data = snap.data() as Omit<ClassDoc, "id">;
  return { id: snap.id, ...data, tasks: data.tasks ?? [] };
};

export const subscribeClass = (
  classId: string,
  cb: (c: ClassDoc | null) => void
): Unsubscribe => {
  return onSnapshot(doc(db, "classes", classId), (snap) => {
    if (!snap.exists()) {
      cb(null);
      return;
    }
    const data = snap.data() as Omit<ClassDoc, "id">;
    cb({ id: snap.id, ...data, tasks: data.tasks ?? [] });
  });
};

export const createClass = async (
  name: string,
  teacherUid: string | null
): Promise<ClassDoc> => {
  const id = newId();
  const docData: Omit<ClassDoc, "id"> = {
    name: name.trim(),
    teacherUid,
    tasks: [],
    createdAt: Date.now(),
  };
  await setDoc(doc(db, "classes", id), {
    ...docData,
    createdAt: serverTimestamp(),
  });
  if (teacherUid) {
    await setDoc(
      doc(db, "users", teacherUid),
      { classId: id },
      { merge: true }
    );
  }
  return { id, ...docData };
};

export const updateClass = async (
  classId: string,
  patch: Partial<Pick<ClassDoc, "name" | "teacherUid">>
): Promise<void> => {
  const prev = await getClass(classId);
  await setDoc(doc(db, "classes", classId), patch, { merge: true });
  // Sync teacher's classId pointer
  if ("teacherUid" in patch) {
    if (prev?.teacherUid && prev.teacherUid !== patch.teacherUid) {
      await setDoc(
        doc(db, "users", prev.teacherUid),
        { classId: null },
        { merge: true }
      );
    }
    if (patch.teacherUid) {
      await setDoc(
        doc(db, "users", patch.teacherUid),
        { classId },
        { merge: true }
      );
    }
  }
};

export const deleteClass = async (classId: string): Promise<void> => {
  // Unassign teacher + students
  const usersInClass = await getDocs(
    query(collection(db, "users"), where("classId", "==", classId))
  );
  const batch = writeBatch(db);
  usersInClass.forEach((d) => {
    batch.set(d.ref, { classId: null }, { merge: true });
  });
  batch.delete(doc(db, "classes", classId));
  await batch.commit();
};

export const saveClassTasks = async (
  classId: string,
  tasks: Task[]
): Promise<void> => {
  await setDoc(doc(db, "classes", classId), { tasks }, { merge: true });
};

/* ============================================================
 * USERS
 * ============================================================ */

export const subscribeUsersByRole = (
  role: Role,
  cb: (users: UserProfile[]) => void
): Unsubscribe => {
  const q = query(collection(db, "users"), where("role", "==", role));
  return onSnapshot(q, (snap) => {
    const arr: UserProfile[] = [];
    snap.forEach((d) =>
      arr.push({ uid: d.id, ...(d.data() as Omit<UserProfile, "uid">) })
    );
    arr.sort((a, b) =>
      (a.regNumber ?? a.name).localeCompare(b.regNumber ?? b.name)
    );
    cb(arr);
  });
};

/** All students (must be called by superadmin per Firestore rules). */
export const subscribeStudents = (
  cb: (students: UserProfile[]) => void
): Unsubscribe => {
  const q = query(collection(db, "users"), where("role", "==", "student"));
  return onSnapshot(q, (snap) => {
    const arr: UserProfile[] = [];
    snap.forEach((d) =>
      arr.push({
        uid: d.id,
        ...(d.data() as Omit<UserProfile, "uid">),
        role: "student",
      })
    );
    arr.sort((a, b) =>
      (a.regNumber ?? a.name).localeCompare(b.regNumber ?? b.name)
    );
    cb(arr);
  });
};

/** Students filtered to a specific class (works for teachers per rules). */
export const subscribeStudentsInClass = (
  classId: string | null,
  cb: (students: UserProfile[]) => void
): Unsubscribe => {
  if (!classId) return subscribeStudents(cb);
  const q = query(
    collection(db, "users"),
    where("role", "==", "student"),
    where("classId", "==", classId)
  );
  return onSnapshot(q, (snap) => {
    const arr: UserProfile[] = [];
    snap.forEach((d) =>
      arr.push({
        uid: d.id,
        ...(d.data() as Omit<UserProfile, "uid">),
        role: "student",
      })
    );
    arr.sort((a, b) =>
      (a.regNumber ?? a.name).localeCompare(b.regNumber ?? b.name)
    );
    cb(arr);
  });
};

/**
 * Anyone who can be assigned to teach a class — teachers AND superadmins.
 * Used by superadmin only (per Firestore rules).
 */
export const subscribeTeachers = (
  cb: (teachers: UserProfile[]) => void
): Unsubscribe => {
  const q = query(
    collection(db, "users"),
    where("role", "in", ["teacher", "superadmin"])
  );
  return onSnapshot(q, (snap) => {
    const arr: UserProfile[] = [];
    snap.forEach((d) => {
      const data = d.data() as Omit<UserProfile, "uid">;
      const role = data.role ?? "teacher";
      arr.push({ uid: d.id, ...data, role });
    });
    arr.sort((a, b) => {
      if (a.role !== b.role) return a.role === "superadmin" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    cb(arr);
  });
};

export const getStudent = async (uid: string): Promise<UserProfile | null> => {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return { uid: snap.id, ...(snap.data() as Omit<UserProfile, "uid">) };
};

export const updateUserProfile = async (
  uid: string,
  patch: Partial<UserProfile>
): Promise<void> => {
  await setDoc(doc(db, "users", uid), patch, { merge: true });
};

export const createStudent = async (
  regNumber: string,
  name: string,
  password: string,
  classId: string | null
): Promise<UserProfile> => {
  const res = await apiFetch<{ profile: UserProfile }>("/api/users", {
    method: "POST",
    body: JSON.stringify({
      kind: "student",
      regNumber,
      name,
      password,
      classId,
    }),
  });
  return res.profile;
};

export const createTeacher = async (
  email: string,
  name: string,
  password: string,
  classId: string | null
): Promise<UserProfile> => {
  const res = await apiFetch<{ profile: UserProfile }>("/api/users", {
    method: "POST",
    body: JSON.stringify({
      kind: "teacher",
      email,
      name,
      password,
      classId,
    }),
  });
  return res.profile;
};

export const deleteUserProfile = async (uid: string): Promise<void> => {
  await apiFetch(`/api/users/${uid}`, { method: "DELETE" });
};

export const deleteStudentProfile = deleteUserProfile;

export const resetStudentPassword = async (
  uid: string,
  newPassword: string
): Promise<void> => {
  await apiFetch(`/api/users/${uid}/reset-password`, {
    method: "POST",
    body: JSON.stringify({ newPassword }),
  });
};

export type BulkImportRow = { regNumber: string; name: string };
export type BulkImportResult =
  | { regNumber: string; status: "ok"; uid: string }
  | { regNumber: string; status: "error"; message: string };

export const bulkCreateStudents = async (
  rows: BulkImportRow[],
  password: string,
  classId: string | null
): Promise<BulkImportResult[]> => {
  const res = await apiFetch<{ results: BulkImportResult[] }>(
    "/api/users/bulk-students",
    {
      method: "POST",
      body: JSON.stringify({ rows, password, classId }),
    }
  );
  return res.results;
};

/* ============================================================
 * DAY DOCS
 * ============================================================ */

const dayDocRef = (uid: string, date: string) =>
  doc(db, "users", uid, "days", date);

const normalizeDay = (date: string, raw: unknown): DayDoc => {
  const data = (raw ?? {}) as Partial<DayDoc>;
  return {
    date,
    checks: data.checks ?? {},
    mood: data.mood,
    note: data.note,
    updatedAt: data.updatedAt,
    dayPoints: data.dayPoints,
  };
};

export const subscribeDay = (
  uid: string,
  date: string,
  cb: (d: DayDoc) => void
): Unsubscribe => {
  return onSnapshot(dayDocRef(uid, date), (snap) => {
    cb(normalizeDay(date, snap.exists() ? snap.data() : null));
  });
};

export const getDay = async (uid: string, date: string): Promise<DayDoc> => {
  const snap = await getDoc(dayDocRef(uid, date));
  return normalizeDay(date, snap.exists() ? snap.data() : null);
};

/**
 * Add new check entries (additive only). Each newly-saved check is stamped
 * with the current time and assigned points based on the task's targetTime.
 *
 * After writing the day doc, recomputes the user's rolling 30-day points
 * window and writes it back to /users/{uid}.points (for the leaderboard).
 */
export const saveChecks = async (
  uid: string,
  date: string,
  existing: DayDoc,
  tasks: Task[],
  newlyCheckedIds: string[]
): Promise<void> => {
  const checks: Record<string, CheckRecord> = { ...existing.checks };
  const now = Date.now();
  for (const id of newlyCheckedIds) {
    if (checks[id]) continue;
    const task = tasks.find((t) => t.id === id);
    const pts = task ? pointsForCheck(task, now) : 0;
    checks[id] = { at: now, points: pts };
  }
  const dayPoints = Object.values(checks).reduce(
    (acc, c) => acc + (c.points ?? 0),
    0
  );

  await setDoc(
    dayDocRef(uid, date),
    { date, checks, dayPoints, updatedAt: now },
    { merge: true }
  );

  // Recompute rolling 30-day point window for this student
  await recomputeUserPoints(uid);

  // Fire-and-forget: refresh the server-maintained leaderboard snapshot
  void refreshLeaderboard();
};

export const saveMood = async (
  uid: string,
  date: string,
  mood: 1 | 2 | 3 | 4 | 5 | undefined,
  note: string
): Promise<void> => {
  await setDoc(
    dayDocRef(uid, date),
    {
      date,
      mood: mood ?? null,
      note,
      updatedAt: Date.now(),
    },
    { merge: true }
  );
};

export const getDaysInRange = async (
  uid: string,
  dates: string[]
): Promise<Record<string, DayDoc>> => {
  const results: Record<string, DayDoc> = {};
  await Promise.all(
    dates.map(async (d) => {
      const snap = await getDoc(dayDocRef(uid, d));
      results[d] = normalizeDay(d, snap.exists() ? snap.data() : null);
    })
  );
  return results;
};

/* ============================================================
 * POINTS / LEADERBOARD
 * ============================================================ */

const lastNDateStrings = (n: number): string[] => {
  const arr: string[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    arr.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`
    );
  }
  return arr;
};

const recomputeUserPoints = async (uid: string): Promise<void> => {
  const dates = lastNDateStrings(30);
  const days = await getDaysInRange(uid, dates);
  let total = 0;
  for (const d of dates) total += days[d]?.dayPoints ?? 0;
  await setDoc(
    doc(db, "users", uid),
    { points: total, pointsUpdatedAt: Date.now() },
    { merge: true }
  );
};

export type LeaderboardEntry = {
  uid: string;
  name: string;
  regNumber: string | null;
  className: string | null;
  points: number;
};

/**
 * Subscribe to the server-maintained `/leaderboard/global` doc.
 * The server refreshes this after every save (via /api/leaderboard/refresh),
 * so clients never need to query other students' user docs directly.
 */
export const subscribeLeaderboard = (
  topN: number,
  cb: (entries: LeaderboardEntry[]) => void
): Unsubscribe => {
  const ref = doc(db, "leaderboard", "global");
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        cb([]);
        return;
      }
      const data = snap.data() as { entries?: LeaderboardEntry[] };
      cb((data.entries ?? []).slice(0, topN));
    },
    () => cb([]) // permission errors → render empty
  );
};

/** Fire-and-forget call to refresh the leaderboard snapshot. */
export const refreshLeaderboard = async (): Promise<void> => {
  try {
    await apiFetch("/api/leaderboard/refresh", { method: "POST" });
  } catch (e) {
    // Don't fail user flows if the leaderboard refresh fails
    console.warn("Leaderboard refresh failed:", (e as Error).message);
  }
};

/* ============================================================
 * ADMIN ANALYTICS
 * ============================================================ */

export const getAllStudentDays = async (
  studentUids: string[],
  dates: string[]
): Promise<Record<string, Record<string, DayDoc>>> => {
  const result: Record<string, Record<string, DayDoc>> = {};
  await Promise.all(
    studentUids.map(async (uid) => {
      result[uid] = await getDaysInRange(uid, dates);
    })
  );
  return result;
};

/* ============================================================
 * SUMMARIES
 * ============================================================ */

export const completionPctOf = (day: DayDoc, totalTasks: number): number => {
  if (totalTasks === 0) return 0;
  const checks = day.checks ?? {};
  return Math.round((Object.keys(checks).length / totalTasks) * 100);
};

export const computeStreakFromDays = (
  daysByDate: Record<string, DayDoc>,
  orderedDatesNewestFirst: string[]
): number => {
  let streak = 0;
  for (let i = 0; i < orderedDatesNewestFirst.length; i++) {
    const iso = orderedDatesNewestFirst[i];
    const checks = daysByDate[iso]?.checks ?? {};
    if (Object.keys(checks).length === 0) {
      if (i === 0) continue;
      break;
    }
    streak += 1;
  }
  return streak;
};
