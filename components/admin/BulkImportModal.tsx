"use client";

import { useMemo, useState } from "react";
import { X, Upload, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { bulkCreateStudents } from "@/lib/firestore";
import type { ClassDoc } from "@/lib/types";

type ParsedRow = {
  raw: string;
  regNumber: string;
  name: string;
  error?: string;
};

type RowStatus =
  | { state: "pending" }
  | { state: "creating" }
  | { state: "ok" }
  | { state: "skipped"; reason: string }
  | { state: "error"; message: string };

const EXAMPLE = `2024-CS-101, Ali Raza
2024-CS-102, Sara Khan
2024-CS-103, Bilal Ahmed`;

export function BulkImportModal({
  onClose,
  classes = [],
  defaultClassId = null,
  lockClass = false,
}: {
  onClose: () => void;
  classes?: ClassDoc[];
  defaultClassId?: string | null;
  lockClass?: boolean;
}) {
  const [raw, setRaw] = useState("");
  const [password, setPassword] = useState("");
  const [classId, setClassId] = useState<string>(defaultClassId ?? "");
  const [running, setRunning] = useState(false);
  const [statuses, setStatuses] = useState<Record<number, RowStatus>>({});
  const [done, setDone] = useState(false);

  const parsed = useMemo<ParsedRow[]>(() => {
    const lines = raw.split("\n");
    const seen = new Set<string>();
    return lines
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line): ParsedRow => {
        // Accept either comma OR tab as separator
        const parts = line.split(/\s*[,\t]\s*/);
        const regNumber = (parts[0] ?? "").trim();
        const name = parts.slice(1).join(", ").trim();

        if (!regNumber) {
          return { raw: line, regNumber: "", name, error: "Missing reg #" };
        }
        if (!name) {
          return { raw: line, regNumber, name: "", error: "Missing name" };
        }
        if (seen.has(regNumber.toLowerCase())) {
          return {
            raw: line,
            regNumber,
            name,
            error: "Duplicate reg # in this list",
          };
        }
        seen.add(regNumber.toLowerCase());
        return { raw: line, regNumber, name };
      });
  }, [raw]);

  const validCount = parsed.filter((r) => !r.error).length;
  const errorCount = parsed.filter((r) => r.error).length;
  const canRun = !running && validCount > 0 && password.length >= 6;

  const handleImport = async () => {
    setRunning(true);
    setDone(false);
    const next: Record<number, RowStatus> = {};
    for (let i = 0; i < parsed.length; i++) {
      if (parsed[i].error) {
        next[i] = { state: "skipped", reason: parsed[i].error! };
      } else {
        next[i] = { state: "creating" };
      }
    }
    setStatuses({ ...next });

    const validRows = parsed
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => !p.error);

    try {
      const results = await bulkCreateStudents(
        validRows.map(({ p }) => ({ regNumber: p.regNumber, name: p.name })),
        password,
        classId || null
      );

      // Map results back to row indices in order
      results.forEach((r, j) => {
        const targetIdx = validRows[j].i;
        if (r.status === "ok") next[targetIdx] = { state: "ok" };
        else next[targetIdx] = { state: "error", message: r.message };
      });
    } catch (err) {
      // Whole-request failure (e.g. auth/network) — mark all pending as errored
      const msg = (err as Error).message;
      for (const { i } of validRows) {
        next[i] = { state: "error", message: msg };
      }
    }

    setStatuses({ ...next });
    setRunning(false);
    setDone(true);
  };

  const summary = useMemo(() => {
    const counts = { ok: 0, error: 0, skipped: 0 };
    for (const s of Object.values(statuses)) {
      if (s.state === "ok") counts.ok++;
      else if (s.state === "error") counts.error++;
      else if (s.state === "skipped") counts.skipped++;
    }
    return counts;
  }, [statuses]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-slate-500" />
            <h2 className="text-lg font-bold text-slate-900">Bulk import students</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!done ? (
            <>
              <div className="mb-4">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Paste student list (one per line)
                </label>
                <p className="mb-2 text-xs text-slate-500">
                  Format: <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">regNumber, name</code>
                  &nbsp;— comma or tab separated.
                </p>
                <textarea
                  value={raw}
                  onChange={(e) => setRaw(e.target.value)}
                  placeholder={EXAMPLE}
                  rows={8}
                  spellCheck={false}
                  className="w-full resize-y rounded-lg border border-slate-200 p-3 font-mono text-xs focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="mb-4 grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Initial password for all
                  </label>
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Class for all
                  </label>
                  <select
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
                    disabled={lockClass}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none disabled:bg-slate-50"
                  >
                    <option value="">— Unassigned —</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {parsed.length > 0 && (
                <PreviewTable parsed={parsed} statuses={statuses} />
              )}
            </>
          ) : (
            <ResultsView parsed={parsed} statuses={statuses} summary={summary} />
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-4">
          <div className="text-xs text-slate-500">
            {!done ? (
              <>
                <span className="font-semibold text-slate-700">{validCount}</span> ready
                {errorCount > 0 && (
                  <>
                    {" · "}
                    <span className="font-semibold text-rose-600">{errorCount}</span> with errors
                  </>
                )}
              </>
            ) : (
              <>
                <span className="font-semibold text-emerald-700">{summary.ok}</span> added ·{" "}
                <span className="font-semibold text-rose-600">{summary.error}</span> failed ·{" "}
                <span className="font-semibold text-slate-500">{summary.skipped}</span> skipped
              </>
            )}
          </div>
          <div className="flex gap-2">
            {done ? (
              <button
                onClick={onClose}
                className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Done
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={running}
                  className="rounded-lg px-4 py-2 text-sm text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={!canRun}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {running && <Loader2 className="h-4 w-4 animate-spin" />}
                  {running ? "Importing…" : `Import ${validCount} students`}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviewTable({
  parsed,
  statuses,
}: {
  parsed: ParsedRow[];
  statuses: Record<number, RowStatus>;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-100">
      <table className="w-full text-xs">
        <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-3 py-2 text-left font-semibold">Reg #</th>
            <th className="px-3 py-2 text-left font-semibold">Name</th>
            <th className="px-3 py-2 text-right font-semibold">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {parsed.map((row, i) => (
            <tr
              key={i}
              className={row.error ? "bg-rose-50/50" : ""}
            >
              <td className="px-3 py-1.5 font-mono">{row.regNumber || "—"}</td>
              <td className="px-3 py-1.5">{row.name || "—"}</td>
              <td className="px-3 py-1.5 text-right">
                <StatusBadge row={row} status={statuses[i]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ResultsView({
  parsed,
  statuses,
  summary,
}: {
  parsed: ParsedRow[];
  statuses: Record<number, RowStatus>;
  summary: { ok: number; error: number; skipped: number };
}) {
  return (
    <>
      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-emerald-50 p-3 ring-1 ring-emerald-100">
          <div className="text-2xl font-bold text-emerald-700">{summary.ok}</div>
          <div className="text-[10px] uppercase tracking-wider text-emerald-700">Added</div>
        </div>
        <div className="rounded-lg bg-rose-50 p-3 ring-1 ring-rose-100">
          <div className="text-2xl font-bold text-rose-700">{summary.error}</div>
          <div className="text-[10px] uppercase tracking-wider text-rose-700">Failed</div>
        </div>
        <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-100">
          <div className="text-2xl font-bold text-slate-700">{summary.skipped}</div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500">Skipped</div>
        </div>
      </div>
      <PreviewTable parsed={parsed} statuses={statuses} />
    </>
  );
}

function StatusBadge({
  row,
  status,
}: {
  row: ParsedRow;
  status: RowStatus | undefined;
}) {
  if (row.error && !status) {
    return (
      <span className="inline-flex items-center gap-1 text-rose-600">
        <AlertCircle className="h-3 w-3" />
        {row.error}
      </span>
    );
  }
  if (!status || status.state === "pending") {
    return <span className="text-slate-400">Pending</span>;
  }
  if (status.state === "creating") {
    return (
      <span className="inline-flex items-center gap-1 text-slate-600">
        <Loader2 className="h-3 w-3 animate-spin" />
        Adding…
      </span>
    );
  }
  if (status.state === "ok") {
    return (
      <span className="inline-flex items-center gap-1 text-emerald-700">
        <CheckCircle2 className="h-3 w-3" />
        Added
      </span>
    );
  }
  if (status.state === "skipped") {
    return <span className="text-slate-400">Skipped — {status.reason}</span>;
  }
  return (
    <span className="inline-flex items-center gap-1 text-rose-600">
      <AlertCircle className="h-3 w-3" />
      {status.message}
    </span>
  );
}
