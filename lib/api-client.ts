import { auth } from "./firebase";

/**
 * Call a server API endpoint with the current user's Firebase ID token in
 * the Authorization header. Throws an Error with a useful message on failure.
 */
export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  const token = await user.getIdToken();

  const res = await fetch(path, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // ignore — empty body
  }

  if (!res.ok) {
    const err = (json as { error?: string } | null)?.error;
    const e: Error & { code?: string } = new Error(
      err ?? `Request failed (${res.status})`
    );
    // Map common server messages back to the codes the UI already handles
    if (err === "Registration number is already taken")
      e.code = "auth/email-already-in-use";
    else if (err === "Email is already used") e.code = "auth/email-already-in-use";
    else if (err?.includes("invalid")) e.code = "auth/invalid-email";
    throw e;
  }

  return json as T;
}
