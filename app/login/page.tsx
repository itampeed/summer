"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Sun, LogIn, Eye, EyeOff, GraduationCap, BookOpen } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { AuthGuard } from "@/components/AuthGuard";

type Mode = "student" | "teacher";

function LoginInner() {
  const { signIn } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/";

  const [mode, setMode] = useState<Mode>("student");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(identifier, password);
      router.replace(next);
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (code === "auth/invalid-credential" || code === "auth/wrong-password")
        setError("Incorrect reg number / email or password.");
      else if (code === "auth/user-not-found")
        setError("No account found. Ask your admin to register you.");
      else if (code === "auth/too-many-requests")
        setError("Too many attempts. Try again in a few minutes.");
      else if (
        code === "auth/operation-not-allowed" ||
        code === "auth/configuration-not-found"
      )
        setError(
          "Email/Password sign-in isn't enabled in Firebase. Open Firebase Console → Authentication → Sign-in method → enable Email/Password."
        );
      else setError(`Sign-in failed: ${code || (err as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-sky-100 via-slate-50 to-amber-50 p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-400 text-white shadow-lg shadow-orange-200">
            <Sun className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Summer Tracker</h1>
            <p className="text-xs text-slate-500">Sign in to continue</p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-100">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("student");
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
                mode === "student"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Sign in as Student
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("teacher");
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
                mode === "teacher"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Sign in as Teacher
            </button>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              {mode === "student" ? "Registration number" : "Email"}
            </label>
            <input
              autoFocus
              type={mode === "student" ? "text" : "email"}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={
                mode === "student" ? "e.g. 2024-CS-101" : "you@school.com"
              }
              required
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 pr-10 text-sm focus:border-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                tabIndex={-1}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 ring-1 ring-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            {busy ? "Signing in…" : "Sign in"}
          </button>

          <p className="pt-2 text-center text-xs text-slate-400">
            {mode === "student"
              ? "Use the registration number your admin gave you."
              : "Teachers & admins both sign in with email."}
          </p>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthGuard mode="public">
      <Suspense fallback={null}>
        <LoginInner />
      </Suspense>
    </AuthGuard>
  );
}
