"use client";

import { AuthGuard } from "@/components/AuthGuard";
import { AdminNav } from "@/components/admin/AdminNav";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard mode="admin">
      <div className="flex min-h-screen flex-col bg-slate-50 md:flex-row">
        <AdminNav />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl p-4 sm:p-6">{children}</div>
        </main>
      </div>
    </AuthGuard>
  );
}
