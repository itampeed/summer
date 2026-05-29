import type { Task } from "./types";

/**
 * Points awarded for a check, based on how close the check time is to
 * the task's target time. Symmetric (early or late is equally penalized).
 *
 * No target → flat 50 points for completion.
 * With target → max(10, 100 − distanceMinutes × 0.5). Examples:
 *   on time         → 100
 *   ±10 minutes     → 95
 *   ±60 minutes     → 70
 *   ±180+ minutes   → 10 (floor)
 *
 * Maximum 100 per task per day.
 */
export const MAX_TASK_POINTS = 100;
export const FLAT_POINTS_NO_TARGET = 50;
export const POINTS_FLOOR_WITH_TARGET = 10;

export const pointsForCheck = (task: Task, checkedAtMs: number): number => {
  if (!task.targetTime) return FLAT_POINTS_NO_TARGET;
  const target = parseTargetMs(task.targetTime, checkedAtMs);
  const distMin = Math.abs(checkedAtMs - target) / 60_000;
  const raw = MAX_TASK_POINTS - distMin * 0.5;
  return Math.max(POINTS_FLOOR_WITH_TARGET, Math.round(raw));
};

/**
 * Convert "HH:MM" + a reference timestamp (the moment the user clicked save)
 * into the ms-epoch of the target time on the SAME local calendar day as
 * the reference.
 */
const parseTargetMs = (hhmm: string, referenceMs: number): number => {
  const [h, m] = hhmm.split(":").map(Number);
  const ref = new Date(referenceMs);
  const target = new Date(
    ref.getFullYear(),
    ref.getMonth(),
    ref.getDate(),
    h,
    m,
    0,
    0
  );
  return target.getTime();
};

/**
 * Validate "HH:MM" format. Returns the normalized "HH:MM" or null.
 */
export const normalizeTargetTime = (raw: string | undefined): string | null => {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^\d{1,2}:\d{2}$/.test(trimmed)) return null;
  const [h, m] = trimmed.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

export const formatTargetTime = (hhmm: string): string => {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
};
