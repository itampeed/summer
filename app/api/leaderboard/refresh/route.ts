import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/admin-firebase";
import { getCaller, tryHandler } from "@/lib/api-auth";

const TOP_N = 5;

/**
 * POST /api/leaderboard/refresh
 *
 * Recomputes the top-N student leaderboard from the `users` collection and
 * writes the snapshot to `/leaderboard/global`. Any signed-in user may call
 * this — it does no work proportional to user input.
 *
 * Why a snapshot doc?
 *   Students must not be able to read every other student's profile
 *   directly (privacy + tight Firestore rules). The leaderboard doc holds
 *   only the public top N — safe for anyone signed in to read.
 */
export const POST = tryHandler(async (req: NextRequest) => {
  // Just verify they're signed in — any role may trigger a refresh.
  await getCaller(req);

  const [usersSnap, classesSnap] = await Promise.all([
    adminDb().collection("users").where("role", "==", "student").get(),
    adminDb().collection("classes").get(),
  ]);

  const classNameById = new Map<string, string>();
  classesSnap.docs.forEach((d) => {
    const name = (d.data() as { name?: string }).name;
    if (name) classNameById.set(d.id, name);
  });

  type Entry = {
    uid: string;
    name: string;
    regNumber: string | null;
    className: string | null;
    points: number;
  };

  const all: Entry[] = usersSnap.docs.map((d) => {
    const data = d.data() as {
      name?: string;
      regNumber?: string | null;
      classId?: string | null;
      points?: number;
    };
    return {
      uid: d.id,
      name: data.name ?? "Unknown",
      regNumber: data.regNumber ?? null,
      className: data.classId ? classNameById.get(data.classId) ?? null : null,
      points: data.points ?? 0,
    };
  });

  const entries = all
    .filter((e) => e.points > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, TOP_N);

  await adminDb().doc("leaderboard/global").set({
    entries,
    topN: TOP_N,
    updatedAt: Date.now(),
  });

  return NextResponse.json({ entries });
});
