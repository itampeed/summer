"use client";

import { Sun, LogOut, History } from "lucide-react";
import Link from "next/link";
import { formatDateLong } from "@/lib/dateUtils";
import { useAuth } from "@/lib/auth";

export function DateHeader({
  name,
  date,
}: {
  name: string;
  date: string;
}) {
  const { signOut } = useAuth();
  const greeting = getGreeting();
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-400 text-white shadow-lg shadow-orange-200">
          <Sun className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {greeting}
            {name ? `, ${name}` : ""} 👋
          </h1>
          <p className="text-sm text-slate-500">{formatDateLong(date)}</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Link
          href="/history"
          className="rounded-xl p-2 text-slate-400 transition hover:bg-white hover:text-slate-700"
          aria-label="History"
          title="History"
        >
          <History className="h-5 w-5" />
        </Link>
        <button
          onClick={() => signOut()}
          className="rounded-xl p-2 text-slate-400 transition hover:bg-white hover:text-slate-700"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
