import type { Task, DayDoc, Category } from "./types";
import { CATEGORY_META } from "./types";
import { formatISO } from "./dateUtils";

export type AchievementId =
  | "first_check"
  | "first_full_day"
  | "streak_3"
  | "streak_7"
  | "streak_14"
  | "streak_30"
  | "perfect_week"
  | "early_bird"
  | "night_owl"
  | "well_rounded"
  | "weekend_warrior"
  | "consistency_50";

export type Achievement = {
  id: AchievementId;
  name: string;
  description: string;
  emoji: string;
  /** Tier: tweaks visual emphasis */
  tier: "bronze" | "silver" | "gold";
};

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: "first_check",
    name: "First step",
    description: "Save your first task",
    emoji: "👣",
    tier: "bronze",
  },
  {
    id: "first_full_day",
    name: "Clean sweep",
    description: "Complete every task in a single day",
    emoji: "🧹",
    tier: "silver",
  },
  {
    id: "streak_3",
    name: "Warming up",
    description: "Active 3 days in a row",
    emoji: "🌱",
    tier: "bronze",
  },
  {
    id: "streak_7",
    name: "Week strong",
    description: "Active 7 days in a row",
    emoji: "🔥",
    tier: "silver",
  },
  {
    id: "streak_14",
    name: "Fortnight",
    description: "Active 14 days in a row",
    emoji: "🚀",
    tier: "gold",
  },
  {
    id: "streak_30",
    name: "Month master",
    description: "Active 30 days in a row",
    emoji: "🏆",
    tier: "gold",
  },
  {
    id: "perfect_week",
    name: "Perfect week",
    description: "7 days in a row at 100%",
    emoji: "💎",
    tier: "gold",
  },
  {
    id: "early_bird",
    name: "Early bird",
    description: "Save a task before 7 AM",
    emoji: "🌅",
    tier: "bronze",
  },
  {
    id: "night_owl",
    name: "Night owl",
    description: "Save a task after 10 PM",
    emoji: "🌙",
    tier: "bronze",
  },
  {
    id: "well_rounded",
    name: "Well rounded",
    description: "Check at least one task in every category in a single day",
    emoji: "🎯",
    tier: "silver",
  },
  {
    id: "weekend_warrior",
    name: "Weekend warrior",
    description: "Stay active on a Saturday and Sunday",
    emoji: "⚔️",
    tier: "silver",
  },
  {
    id: "consistency_50",
    name: "Half and half",
    description: "50% completion over any 7-day window",
    emoji: "⚖️",
    tier: "silver",
  },
];

export type AchievementProgress = {
  achievement: Achievement;
  unlocked: boolean;
  unlockedDate?: string; // YYYY-MM-DD
};

/**
 * Evaluate all achievements against the given days + task list.
 * `days` is keyed by ISO date. Order doesn't matter — we scan everything.
 */
