"use client";

import { useEffect, useMemo, useState } from "react";
import { AuthGuard } from "@/components/AuthGuard";
import { useAuth } from "@/lib/auth";
import {
  subscribeClass,
  subscribeDay,
  saveChecks,
  saveMood,
  getDaysInRange,
  computeStreakFromDays,
  completionPctOf,
} from "@/lib/firestore";
import type { Task, DayDoc } from "@/lib/types";
import {
  todayISO,
  msUntilLocalMidnight,
  lastNDates,
} from "@/lib/dateUtils";
import { DateHeader } from "@/components/student/DateHeader";
import { StatsCards } from "@/components/student/StatsCards";
import { TodayChecklist } from "@/components/student/TodayChecklist";
import { WeekStrip } from "@/components/student/WeekStrip";
import { MoodTracker } from "@/components/student/MoodTracker";
import { AchievementsRow } from "@/components/student/AchievementsRow";
import { Leaderboard } from "@/components/student/Leaderboard";
import { evaluateAchievements, type AchievementProgress } from "@/lib/achievements";

function StudentHome() {
  const { profile } = useAuth();
  const [today, setToday] = useState<string>(todayISO());
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [day, setDay] = useState<DayDoc | null>(null);
  const [streak, setStreak] = useState(0);
  const [saving, setSaving] = useState(false);
  const [refreshWeek, setRefreshWeek] = useState(0);
  const [achievements, setAchievements] = useState<AchievementProgress[]>([]);

  useEffect(() => {
    const t = setTimeout(() => {
      setToday(todayISO());
      setRefreshWeek((k) => k + 1);
    }, msUntilLocalMidnight() + 1000);
    return () => clearTimeout(t);
  }, [today]);

  // Tasks come from the student's class
  useEffect(() => {
    if (!profile?.classId) {
      setTasks([]);
      return;
    }
    const unsub = subscribeClass(profile.classId, (c) => {
      setTasks(c?.tasks ?? []);
    });
    return () => unsub();
  }, [profile?.classId]);

  // Today's day doc
  useEffect(() => {
    if (!profile) return;
    const unsub = subscribeDay(profile.uid, today, setDay);
    return () => unsub();
  }, [profile, today]);

  useEffect(() => {
    if (!profile || !tasks) return;
    const dates = lastNDates(90);
    const ordered = [...dates].reverse();
    (async () => {
      const map = await getDaysInRange(profile.uid, dates);
      setStreak(computeStreakFromDays(map, ordered));
      setAchievements(evaluateAchievements(map, tasks));
    })();
  }, [profile, tasks, day?.checks, refreshWeek]);

  const pct = useMemo(
    () => (tasks && day ? completionPctOf(day, tasks.length) : 0),
    [tasks, day]
  );

  if (!profile) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-2xl p-6">
          <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      </main>
    );
  }

  const handleSave = async (newlyChecked: string[]) => {
    if (!tasks || !day) return;
    setSaving(true);
    try {
      await saveChecks(profile.uid, today, day, tasks, newlyChecked);
      setRefreshWeek((k) => k + 1);
    } finally {
      setSaving(false);
    }
  };

  const handleMood = async (
    mood: 1 | 2 | 3 | 4 | 5 | undefined,
    note: string
  ) => {
    await saveMood(profile.uid, today, mood, note);
  };

  const doneToday = day ? Object.keys(day.checks).length : 0;

  return (
    <main className="min-h-screen bg-gradient-to-b from-sky-50 via-slate-50 to-slate-50 pb-12">
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <div className="mb-6">
          <DateHeader name={profile.name} date={today} />
        </div>

        {!profile.classId && (
          <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>You haven&apos;t been assigned to a class yet.</strong> Your
            admin needs to assign you so you can see today&apos;s tasks.
          </div>
        )}

        <div className="space-y-4">
          <StatsCards
            streak={streak}
            completionPct={pct}
            doneToday={doneToday}
            totalToday={tasks?.length ?? 0}
          />

          <Leaderboard currentUid={profile.uid} topN={5} />

          {profile.classId && (
            <WeekStrip
              uid={profile.uid}
              totalTasks={tasks?.length ?? 0}
              refreshKey={refreshWeek}
            />
          )}

          {achievements.length > 0 && (
            <AchievementsRow progress={achievements} />
          )}

          {profile.classId && (
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Today&apos;s tasks
                </h2>
                <span className="text-xs text-slate-400">
                  {doneToday} of {tasks?.length ?? 0} done
                </span>
              </div>
              {!tasks || tasks.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-400">
                  Your teacher hasn&apos;t set any tasks yet.
                </p>
              ) : day ? (
                <TodayChecklist
                  tasks={tasks}
                  day={day}
                  onSave={handleSave}
                  saving={saving}
                />
              ) : (
                <div className="h-24 animate-pulse rounded-xl bg-slate-50" />
              )}
            </div>
          )}

          {profile.classId && (
            <MoodTracker
              mood={day?.mood}
              note={day?.note}
              onChange={handleMood}
            />
          )}
        </div>
      </div>
    </main>
  );
}

export default function HomePage() {
  return (
    <AuthGuard mode="student">
      <StudentHome />
    </AuthGuard>
  );
}
