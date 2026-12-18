import { describe, expect, test } from "bun:test";

import { examBlockers, formatDuration, isBonusUnlocked, levelFraction, studySeries, subjectPercent, type LevelProgress } from "./progress";

const level = (over: Partial<LevelProgress>): LevelProgress => ({
  subject_id: "s", level_id: "l", level_no: 1, lessons_total: 4, lessons_done: 0, quizzes_total: 4, quizzes_passed: 0,
  exam_id: "x", exam_passed: false, exam_eligible: false, exam_best: null, ...over,
});

describe("level completion", () => {
  test("lessons, quizzes and the examination each count once", () => {
    expect(levelFraction(level({ lessons_done: 4, quizzes_passed: 4 }))).toBeCloseTo(8 / 9);
    expect(levelFraction(level({ lessons_done: 4, quizzes_passed: 4, exam_passed: true }))).toBe(1);
    expect(levelFraction(level({}))).toBe(0);
  });

  test("a subject counts earlier levels as done and later levels as not started", () => {
    const levels = [1, 2, 3, 4].map((n) => level({ level_no: n }));
    expect(subjectPercent(levels, 1)).toBe(0);
    expect(subjectPercent(levels, 2)).toBe(25);
    expect(subjectPercent(levels, 3)).toBe(50);
    const done = levels.map((l) => (l.level_no === 4 ? { ...l, lessons_done: 4, quizzes_passed: 4, exam_passed: true } : l));
    expect(subjectPercent(done, 4)).toBe(100);
  });
});

describe("examination and bonus rules", () => {
  test("the examination stays blocked until every required lesson and quiz is done", () => {
    expect(examBlockers(level({ lessons_done: 3, quizzes_passed: 2 }))).toEqual({ lessonsLeft: 1, quizzesLeft: 2 });
    expect(examBlockers(level({ lessons_done: 4, quizzes_passed: 4 }))).toEqual({ lessonsLeft: 0, quizzesLeft: 0 });
  });

  test("a bonus module unlocks exactly at its required points", () => {
    expect(isBonusUnlocked(99, 100)).toBe(false);
    expect(isBonusUnlocked(100, 100)).toBe(true);
  });
});

describe("learning time", () => {
  test("formats seconds as hours and minutes", () => {
    expect(formatDuration(0)).toBe("0m");
    expect(formatDuration(45 * 60)).toBe("45m");
    expect(formatDuration(2 * 3600 + 5 * 60)).toBe("2h 5m");
  });

  test("the 7-day series has one point per day and fills missing days with 0", () => {
    const today = new Date(2026, 11, 18);
    const series = studySeries([{ day: "2026-12-18", seconds: 1200 }, { day: "2026-12-16", seconds: 600 }], "7", today);
    expect(series.map((p) => p.minutes)).toEqual([0, 0, 0, 0, 10, 0, 20]);
  });
});
