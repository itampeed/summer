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
 * POST /api/users/[uid]/reset-password
 * Body: { newPassword: string }
 *
 * Caller permissions:
 *   - superadmin: any non-admin user
 *   - teacher: only students in their own class
 */
export const POST = tryHandler(
  async (req: NextRequest, ctx: { params: Promise<{ uid: string }> }) => {
    const { uid } = await ctx.params;
    const caller = await getCaller(req);
    const body = (await req.json()) as { newPassword?: string };
    const newPassword = body?.newPassword;
    if (!newPassword || newPassword.length < 6) {
      throw new ApiError(400, "newPassword must be at least 6 characters");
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
      throw new ApiError(403, "Can't reset another admin's password");
    }
    if (targetRole === "teacher") {
      requireRole(caller, ["superadmin"]);
    } else {
      requireRole(caller, ["superadmin", "teacher"]);
      requireClassScope(caller, target.classId ?? null);
    }

    await adminAuth().updateUser(uid, { password: newPassword });
    return NextResponse.json({ ok: true });
  }
);
