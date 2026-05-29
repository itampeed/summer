import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "./admin-firebase";
import type { Role } from "./types";

export type CallerContext = {
  uid: string;
  email: string | null;
  role: Role;
  classId: string | null;
};

/**
 * Verify the Authorization: Bearer <idToken> header and resolve the caller's
 * profile (role + classId) from Firestore.
 *
 * Throws an `ApiError` on any failure — handle with `tryHandler`.
 */
export async function getCaller(req: NextRequest): Promise<CallerContext> {
  const header = req.headers.get("authorization") ?? "";
  const m = header.match(/^Bearer (.+)$/i);
  if (!m) throw new ApiError(401, "Missing bearer token");

  let decoded;
  try {
    decoded = await adminAuth().verifyIdToken(m[1]);
  } catch {
    throw new ApiError(401, "Invalid or expired token");
  }

  const snap = await adminDb().doc(`users/${decoded.uid}`).get();
  if (!snap.exists) throw new ApiError(403, "No profile for caller");
  const data = snap.data() as {
    role?: Role;
    isAdmin?: boolean;
    classId?: string | null;
  };
  const role: Role =
    data.role ?? (data.isAdmin ? "superadmin" : "student");

  return {
    uid: decoded.uid,
    email: decoded.email ?? null,
    role,
    classId: data.classId ?? null,
  };
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Wrap a route handler so any thrown ApiError becomes a proper JSON response.
 */
export function tryHandler<TArgs extends unknown[]>(
  fn: (req: NextRequest, ...args: TArgs) => Promise<NextResponse>
) {
  return async (req: NextRequest, ...args: TArgs): Promise<NextResponse> => {
    try {
      return await fn(req, ...args);
    } catch (e) {
      if (e instanceof ApiError) {
        return NextResponse.json({ error: e.message }, { status: e.status });
      }
      const msg = (e as Error).message ?? "Internal error";
      console.error("[api error]", e);
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  };
}

/** Throw if the caller isn't allowed. */
export function requireRole(
  caller: CallerContext,
  roles: Role[]
): void {
  if (!roles.includes(caller.role)) {
    throw new ApiError(403, `Forbidden: requires role ${roles.join(" or ")}`);
  }
}

/** Throw if the caller is a teacher and the targeted classId isn't theirs. */
export function requireClassScope(
  caller: CallerContext,
  classId: string | null
): void {
  if (caller.role === "superadmin") return;
  if (caller.role !== "teacher") {
    throw new ApiError(403, "Not a teacher");
  }
  if (!caller.classId) {
    throw new ApiError(403, "Teacher has no class assigned");
  }
  if (classId !== caller.classId) {
    throw new ApiError(403, "Class outside your scope");
  }
}
