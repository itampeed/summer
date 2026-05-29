export type Category = "study" | "health" | "spiritual" | "personal" | "fun";

export type Role = "superadmin" | "teacher" | "student";

export type Task = {
  id: string;
  title: string;
  emoji: string;
  category: Category;
  /** Optional target time "HH:MM" (24h local). Drives time-based points. */
  targetTime?: string;
};

export type CheckRecord = {
  at: number; // ms epoch — when this checkbox was saved
  points?: number; // points awarded for this check
};

export type DayDoc = {
  date: string; // YYYY-MM-DD (local time)
  checks: Record<string, CheckRecord>;
  mood?: 1 | 2 | 3 | 4 | 5;
  note?: string;
  updatedAt?: number;
  /** Sum of points across this day's checks (denormalized for fast leaderboard / history) */
  dayPoints?: number;
};

export type UserProfile = {
  uid: string;
  regNumber: string | null;
  name: string;
  email: string;
  role: Role;
  classId?: string | null;
  /** Rolling sum of points over the last 30 days, updated on every save */
  points?: number;
  /** Last time points were rolled up. Used to know when to recompute. */
  pointsUpdatedAt?: number;
  /** Legacy boolean from earlier schema — preserved for back-compat. */
  isAdmin?: boolean;
  createdAt?: number;
};

export type ClassDoc = {
  id: string;
  name: string;
  teacherUid?: string | null;
  tasks: Task[];
  createdAt?: number;
};

export const CATEGORY_META: Record<
  Category,
  { label: string; color: string; bg: string; ring: string; dot: string }
> = {
  study: {
    label: "Study",
    color: "text-blue-700",
    bg: "bg-blue-50",
    ring: "ring-blue-200",
    dot: "bg-blue-400",
  },
  health: {
    label: "Health",
    color: "text-emerald-700",
    bg: "bg-emerald-50",
    ring: "ring-emerald-200",
    dot: "bg-emerald-400",
  },
  spiritual: {
    label: "Spiritual",
    color: "text-violet-700",
    bg: "bg-violet-50",
    ring: "ring-violet-200",
    dot: "bg-violet-400",
  },
  personal: {
    label: "Personal",
    color: "text-amber-700",
    bg: "bg-amber-50",
    ring: "ring-amber-200",
    dot: "bg-amber-400",
  },
  fun: {
    label: "Fun",
    color: "text-pink-700",
    bg: "bg-pink-50",
    ring: "ring-pink-200",
    dot: "bg-pink-400",
  },
};

export const ADMIN_EMAIL = "mbilalsafdar77@gmail.com";
export const ADMIN_PASSWORD = "Bilal@2135";

/* ---------- Role helpers ---------- */

export const roleOf = (
  user: { role?: Role; isAdmin?: boolean; email?: string } | null | undefined
): Role => {
  if (!user) return "student";
  if (user.role) return user.role;
  if (user.email === ADMIN_EMAIL) return "superadmin";
  if (user.isAdmin) return "superadmin";
  return "student";
};

export const isStaff = (role: Role) =>
  role === "superadmin" || role === "teacher";
