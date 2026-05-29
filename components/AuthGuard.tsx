"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { isStaff } from "@/lib/types";

type Mode = "student" | "admin" | "superadmin" | "public";

export function AuthGuard({
  mode,
  children,
}: {
  mode: Mode;
  children: React.ReactNode;
}) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;

    if (mode === "public") {
      if (user && profile) {
        router.replace(isStaff(profile.role) ? "/admin" : "/");
      }
      return;
    }

    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (!profile) return;

    if (mode === "admin" && !isStaff(profile.role)) {
      router.replace("/");
    } else if (mode === "superadmin" && profile.role !== "superadmin") {
      router.replace("/admin");
    } else if (mode === "student" && isStaff(profile.role)) {
      router.replace("/admin");
    }
  }, [loading, user, profile, mode, router, pathname]);

  if (loading || (mode !== "public" && (!user || !profile))) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-sm text-slate-400">Loading…</div>
      </div>
    );
  }

  if (mode === "public" && user && profile) return null;
  if (mode === "admin" && profile && !isStaff(profile.role)) return null;
  if (mode === "superadmin" && profile && profile.role !== "superadmin") return null;
  if (mode === "student" && profile && isStaff(profile.role)) return null;

  return <>{children}</>;
}
