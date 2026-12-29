import { useEffect, useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";

import type { Certificate } from "./certificate";

import { subjectPercent, type LevelProgress, type StudyDay } from "./progress";

export type Subject = {
  id: string; name: string; slug: string; description: string; category: string; thumbnail_url: string | null; sort_order: number;
};
export type Enrollment = { subject_id: string; current_level_no: number; points: number; enrolled_at: string };
export type Rank = { subject_id: string; rank: number; total: number };
export type LessonLite = {
  id: string; title: string; duration_minutes: number; sort_order: number; module_id: string; thumbnail_url: string | null;
  modules: { subject_id: string; level_id: string | null; sort_order: number; is_bonus: boolean };
};
export type Overview = {
  certificates: Certificate[];
  subjects: Subject[];
  enrollments: Enrollment[];
  progress: LevelProgress[];
  ranks: Rank[];
  study: StudyDay[];
  doneLessonIds: string[];
  lessons: LessonLite[];
  activity: { id: string; subject_id: string; source: string; points: number; created_at: string }[];
};

/** Unwraps a Supabase result; a failed request throws so the screen can show its retry state. */
function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export async function fetchSubjects(): Promise<Subject[]> {
  return must(
    await supabase.from("subjects").select("id, name, slug, description, category, thumbnail_url, sort_order").order("sort_order"),
  ) as Subject[];
}

async function fetchOverview(): Promise<Overview> {
  const [subjects, enrollments, progress, ranks, study, done, lessons, activity, certificates] = await Promise.all([
    fetchSubjects(),
    supabase.from("enrollments").select("subject_id, current_level_no, points, enrolled_at").order("enrolled_at"),
    supabase.rpc("my_progress"),
    supabase.rpc("my_ranks"),
    supabase.from("study_sessions").select("day, seconds").order("day"),
    supabase.from("lesson_progress").select("lesson_id"),
    supabase
      .from("lessons")
      .select("id, title, duration_minutes, sort_order, module_id, thumbnail_url, modules!inner(subject_id, level_id, sort_order, is_bonus)")
      .order("sort_order"),
    supabase.from("point_events").select("id, subject_id, source, points, created_at").order("created_at", { ascending: false }).limit(8),
    supabase.rpc("my_certificates"),
  ]);
  return {
    certificates: must(certificates) as Certificate[],
    subjects,
    enrollments: must(enrollments) as Enrollment[],
    progress: must(progress) as LevelProgress[],
    ranks: (must(ranks) as Rank[]).map((r) => ({ ...r, rank: Number(r.rank), total: Number(r.total) })),
    study: must(study) as StudyDay[],
    doneLessonIds: (must(done) as { lesson_id: string }[]).map((d) => d.lesson_id),
    lessons: must(lessons) as unknown as LessonLite[],
    activity: must(activity) as Overview["activity"],
  };
}

// One shared copy of the student's overview, so the four tabs agree and switch without a reload.
type Store = { data: Overview | null; error: string | null; loading: boolean };
let store: Store = { data: null, error: null, loading: false };
const listeners = new Set<() => void>();
const emit = (next: Store) => {
  store = next;
  listeners.forEach((l) => l());
};
let inflight: Promise<void> | null = null;

export function refreshOverview(): Promise<void> {
  if (inflight) return inflight;
  emit({ ...store, loading: true });
  inflight = fetchOverview()
    .then((data) => emit({ data, error: null, loading: false }))
    .catch(() => emit({ data: store.data, error: "We could not load your learning data.", loading: false }))
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function clearOverview() {
  emit({ data: null, error: null, loading: false });
}

export function useOverview(): Store {
  const snapshot = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
    () => store,
  );
  useEffect(() => {
    if (!store.data && !store.loading) void refreshOverview();
  }, []);
  return snapshot;
}

/** The first lesson of the student's current level that is not done yet, in module and lesson order. */
export function nextLessonFor(o: Overview, subjectId: string): LessonLite | null {
  const enrollment = o.enrollments.find((e) => e.subject_id === subjectId);
  if (!enrollment) return null;
  const level = o.progress.find((p) => p.subject_id === subjectId && p.level_no === enrollment.current_level_no);
  if (!level) return null;
  const done = new Set(o.doneLessonIds);
  const inLevel = o.lessons
    .filter((l) => l.modules.level_id === level.level_id && !l.modules.is_bonus)
    .sort((a, b) => a.modules.sort_order - b.modules.sort_order || a.sort_order - b.sort_order);
  return inLevel.find((l) => !done.has(l.id)) ?? null;
}

export type Option = { id: string; text: string };
export type Question = { id: string; kind: "multiple_choice" | "true_false"; prompt: string; options: Option[]; sort_order: number };
export type GradeResult = {
  score: number; passed: boolean; pass_score: number; correct_count: number; total_count: number; points_awarded: number;
  results: { question_id: string; selected: string | null; correct_option_id: string; is_correct: boolean; explanation: string }[];
};

export type SubjectDetail = {
  levels: { id: string; level_no: number; title: string; description: string }[];
  modules: { id: string; level_id: string | null; title: string; description: string; is_bonus: boolean; required_points: number; sort_order: number }[];
  lessons: { id: string; module_id: string; title: string; duration_minutes: number; sort_order: number; quizzes: { id: string }[] | { id: string } | null }[];
  exams: { id: string; level_id: string; title: string; description: string; pass_score: number; points_reward: number }[];
  passedQuizIds: string[];
  leaderboard: { rank: number; full_name: string; points: number; is_me: boolean }[];
};

export async function fetchSubjectDetail(subjectId: string): Promise<SubjectDetail> {
  const [levels, modules, lessons, exams, passed, board] = await Promise.all([
    supabase.from("levels").select("id, level_no, title, description").eq("subject_id", subjectId).order("level_no"),
    supabase.from("modules").select("id, level_id, title, description, is_bonus, required_points, sort_order").eq("subject_id", subjectId).order("sort_order"),
    supabase.from("lessons").select("id, module_id, title, duration_minutes, sort_order, quizzes(id), modules!inner(subject_id)").eq("modules.subject_id", subjectId).order("sort_order"),
    supabase.from("exams").select("id, level_id, title, description, pass_score, points_reward, levels!inner(subject_id)").eq("levels.subject_id", subjectId),
    supabase.from("quiz_attempts").select("quiz_id").eq("passed", true),
    supabase.rpc("subject_leaderboard", { _subject_id: subjectId, _limit: 10 }),
  ]);
  return {
    levels: must(levels) as SubjectDetail["levels"],
    modules: must(modules) as SubjectDetail["modules"],
    lessons: must(lessons) as unknown as SubjectDetail["lessons"],
    exams: must(exams) as unknown as SubjectDetail["exams"],
    passedQuizIds: (must(passed) as { quiz_id: string }[]).map((p) => p.quiz_id),
    leaderboard: (must(board) as SubjectDetail["leaderboard"]).map((r) => ({ ...r, rank: Number(r.rank) })),
  };
}

export type LessonDetail = {
  lesson: {
    id: string; module_id: string; title: string; description: string; video_url: string; thumbnail_url: string | null;
    duration_minutes: number; objectives: string[]; materials: { title: string; url: string }[]; points_reward: number;
    modules: { subject_id: string; title: string; level_id: string | null; is_bonus: boolean };
  };
  quiz: { id: string; title: string; pass_score: number; points_reward: number } | null;
  questions: Question[];
  done: boolean;
  bestScore: number | null;
  quizPassed: boolean;
};

export async function fetchLesson(lessonId: string): Promise<LessonDetail | null> {
  const lessonRes = await supabase
    .from("lessons")
    .select("id, module_id, title, description, video_url, thumbnail_url, duration_minutes, objectives, materials, points_reward, modules!inner(subject_id, title, level_id, is_bonus)")
    .eq("id", lessonId)
    .maybeSingle();
  const lesson = must(lessonRes) as unknown as LessonDetail["lesson"] | null;
  if (!lesson) return null;
  const [quizRes, doneRes] = await Promise.all([
    supabase.from("quizzes").select("id, title, pass_score, points_reward").eq("lesson_id", lessonId).maybeSingle(),
    supabase.from("lesson_progress").select("lesson_id").eq("lesson_id", lessonId).maybeSingle(),
  ]);
  const quiz = must(quizRes) as LessonDetail["quiz"];
  let questions: Question[] = [];
  let bestScore: number | null = null;
  let quizPassed = false;
  if (quiz) {
    const [q, attempts] = await Promise.all([
      supabase.from("questions").select("id, kind, prompt, options, sort_order").eq("quiz_id", quiz.id).order("sort_order"),
      supabase.from("quiz_attempts").select("score, passed").eq("quiz_id", quiz.id),
    ]);
    questions = must(q) as Question[];
    const list = must(attempts) as { score: number; passed: boolean }[];
    bestScore = list.length ? Math.max(...list.map((a) => a.score)) : null;
    quizPassed = list.some((a) => a.passed);
  }
  return { lesson, quiz, questions, done: Boolean(must(doneRes)), bestScore, quizPassed };
}

export type ExamDetail = {
  exam: {
    id: string; title: string; description: string; pass_score: number; points_reward: number;
    levels: { id: string; level_no: number; title: string; subject_id: string };
  };
  questions: Question[];
  attempts: { id: string; score: number; passed: boolean; created_at: string }[];
};

export async function fetchExam(examId: string): Promise<ExamDetail | null> {
  const examRes = await supabase
    .from("exams")
    .select("id, title, description, pass_score, points_reward, levels!inner(id, level_no, title, subject_id)")
    .eq("id", examId)
    .maybeSingle();
  const exam = must(examRes) as unknown as ExamDetail["exam"] | null;
  if (!exam) return null;
  const [q, attempts] = await Promise.all([
    supabase.from("questions").select("id, kind, prompt, options, sort_order").eq("exam_id", examId).order("sort_order"),
    supabase.from("exam_attempts").select("id, score, passed, created_at").eq("exam_id", examId).order("created_at", { ascending: false }),
  ]);
  return { exam, questions: must(q) as Question[], attempts: must(attempts) as ExamDetail["attempts"] };
}

export async function enroll(subjectId: string): Promise<void> {
  must(await supabase.rpc("enroll_subject", { _subject_id: subjectId }));
  await refreshOverview();
}

export async function completeLesson(lessonId: string): Promise<number> {
  const data = must(await supabase.rpc("complete_lesson", { _lesson_id: lessonId })) as { points_awarded: number };
  return data.points_awarded ?? 0;
}

export async function submitQuiz(quizId: string, answers: Record<string, string>): Promise<GradeResult> {
  return must(await supabase.rpc("submit_quiz", { _quiz_id: quizId, _answers: answers })) as GradeResult;
}

export async function submitExam(examId: string, answers: Record<string, string>): Promise<GradeResult> {
  return must(await supabase.rpc("submit_exam", { _exam_id: examId, _answers: answers })) as GradeResult;
}

export async function logStudyTime(seconds: number, day: string): Promise<void> {
  if (seconds < 5) return;
  await supabase.rpc("log_study_time", { _seconds: Math.round(seconds), _day: day });
}

export type SubjectState = {
  subject: Subject;
  enrollment: Enrollment;
  levels: LevelProgress[];
  current: LevelProgress | undefined;
  percent: number;
  rank: Rank | undefined;
  next: LessonLite | null;
};

/** Everything a card needs about each subject the student is enrolled in, in enrollment order. */
export function enrolledSubjects(o: Overview): SubjectState[] {
  const out: SubjectState[] = [];
  for (const enrollment of o.enrollments) {
    const subject = o.subjects.find((s) => s.id === enrollment.subject_id);
    if (!subject) continue;
    const levels = o.progress.filter((p) => p.subject_id === subject.id).sort((a, b) => a.level_no - b.level_no);
    out.push({
      subject,
      enrollment,
      levels,
      current: levels.find((l) => l.level_no === enrollment.current_level_no),
      percent: subjectPercent(levels, enrollment.current_level_no),
      rank: o.ranks.find((r) => r.subject_id === subject.id),
      next: nextLessonFor(o, subject.id),
    });
  }
  return out;
}
