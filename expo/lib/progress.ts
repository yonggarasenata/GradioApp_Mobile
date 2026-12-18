// Pure learning rules shared by every screen. No react-native imports, so `bun test` can run them.

export const LEVEL_NAMES = ["Grade 10", "Grade 11", "Grade 12", "Introduction to University"] as const;
export const LEVEL_MARKS = ["10", "11", "12", "U"] as const;

export type LevelProgress = {
  subject_id: string;
  level_id: string;
  level_no: number;
  lessons_total: number;
  lessons_done: number;
  quizzes_total: number;
  quizzes_passed: number;
  exam_id: string | null;
  exam_passed: boolean;
  exam_eligible: boolean;
  exam_best: number | null;
};

export type StudyDay = { day: string; seconds: number };

export function levelName(levelNo: number): string {
  return LEVEL_NAMES[levelNo - 1] ?? `Level ${levelNo}`;
}

/** Share of one level that is done: lessons, quizzes and the final examination each count once. */
export function levelFraction(p: LevelProgress): number {
  const total = p.lessons_total + p.quizzes_total + (p.exam_id ? 1 : 0);
  if (total === 0) return p.exam_passed ? 1 : 0;
  const done = p.lessons_done + p.quizzes_passed + (p.exam_passed ? 1 : 0);
  return Math.min(1, done / total);
}

/** Whole-subject completion, 0–100: levels below the current one count as done, levels above as not started. */
export function subjectPercent(levels: LevelProgress[], currentLevelNo: number): number {
  if (levels.length === 0) return 0;
  let sum = 0;
  for (const level of levels) {
    if (level.level_no < currentLevelNo) sum += 1;
    else if (level.level_no === currentLevelNo) sum += levelFraction(level);
  }
  return Math.round((sum / levels.length) * 100);
}

export function overallPercent(percents: number[]): number {
  if (percents.length === 0) return 0;
  return Math.round(percents.reduce((a, b) => a + b, 0) / percents.length);
}

export function isBonusUnlocked(points: number, requiredPoints: number): boolean {
  return points >= requiredPoints;
}

/** What still stands between the student and the final examination of a level. */
export function examBlockers(p: LevelProgress): { lessonsLeft: number; quizzesLeft: number } {
  return {
    lessonsLeft: Math.max(0, p.lessons_total - p.lessons_done),
    quizzesLeft: Math.max(0, p.quizzes_total - p.quizzes_passed),
  };
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export type ChartRange = "7" | "30" | "all";

/** One point per day, oldest first, in minutes; days without study are 0. "all" starts at the first study day. */
export function studySeries(study: StudyDay[], range: ChartRange, today: Date): { date: Date; minutes: number }[] {
  const byDay = new Map(study.map((s) => [s.day, s.seconds]));
  let days = range === "7" ? 7 : 30;
  if (range === "all") {
    const first = study.map((s) => s.day).sort()[0];
    if (first) {
      const start = new Date(`${first}T00:00:00`);
      const span = Math.round((new Date(dayKey(today) + "T00:00:00").getTime() - start.getTime()) / 86400000) + 1;
      days = Math.min(365, Math.max(7, span));
    } else {
      days = 7;
    }
  }
  const out: { date: Date; minutes: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    out.push({ date, minutes: Math.round((byDay.get(dayKey(date)) ?? 0) / 60) });
  }
  return out;
}