export const evaluateAchievements = (
  daysByDate: Record<string, DayDoc>,
  tasks: Task[]
): AchievementProgress[] => {
  const dates = Object.keys(daysByDate).sort(); // ascending
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const allCategories: Category[] = ["study", "health", "spiritual", "personal", "fun"];
  const presentCategories = new Set(tasks.map((t) => t.category));

  // Pre-compute: per-day completion count + first-check time + categories touched
  type DayMeta = {
    date: string;
    doneCount: number;
    isFull: boolean;
    earliestAt?: number;
    latestAt?: number;
    categoriesHit: Set<Category>;
  };

  const meta: DayMeta[] = dates.map((iso) => {
    const day = daysByDate[iso];
    const checks = day?.checks ?? {};
    const ids = Object.keys(checks);
    const cats = new Set<Category>();
    let earliest: number | undefined;
    let latest: number | undefined;
    for (const id of ids) {
      const at = checks[id]?.at;
      if (at) {
        if (earliest === undefined || at < earliest) earliest = at;
        if (latest === undefined || at > latest) latest = at;
      }
      const t = taskById.get(id);
      if (t) cats.add(t.category);
    }
    return {
      date: iso,
      doneCount: ids.length,
      isFull: tasks.length > 0 && ids.length >= tasks.length,
      earliestAt: earliest,
      latestAt: latest,
      categoriesHit: cats,
    };
  });

  const unlocks: Partial<Record<AchievementId, string>> = {};

  // first_check
  for (const m of meta) {
    if (m.doneCount > 0) {
      unlocks.first_check = m.date;
      break;
    }
  }

  // first_full_day
  for (const m of meta) {
    if (m.isFull) {
      unlocks.first_full_day = m.date;
      break;
    }
  }

  // streaks
  const activeDates = new Set(meta.filter((m) => m.doneCount > 0).map((m) => m.date));
  unlocks.streak_3 = findStreakUnlockDate(activeDates, 3);
  unlocks.streak_7 = findStreakUnlockDate(activeDates, 7);
  unlocks.streak_14 = findStreakUnlockDate(activeDates, 14);
  unlocks.streak_30 = findStreakUnlockDate(activeDates, 30);

  // perfect_week (7 in a row at 100%)
  const fullDates = new Set(meta.filter((m) => m.isFull).map((m) => m.date));
  unlocks.perfect_week = findStreakUnlockDate(fullDates, 7);

  // early_bird (any save before 7 AM local)
  for (const m of meta) {
    if (m.earliestAt) {
      const hour = new Date(m.earliestAt).getHours();
      if (hour < 7) {
        unlocks.early_bird = m.date;
        break;
      }
    }
  }

  // night_owl (any save at or after 22:00 local)
  for (const m of meta) {
    if (m.latestAt) {
      const hour = new Date(m.latestAt).getHours();
      if (hour >= 22) {
        unlocks.night_owl = m.date;
        break;
      }
    }
  }

  // well_rounded — needs at least one check in every category present in the task list
  for (const m of meta) {
    let allHit = true;
    for (const c of presentCategories) {
      if (!m.categoriesHit.has(c)) {
        allHit = false;
        break;
      }
    }
    if (allHit && presentCategories.size > 0) {
      unlocks.well_rounded = m.date;
      break;
    }
  }

  // weekend_warrior — a Saturday + adjacent Sunday both active
  for (const m of meta) {
    const d = parseISO(m.date);
    if (d.getDay() !== 6) continue; // Saturday
    const sun = formatISO(addDays(d, 1));
    if (activeDates.has(m.date) && activeDates.has(sun)) {
      unlocks.weekend_warrior = sun;
      break;
    }
  }

  // consistency_50 — any 7-day window averaging >= 50% completion
  if (tasks.length > 0) {
    for (let i = 0; i <= meta.length - 7; i++) {
      const window = meta.slice(i, i + 7);
      const totalDone = window.reduce((acc, w) => acc + w.doneCount, 0);
      const max = tasks.length * 7;
      if (totalDone / max >= 0.5) {
        unlocks.consistency_50 = window[6].date;
        break;
      }
    }
  }

  // Ignore unused but exported
  void allCategories;

  return ACHIEVEMENTS.map((a) => ({
    achievement: a,
    unlocked: !!unlocks[a.id],
    unlockedDate: unlocks[a.id],
  }));
};

/* ---------- helpers ---------- */

const parseISO = (iso: string): Date => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const addDays = (d: Date, n: number): Date => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

const findStreakUnlockDate = (
  activeDates: Set<string>,
  length: number
): string | undefined => {
  const sorted = [...activeDates].sort();
  let run: string[] = [];
  for (const iso of sorted) {
    if (run.length === 0) {
      run.push(iso);
      continue;
    }
    const prev = parseISO(run[run.length - 1]);
    const cur = parseISO(iso);
    const diffMs = cur.getTime() - prev.getTime();
    if (Math.round(diffMs / 86_400_000) === 1) {
      run.push(iso);
    } else {
      run = [iso];
    }
    if (run.length >= length) return run[run.length - 1];
  }
  return undefined;
};

export const TIER_STYLES: Record<
  Achievement["tier"],
  { ring: string; bg: string; text: string; emoji: string }
> = {
  bronze: {
    ring: "ring-amber-200",
    bg: "bg-amber-50",
    text: "text-amber-800",
    emoji: "from-amber-200 to-amber-400",
  },
  silver: {
    ring: "ring-slate-300",
    bg: "bg-slate-50",
    text: "text-slate-700",
    emoji: "from-slate-200 to-slate-400",
  },
  gold: {
    ring: "ring-yellow-300",
    bg: "bg-gradient-to-br from-amber-50 to-yellow-100",
    text: "text-amber-900",
    emoji: "from-yellow-300 to-amber-500",
  },
};

// Re-export CATEGORY_META so consumers can colorize too
export { CATEGORY_META };
