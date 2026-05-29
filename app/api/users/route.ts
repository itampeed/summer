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

type CreateBody =
  | {
      kind: "student";
      regNumber: string;
      name: string;
      password: string;
      classId: string | null;
    }
  | {
      kind: "teacher";
      email: string;
      name: string;
      password: string;
      classId: string | null;
    };

const STUDENT_EMAIL_DOMAIN = "summer.local";
const regToEmail = (reg: string) =>
  `${reg.trim().toLowerCase()}@${STUDENT_EMAIL_DOMAIN}`;

export const POST = tryHandler(async (req: NextRequest) => {
  const caller = await getCaller(req);
  const body = (await req.json()) as CreateBody;

  if (!body || typeof body !== "object" || !("kind" in body)) {
    throw new ApiError(400, "Missing kind");
  }
  if (typeof body.password !== "string" || body.password.length < 6) {
    throw new ApiError(400, "Password must be at least 6 characters");
  }
  if (!body.name || !body.name.trim()) {
    throw new ApiError(400, "Name is required");
  }

  if (body.kind === "student") {
    // Students: admin or teacher (class scope enforced)
    requireRole(caller, ["superadmin", "teacher"]);
    requireClassScope(caller, body.classId ?? null);
    if (!body.regNumber || !body.regNumber.trim()) {
      throw new ApiError(400, "Registration number is required");
    }
    return await createStudent(body);
  }

  if (body.kind === "teacher") {
    // Teachers: only superadmin can create
    requireRole(caller, ["superadmin"]);
    if (!body.email || !body.email.trim()) {
      throw new ApiError(400, "Email is required");
    }
    return await createTeacher(body);
  }

  throw new ApiError(400, "Unknown kind");
});

async function createStudent(body: {
  regNumber: string;
  name: string;
  password: string;
  classId: string | null;
}): Promise<NextResponse> {
  const email = regToEmail(body.regNumber);
  let userRecord;
  try {
    userRecord = await adminAuth().createUser({
      email,
      password: body.password,
      displayName: body.name.trim(),
    });
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    if (code === "auth/email-already-exists")
      throw new ApiError(409, "Registration number is already taken");
    if (code === "auth/invalid-email")
      throw new ApiError(400, "Registration number has invalid characters");
    throw e;
  }

  await adminDb().doc(`users/${userRecord.uid}`).set({
    regNumber: body.regNumber.trim().toUpperCase(),
    name: body.name.trim(),
    email,
    role: "student",
    classId: body.classId ?? null,
    points: 0,
    createdAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({
    uid: userRecord.uid,
    profile: {
      uid: userRecord.uid,
      regNumber: body.regNumber.trim().toUpperCase(),
      name: body.name.trim(),
      email,
      role: "student",
      classId: body.classId ?? null,
      points: 0,
    },
  });
}

async function createTeacher(body: {
  email: string;
  name: string;
  password: string;
  classId: string | null;
}): Promise<NextResponse> {
  const email = body.email.trim().toLowerCase();
  let userRecord;
  try {
    userRecord = await adminAuth().createUser({
      email,
      password: body.password,
      displayName: body.name.trim(),
    });
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    if (code === "auth/email-already-exists")
      throw new ApiError(409, "Email is already used");
    if (code === "auth/invalid-email")
      throw new ApiError(400, "Invalid email");
    throw e;
  }

  await adminDb().doc(`users/${userRecord.uid}`).set({
    regNumber: null,
    name: body.name.trim(),
    email,
    role: "teacher",
    classId: body.classId ?? null,
    createdAt: FieldValue.serverTimestamp(),
  });

  if (body.classId) {
    await adminDb()
      .doc(`classes/${body.classId}`)
      .set({ teacherUid: userRecord.uid }, { merge: true });
  }

  return NextResponse.json({
    uid: userRecord.uid,
    profile: {
      uid: userRecord.uid,
      regNumber: null,
      name: body.name.trim(),
      email,
      role: "teacher",
      classId: body.classId ?? null,
    },
  });
}
