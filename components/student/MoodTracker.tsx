"use client";

import { useEffect, useState } from "react";

const MOODS = [
  { value: 1, emoji: "😞", label: "Tough" },
  { value: 2, emoji: "😕", label: "Meh" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Good" },
  { value: 5, emoji: "😄", label: "Great" },
] as const;

export function MoodTracker({
  mood,
  note,
  onChange,
}: {
  mood?: 1 | 2 | 3 | 4 | 5;
  note?: string;
  onChange: (mood: 1 | 2 | 3 | 4 | 5 | undefined, note: string) => void;
}) {
  const [localNote, setLocalNote] = useState(note ?? "");

  useEffect(() => {
    setLocalNote(note ?? "");
  }, [note]);

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <h3 className="mb-3 text-sm font-semibold text-slate-700">
        How are you feeling today?
      </h3>
      <div className="mb-3 flex justify-between gap-1">
        {MOODS.map((m) => (
          <button
            key={m.value}
            onClick={() => onChange(m.value, localNote)}
            className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-2 transition ${
              mood === m.value
                ? "bg-amber-50 ring-2 ring-amber-300"
                : "hover:bg-slate-50"
            }`}
            aria-label={m.label}
          >
            <span className="text-2xl">{m.emoji}</span>
            <span className="text-[10px] font-medium text-slate-500">
              {m.label}
            </span>
          </button>
        ))}
      </div>
      <textarea
        value={localNote}
        onChange={(e) => setLocalNote(e.target.value)}
        onBlur={() => onChange(mood, localNote)}
        placeholder="One thing about today..."
        rows={2}
        className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
      />
    </div>
  );
}
