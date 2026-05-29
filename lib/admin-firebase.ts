import "server-only";
import fs from "node:fs";
import path from "node:path";
import { initializeApp, getApps, cert, App } from "firebase-admin/app";
import { getAuth, Auth } from "firebase-admin/auth";
import { getFirestore, Firestore } from "firebase-admin/firestore";

/**
 * Initialize Firebase Admin SDK.
 *
 * Looks for a service account in this order:
 *   1. FIREBASE_ADMIN_SDK_JSON env var (full JSON as a string) — production
 *   2. Any file matching *firebase-adminsdk*.json in the project root — local dev
 *
 * Never read service-account credentials from a file path the client controls.
 */
function loadCredentials():
  | { type: "env"; json: Record<string, unknown> }
  | { type: "file"; path: string; json: Record<string, unknown> }
  | null {
  const fromEnv = process.env.FIREBASE_ADMIN_SDK_JSON;
  if (fromEnv && fromEnv.trim().length > 0) {
    try {
      return { type: "env", json: JSON.parse(fromEnv) };
    } catch (e) {
      throw new Error(
        "FIREBASE_ADMIN_SDK_JSON is set but isn't valid JSON: " +
          (e as Error).message
      );
    }
  }

  // Local dev: look for *firebase-adminsdk*.json in the project root
  const root = process.cwd();
  let match: string | null = null;
  try {
    const entries = fs.readdirSync(root);
    match =
      entries.find((f) => /firebase-adminsdk.*\.json$/i.test(f)) ?? null;
  } catch {
    // ignore
  }
  if (match) {
    const p = path.join(root, match);
    const json = JSON.parse(fs.readFileSync(p, "utf8")) as Record<
      string,
      unknown
    >;
    return { type: "file", path: p, json };
  }

  return null;
}

let app: App | null = null;
let initError: Error | null = null;

function getAdminApp(): App {
  if (app) return app;
  if (initError) throw initError;

  if (getApps().length > 0) {
    app = getApps()[0];
    return app;
  }

  try {
    const creds = loadCredentials();
    if (!creds) {
      throw new Error(
        "No Firebase Admin credentials found. Either set FIREBASE_ADMIN_SDK_JSON env var, or place a *firebase-adminsdk*.json file in the project root."
      );
    }
    app = initializeApp({
      credential: cert(creds.json as Parameters<typeof cert>[0]),
    });
    return app;
  } catch (e) {
    initError = e as Error;
    throw initError;
  }
}

export const adminAuth = (): Auth => getAuth(getAdminApp());
export const adminDb = (): Firestore => getFirestore(getAdminApp());
