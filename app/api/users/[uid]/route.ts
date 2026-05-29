import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/admin-firebase";
import {
  ApiError,
  getCaller,
  requireClassScope,
  requireRole,
  tryHandler,
} from "@/lib/api-auth";
import type { Role } from "@/lib/types";

/**
 * DELETE /api/users/[uid]
 *
 * Deletes both the Firestore profile (with all day subdocs) AND the Auth
 * account. Caller permissions:
 *  - superadmin: can delete anyone except themselves
 *  - teacher: can delete only students in their own class
 */
export const DELETE = tryHandler(
  async (req: NextRequest, ctx: { params: Promise<{ uid: string }> }) => {
    const { uid } = await ctx.params;
    const caller = await getCaller(req);

    if (caller.uid === uid) {
      throw new ApiError(400, "You can't delete yourself");
    }

    const targetSnap = await adminDb().doc(`users/${uid}`).get();
    if (!targetSnap.exists) throw new ApiError(404, "User not found");
    const target = targetSnap.data() as {
      role?: Role;
      isAdmin?: boolean;
      classId?: string | null;
    };
    const targetRole: Role =
      target.role ?? (target.isAdmin ? "superadmin" : "student");

    if (targetRole === "superadmin") {
      throw new ApiError(403, "Cannot delete a superadmin");
    }

    if (targetRole === "teacher") {
      requireRole(caller, ["superadmin"]);
      // Unassign their class
      if (target.classId) {
        await adminDb()
          .doc(`classes/${target.classId}`)
          .set({ teacherUid: null }, { merge: true });
      }
    } else {
      // Student deletion: admin or teacher (class scope)
      requireRole(caller, ["superadmin", "teacher"]);
      requireClassScope(caller, target.classId ?? null);
    }

    // Delete all day subdocs in batches of 400
    const daysRef = adminDb().collection(`users/${uid}/days`);
    let snap = await daysRef.limit(400).get();
    while (!snap.empty) {
      const batch = adminDb().batch();
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      snap = await daysRef.limit(400).get();
    }

    // Delete profile
    await adminDb().doc(`users/${uid}`).delete();

    // Delete auth account
    try {
      await adminAuth().deleteUser(uid);
    } catch (e) {
      // If auth user already gone, fine — Firestore is the source of truth
      const code = (e as { code?: string }).code ?? "";
      if (code !== "auth/user-not-found") {
        console.warn("[delete-user] auth delete failed:", e);
      }
    }

    return NextResponse.json({ ok: true });
  }
);
