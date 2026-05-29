import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/admin-firebase";
import {
  ApiError,
  getCaller,
  requireClassScope,
  requireRole,
  tryHandler,
} from "@/lib/api-auth";
import { FieldValue } from "firebase-admin/firestore";

type Row = { regNumber: string; name: string };

const STUDENT_EMAIL_DOMAIN = "summer.local";
const regToEmail = (reg: string) =>
  `${reg.trim().toLowerCase()}@${STUDENT_EMAIL_DOMAIN}`;

type RowResult =
  | { regNumber: string; status: "ok"; uid: string }
  | { regNumber: string; status: "error"; message: string };

export const POST = tryHandler(async (req: NextRequest) => {
  const caller = await getCaller(req);
  const body = (await req.json()) as {
    rows?: Row[];
    password?: string;
    classId?: string | null;
  };

  if (!Array.isArray(body.rows) || body.rows.length === 0) {
    throw new ApiError(400, "rows is required");
  }
  if (typeof body.password !== "string" || body.password.length < 6) {
    throw new ApiError(400, "password must be at least 6 characters");
  }

  requireRole(caller, ["superadmin", "teacher"]);
  requireClassScope(caller, body.classId ?? null);

  const results: RowResult[] = [];
  for (const r of body.rows) {
    const reg = (r.regNumber ?? "").trim();
    const name = (r.name ?? "").trim();
    if (!reg) {
      results.push({ regNumber: reg, status: "error", message: "Missing reg #" });
      continue;
    }
    if (!name) {
      results.push({ regNumber: reg, status: "error", message: "Missing name" });
      continue;
    }
    const email = regToEmail(reg);
    try {
      const userRecord = await adminAuth().createUser({
        email,
        password: body.password,
        displayName: name,
      });
      await adminDb().doc(`users/${userRecord.uid}`).set({
        regNumber: reg.toUpperCase(),
        name,
        email,
        role: "student",
        classId: body.classId ?? null,
        points: 0,
        createdAt: FieldValue.serverTimestamp(),
      });
      results.push({ regNumber: reg, status: "ok", uid: userRecord.uid });
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      let message: string;
      if (code === "auth/email-already-exists") message = "Reg # already exists";
      else if (code === "auth/invalid-email") message = "Invalid characters in reg #";
      else if (code === "auth/weak-password") message = "Password too weak";
      else message = code || (e as Error).message;
      results.push({ regNumber: reg, status: "error", message });
    }
  }

  return NextResponse.json({ results });
});
