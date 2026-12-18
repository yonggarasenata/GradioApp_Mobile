import { supabase } from "@/integrations/supabase/client";
import type { Enums, Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";

export type Status = Enums<"content_status">;
export type Subject = Tables<"subjects">;
export type Level = Tables<"levels">;
export type Module = Tables<"modules">;
export type Quiz = Tables<"quizzes">;
export type Exam = Tables<"exams"> & { questionCount: number };
export type Lesson = Tables<"lessons"> & { quiz: (Quiz & { questionCount: number }) | null };
export type Material = { title: string; url: string };
export type Option = { id: string; text: string };
export type Question = Omit<Tables<"questions">, "options"> & { options: Option[]; correctOptionId: string; explanation: string };

export const STATUSES: { value: Status; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
];

export const LEVEL_TABS = ["Grade 10", "Grade 11", "Grade 12", "Introduction to University"] as const;

async function run<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

/** Like run, for queries that must return rows: a missing result is an error, not null. */
async function need<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
  const data = await run(query);
  if (data === null || data === undefined) throw new Error("Nothing was returned. Please try again.");
  return data;
}

/** Saves the order of a list of modules or lessons as shown on screen. */
export async function reorder(table: "modules" | "lessons", ids: string[]): Promise<void> {
  await Promise.all(ids.map((id, index) => run(supabase.from(table).update({ sort_order: index }).eq("id", id))));
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function asMaterials(value: unknown): Material[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const record = item as Record<string, unknown>;
    const title = record["title"];
    const url = record["url"];
    return typeof title === "string" && typeof url === "string" ? [{ title, url }] : [];
  });
}

export function asOptions(value: unknown): Option[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const record = item as Record<string, unknown>;
    const id = record["id"];
    const text = record["text"];
    return typeof id === "string" && typeof text === "string" ? [{ id, text }] : [];
  });
}

/** Why a question cannot be saved yet, or null when it is complete. */
export function questionProblem(q: { prompt: string; options: Option[]; correctOptionId: string }): string | null {
  if (!q.prompt.trim()) return "Write the question text.";
  if (q.options.length < 2) return "Add at least two answer options.";
  if (q.options.some((o) => !o.text.trim())) return "Fill in every answer option.";
  if (!q.options.some((o) => o.id === q.correctOptionId)) return "Mark the correct answer.";
  return null;
}

export async function getOverview() {
  const count = async (table: "subjects" | "lessons" | "profiles" | "enrollments" | "quiz_attempts") => {
    const { count: total, error } = await supabase.from(table).select("*", { count: "exact", head: true });
    if (error) throw new Error(error.message);
    return total ?? 0;
  };
  const [subjects, lessons, students, enrollments, attempts] = await Promise.all([
    count("subjects"),
    count("lessons"),
    count("profiles"),
    count("enrollments"),
    count("quiz_attempts"),
  ]);
  return { subjects, lessons, students, enrollments, attempts };
}

export function listSubjects(): Promise<Subject[]> {
  return need(supabase.from("subjects").select("*").order("sort_order").order("name"));
}

export function saveSubject(id: string | null, values: TablesInsert<"subjects">): Promise<Subject> {
  return id
    ? need(supabase.from("subjects").update(values).eq("id", id).select().single())
    : need(supabase.from("subjects").insert(values).select().single());
}

export async function deleteRow(table: "subjects" | "modules" | "lessons" | "quizzes" | "questions", id: string): Promise<void> {
  await run(supabase.from(table).delete().eq("id", id));
}

export async function getSubjectTree(subjectId: string) {
  const [subject, levels, modules, lessons, exams] = await Promise.all([
    run(supabase.from("subjects").select("*").eq("id", subjectId).maybeSingle()),
    need(supabase.from("levels").select("*").eq("subject_id", subjectId).order("level_no")),
    need(supabase.from("modules").select("*").eq("subject_id", subjectId).order("sort_order").order("created_at")),
    need(
      supabase
        .from("lessons")
        .select("*, quizzes(*, questions(count)), modules!inner(subject_id)")
        .eq("modules.subject_id", subjectId)
        .order("sort_order")
        .order("created_at"),
    ),
    need(supabase.from("exams").select("*, questions(count), levels!inner(subject_id)").eq("levels.subject_id", subjectId)),
  ]);
  type CountRows = { count: number }[] | null;
  const total = (rows: CountRows) => rows?.[0]?.count ?? 0;
  type RawLesson = Tables<"lessons"> & { quizzes: (Quiz & { questions: CountRows }) | (Quiz & { questions: CountRows })[] | null };
  type RawExam = Tables<"exams"> & { questions: CountRows };
  return {
    subject,
    levels,
    modules,
    lessons: (lessons as unknown as RawLesson[]).map(({ quizzes, ...lesson }): Lesson => {
      const quiz = Array.isArray(quizzes) ? (quizzes[0] ?? null) : quizzes;
      if (!quiz) return { ...lesson, quiz: null };
      const { questions, ...rest } = quiz;
      return { ...lesson, quiz: { ...rest, questionCount: total(questions) } };
    }),
    exams: (exams as unknown as RawExam[]).map(({ questions, ...exam }): Exam => ({ ...exam, questionCount: total(questions) })),
  };
}
export type SubjectTree = Awaited<ReturnType<typeof getSubjectTree>>;

