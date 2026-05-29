"use client";

import { useEffect, useState } from "react";
import { Trophy, Crown } from "lucide-react";
import {
  subscribeLeaderboard,
  type LeaderboardEntry,
} from "@/lib/firestore";

export function Leaderboard({
  currentUid,
  topN = 5,
}: {
  currentUid: string;
  topN?: number;
}) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    const unsub = subscribeLeaderboard(topN, setEntries);
    return () => unsub();
  }, [topN]);

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Trophy className="h-4 w-4 text-amber-500" />
          Top students
        </h3>
        <span className="text-xs text-slate-400">Last 30 days · all classes</span>
      </div>

      {entries.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-400">
          No points yet. Be the first on the board!
        </p>
      ) : (
        <ul className="space-y-1.5">
          {entries.map((e, i) => {
            const medal = ["🥇", "🥈", "🥉"][i] ?? null;
            const isMe = e.uid === currentUid;
            return (
              <li
                key={e.uid}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 transition ${
                  isMe
                    ? "bg-gradient-to-r from-amber-50 to-amber-50/30 ring-1 ring-amber-200"
                    : i === 0
                    ? "bg-gradient-to-r from-amber-50/50 to-transparent"
                    : ""
                }`}
              >
                <div className="flex h-7 w-7 items-center justify-center text-base">
                  {medal ? (
                    <span>{medal}</span>
                  ) : (
                    <span className="text-xs font-bold text-slate-400">
                      {i + 1}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`truncate text-sm font-semibold ${
                        isMe ? "text-amber-900" : "text-slate-900"
                      }`}
                    >
                      {e.name}
                    </span>
                    {isMe && (
                      <span className="rounded bg-amber-200 px-1 text-[9px] font-bold uppercase text-amber-900">
                        you
                      </span>
                    )}
                    {i === 0 && (
                      <Crown className="h-3 w-3 text-amber-500" />
                    )}
                  </div>
                  {e.className && (
                    <div className="truncate text-[10px] text-slate-400">
                      {e.className}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-slate-900">
                    {e.points}
                  </div>
                  <div className="text-[9px] uppercase text-slate-400">pts</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
