"use client";

import { useState } from "react";
import { Trophy, X, Sparkles } from "lucide-react";
import {
  ACHIEVEMENTS,
  TIER_STYLES,
  type AchievementProgress,
} from "@/lib/achievements";
import { formatShortDate } from "@/lib/dateUtils";

export function AchievementsRow({ progress }: { progress: AchievementProgress[] }) {
  const [open, setOpen] = useState(false);
  const unlocked = progress.filter((p) => p.unlocked);
  const total = ACHIEVEMENTS.length;

  // Top 5 by recency, gold tier first
  const featured = [...unlocked]
    .sort((a, b) => {
      const tierRank = { gold: 0, silver: 1, bronze: 2 } as const;
      const t = tierRank[a.achievement.tier] - tierRank[b.achievement.tier];
      if (t !== 0) return t;
      return (b.unlockedDate ?? "").localeCompare(a.unlockedDate ?? "");
    })
    .slice(0, 5);

  return (
    <>
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Trophy className="h-4 w-4 text-amber-500" />
            Achievements
          </h3>
          <button
            onClick={() => setOpen(true)}
            className="text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            {unlocked.length}/{total} unlocked →
          </button>
        </div>

        {unlocked.length === 0 ? (
          <p className="text-xs text-slate-400">
            Save your first task to start unlocking badges.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {featured.map((p) => (
              <button
                key={p.achievement.id}
                onClick={() => setOpen(true)}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${TIER_STYLES[p.achievement.tier].bg} ${TIER_STYLES[p.achievement.tier].text} ${TIER_STYLES[p.achievement.tier].ring}`}
                title={p.achievement.description}
              >
                <span className="text-base leading-none">{p.achievement.emoji}</span>
                {p.achievement.name}
              </button>
            ))}
            {unlocked.length > featured.length && (
              <button
                onClick={() => setOpen(true)}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
              >
                +{unlocked.length - featured.length} more
              </button>
            )}
          </div>
        )}
      </div>

      {open && <AchievementsModal progress={progress} onClose={() => setOpen(false)} />}
    </>
  );
}

function AchievementsModal({
  progress,
  onClose,
}: {
  progress: AchievementProgress[];
  onClose: () => void;
}) {
  const unlocked = progress.filter((p) => p.unlocked);
  const locked = progress.filter((p) => !p.unlocked);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            <h2 className="text-lg font-bold text-slate-900">Achievements</h2>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
              {unlocked.length}/{progress.length}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {unlocked.length > 0 && (
            <section className="mb-6">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Unlocked
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {unlocked.map((p) => (
                  <BadgeCard key={p.achievement.id} progress={p} />
                ))}
              </div>
            </section>
          )}
          {locked.length > 0 && (
            <section>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Still to earn
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {locked.map((p) => (
                  <BadgeCard key={p.achievement.id} progress={p} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function BadgeCard({ progress }: { progress: AchievementProgress }) {
  const { achievement, unlocked, unlockedDate } = progress;
  const tier = TIER_STYLES[achievement.tier];
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border p-3 transition ${
        unlocked
          ? `${tier.bg} ${tier.ring} ring-1 border-transparent`
          : "border-slate-100 bg-white opacity-70"
      }`}
    >
      <div
        className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl text-2xl ${
          unlocked
            ? `bg-gradient-to-br ${tier.emoji} text-white shadow-sm`
            : "bg-slate-100 grayscale"
        }`}
      >
        {achievement.emoji}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <h4 className={`text-sm font-semibold ${unlocked ? tier.text : "text-slate-500"}`}>
            {achievement.name}
          </h4>
          <span className="text-[9px] font-medium uppercase tracking-wider text-slate-400">
            {achievement.tier}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">{achievement.description}</p>
        {unlocked && unlockedDate && (
          <p className="mt-1 text-[10px] font-medium text-slate-400">
            Earned {formatShortDate(unlockedDate)}
          </p>
        )}
      </div>
    </div>
  );
}