export async function updateLevel(id: string, values: TablesUpdate<"levels">): Promise<void> {
  await run(supabase.from("levels").update(values).eq("id", id));
}

export async function updateExam(id: string, values: TablesUpdate<"exams">): Promise<void> {
  await run(supabase.from("exams").update(values).eq("id", id));
}

export function saveModule(id: string | null, values: TablesInsert<"modules">): Promise<Module> {
  return id
    ? need(supabase.from("modules").update(values).eq("id", id).select().single())
    : need(supabase.from("modules").insert(values).select().single());
}

export function saveLesson(id: string | null, values: TablesInsert<"lessons">): Promise<Tables<"lessons">> {
  return id
    ? need(supabase.from("lessons").update(values).eq("id", id).select().single())
    : need(supabase.from("lessons").insert(values).select().single());
}

export function getQuiz(lessonId: string): Promise<Quiz | null> {
  return run(supabase.from("quizzes").select("*").eq("lesson_id", lessonId).maybeSingle());
}

export function createQuiz(lessonId: string, title: string, status: Status): Promise<Quiz> {
  return need(supabase.from("quizzes").insert({ lesson_id: lessonId, title, status }).select().single());
}

export async function updateQuiz(id: string, values: TablesUpdate<"quizzes">): Promise<void> {
  await run(supabase.from("quizzes").update(values).eq("id", id));
}

export type QuestionParent = { quizId: string } | { examId: string };

export async function listQuestions(parent: QuestionParent): Promise<Question[]> {
  const base = supabase.from("questions").select("*, question_keys(correct_option_id, explanation)");
  const rows = await need(("quizId" in parent ? base.eq("quiz_id", parent.quizId) : base.eq("exam_id", parent.examId)).order("sort_order").order("created_at"));
  type Key = { correct_option_id: string; explanation: string };
  type Raw = Tables<"questions"> & { question_keys: Key | Key[] | null };
  return (rows as unknown as Raw[]).map(({ question_keys, options, ...q }) => {
    const key = Array.isArray(question_keys) ? question_keys[0] : question_keys;
    return { ...q, options: asOptions(options), correctOptionId: key?.correct_option_id ?? "", explanation: key?.explanation ?? "" };
  });
}

const TRUE_FALSE: Option[] = [
  { id: "true", text: "True" },
  { id: "false", text: "False" },
];

export async function addQuestion(parent: QuestionParent, kind: Enums<"question_kind">, sortOrder: number): Promise<void> {
  const options: Option[] =
    kind === "true_false"
      ? TRUE_FALSE
      : [
          { id: "a", text: "First answer" },
          { id: "b", text: "Second answer" },
        ];
  const row = await need(
    supabase
      .from("questions")
      .insert({
        ...("quizId" in parent ? { quiz_id: parent.quizId } : { exam_id: parent.examId }),
        kind,
        prompt: kind === "true_false" ? "Write a statement that is true or false" : "Write your question",
        options,
        sort_order: sortOrder,
      })
      .select("id")
      .single(),
  );
  await run(supabase.from("question_keys").insert({ question_id: row.id, correct_option_id: options[0]?.id ?? "a", explanation: "" }));
}

export async function saveQuestion(q: Pick<Question, "id" | "kind" | "prompt" | "options" | "correctOptionId" | "explanation">): Promise<void> {
  await run(supabase.from("questions").update({ kind: q.kind, prompt: q.prompt.trim(), options: q.options }).eq("id", q.id));
  await run(
    supabase
      .from("question_keys")
      .upsert({ question_id: q.id, correct_option_id: q.correctOptionId, explanation: q.explanation.trim() }, { onConflict: "question_id" }),
  );
}

export async function swapQuestions(a: Question, b: Question, indexA: number, indexB: number): Promise<void> {
  await Promise.all([
    run(supabase.from("questions").update({ sort_order: indexB }).eq("id", a.id)),
    run(supabase.from("questions").update({ sort_order: indexA }).eq("id", b.id)),
  ]);
}
