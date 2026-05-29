"use client";

export function StatTile({
  label,
  value,
  sub,
  accent = "slate",
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: "slate" | "emerald" | "amber" | "rose" | "sky" | "violet";
}) {
  const accents = {
    slate: "from-slate-100 to-slate-50",
    emerald: "from-emerald-100 to-emerald-50",
    amber: "from-amber-100 to-amber-50",
    rose: "from-rose-100 to-rose-50",
    sky: "from-sky-100 to-sky-50",
    violet: "from-violet-100 to-violet-50",
  };
  return (
    <div
      className={`rounded-2xl bg-gradient-to-br ${accents[accent]} p-4 ring-1 ring-slate-100`}
    >
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="mt-1 text-3xl font-bold text-slate-900">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}
