import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDelete, type DeleteTarget } from "@/components/admin/confirm-delete";
import { ExamPanel } from "@/components/admin/exam-panel";
import { LessonDialog, type LessonTarget } from "@/components/admin/lesson-dialog";
import { ModuleDialog, type ModuleTarget } from "@/components/admin/module-dialog";
import { errorText, MoveButtons, StatusBadge, StatusSelect } from "@/components/admin/shared";
import { SubjectDialog } from "@/components/admin/subject-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { deleteRow, getSubjectTree, reorder, updateLevel, type Lesson, type Module, type Status, type SubjectTree } from "@/lib/admin-data";

export const Route = createFileRoute("/admin/subjects/$subjectId")({
  head: () => ({ meta: [{ title: "Subject content — Gradio Admin" }, { name: "robots", content: "noindex" }] }),
  component: SubjectEditor,
});

function swapped<T>(items: T[], index: number, offset: number): T[] {
  const next = [...items];
  const a = next[index];
  const b = next[index + offset];
  if (a === undefined || b === undefined) return items;
  next[index] = b;
  next[index + offset] = a;
  return next;
}

function SubjectEditor() {
  const { subjectId } = Route.useParams();
  const queryClient = useQueryClient();
  const tree = useQuery({ queryKey: ["admin", "tree", subjectId], queryFn: () => getSubjectTree(subjectId) });
  const [editingSubject, setEditingSubject] = useState(false);
  const [moduleTarget, setModuleTarget] = useState<ModuleTarget | null>(null);
  const [lessonTarget, setLessonTarget] = useState<LessonTarget | null>(null);
  const [removing, setRemoving] = useState<DeleteTarget | null>(null);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["admin"] });

  const remove = useMutation({
    mutationFn: (target: DeleteTarget) => deleteRow(target.table, target.id),
    onSuccess: () => {
      toast.success("Deleted");
      setRemoving(null);
      refresh();
    },
    onError: (e) => toast.error(errorText(e, "It could not be deleted.")),
  });
  const move = useMutation({
    mutationFn: (input: { table: "modules" | "lessons"; ids: string[] }) => reorder(input.table, input.ids),
    onSuccess: refresh,
    onError: (e) => toast.error(errorText(e, "The order could not be saved.")),
  });
  const levelStatus = useMutation({
    mutationFn: (input: { id: string; status: Status }) => updateLevel(input.id, { status: input.status }),
    onSuccess: () => {
      toast.success("Level saved");
      refresh();
    },
    onError: (e) => toast.error(errorText(e, "The level could not be saved.")),
  });

  if (tree.isPending) {
    return (
      <div className="grid gap-4" aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }
  if (tree.isError) {
    return (
      <div className="grid justify-items-start gap-3 rounded-xl border bg-card p-6 shadow-card">
        <p className="text-sm">This subject could not be loaded.</p>
        <Button variant="outline" onClick={() => void tree.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  const { subject, levels, modules, lessons, exams } = tree.data;
  if (!subject) {
    return (
      <div className="grid justify-items-start gap-3 rounded-xl border bg-card p-6 shadow-card">
        <p className="text-sm">This subject no longer exists.</p>
        <Button asChild variant="outline">
          <Link to="/admin">Back to subjects</Link>
        </Button>
      </div>
    );
  }

  const bonusModules = modules.filter((m) => m.level_id === null);
  const firstTab = levels[0]?.id ?? "bonus";

  const moduleList = (list: Module[], levelId: string | null) => (
    <ModuleList
      modules={list}
      lessons={lessons}
      busy={move.isPending}
      empty={levelId === null ? "No bonus modules yet." : "No modules in this level yet."}
      onEdit={(module) => setModuleTarget({ subjectId, levelId, nextOrder: list.length, module })}
      onDelete={(module) => setRemoving({ table: "modules", id: module.id, label: module.title, note: "Its lessons and quizzes are deleted too." })}
      onMove={(index, offset) => move.mutate({ table: "modules", ids: swapped(list, index, offset).map((m) => m.id) })}
      onAddLesson={(module, count) => setLessonTarget({ moduleId: module.id, nextOrder: count, lesson: null })}
      onEditLesson={(lesson) => setLessonTarget({ moduleId: lesson.module_id, nextOrder: 0, lesson })}
      onDeleteLesson={(lesson) => setRemoving({ table: "lessons", id: lesson.id, label: lesson.title, note: "Its quiz and questions are deleted too." })}
      onMoveLesson={(list2, index, offset) => move.mutate({ table: "lessons", ids: swapped(list2, index, offset).map((l) => l.id) })}
    />
  );

  return (
    <div className="grid gap-6">
      <Link to="/admin" className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All subjects
      </Link>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{subject.name}</h1>
            <StatusBadge status={subject.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{subject.description || "No description yet."}</p>
        </div>
        <Button variant="outline" className="shrink-0" onClick={() => setEditingSubject(true)}>
          <Pencil className="size-4" aria-hidden="true" />
          Edit subject
        </Button>
      </div>

      <Tabs defaultValue={firstTab} className="gap-5">
        <div className="overflow-x-auto">
          <TabsList>
            {levels.map((level) => (
              <TabsTrigger key={level.id} value={level.id}>
                {level.title}
              </TabsTrigger>
            ))}
            <TabsTrigger value="bonus">Bonus modules</TabsTrigger>
          </TabsList>
        </div>

        {levels.map((level) => {
          const list = modules.filter((m) => m.level_id === level.id);
          const exam = exams.find((e) => e.level_id === level.id);
          return (
            <TabsContent key={level.id} value={level.id} className="grid gap-5">
              <div className="grid gap-3 rounded-xl border bg-card p-4 shadow-card sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center">
                <div className="min-w-0">
                  <Label htmlFor={`level-status-${level.id}`}>Level status</Label>
                  <p className="text-sm text-muted-foreground">Students see this level and its modules only when it is published.</p>
                </div>
                <StatusSelect id={`level-status-${level.id}`} value={level.status} onChange={(status) => levelStatus.mutate({ id: level.id, status })} />
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                <h2 className="text-lg font-semibold">Modules</h2>
                <Button className="shrink-0" onClick={() => setModuleTarget({ subjectId, levelId: level.id, nextOrder: list.length, module: null })}>
                  <Plus className="size-4" aria-hidden="true" />
                  New module
                </Button>
              </div>
              {moduleList(list, level.id)}
              {exam ? <ExamPanel key={`${exam.id}-${exam.updated_at}`} exam={exam} onSaved={refresh} /> : null}
            </TabsContent>
          );
        })}

        <TabsContent value="bonus" className="grid gap-5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">Bonus modules</h2>
              <p className="text-sm text-muted-foreground">Locked until a student has the required points in {subject.name}.</p>
            </div>
            <Button className="shrink-0" onClick={() => setModuleTarget({ subjectId, levelId: null, nextOrder: bonusModules.length, module: null })}>
              <Plus className="size-4" aria-hidden="true" />
              New bonus module
            </Button>
          </div>
          {moduleList(bonusModules, null)}
        </TabsContent>
      </Tabs>

      <SubjectDialog open={editingSubject} onOpenChange={setEditingSubject} subject={subject} nextOrder={subject.sort_order} onSaved={refresh} />
      <ModuleDialog target={moduleTarget} onClose={() => setModuleTarget(null)} onSaved={refresh} />
      <LessonDialog target={lessonTarget} onClose={() => setLessonTarget(null)} onSaved={refresh} />
      <ConfirmDelete target={removing} pending={remove.isPending} onCancel={() => setRemoving(null)} onConfirm={() => removing && remove.mutate(removing)} />
    </div>
  );
}

function ModuleList({
  modules,
  lessons,
  busy,
  empty,
  onEdit,
  onDelete,
  onMove,
  onAddLesson,
  onEditLesson,
  onDeleteLesson,
  onMoveLesson,
}: {
  modules: Module[];
  lessons: SubjectTree["lessons"];
  busy: boolean;
  empty: string;
  onEdit: (module: Module) => void;
  onDelete: (module: Module) => void;
  onMove: (index: number, offset: 1 | -1) => void;
  onAddLesson: (module: Module, count: number) => void;
  onEditLesson: (lesson: Lesson) => void;
  onDeleteLesson: (lesson: Lesson) => void;
  onMoveLesson: (list: Lesson[], index: number, offset: 1 | -1) => void;
}) {
  if (modules.length === 0) return <p className="rounded-xl border border-dashed bg-card p-6 text-sm text-muted-foreground">{empty} Add one to start placing lessons.</p>;
  return (
    <ul className="grid gap-4">
      {modules.map((module, index) => {
        const own = lessons.filter((l) => l.module_id === module.id);
        return (
          <li key={module.id} className="rounded-xl border bg-card shadow-card">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="min-w-0 truncate text-base font-semibold">{module.title}</h3>
                  <StatusBadge status={module.status} />
                  {module.is_bonus ? (
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-highlight/30 px-2 py-0.5 text-xs font-medium text-highlight-foreground">
                      <Lock className="size-3" aria-hidden="true" />
                      {module.required_points} points
                    </span>
                  ) : null}
                </div>
                {module.description ? <p className="mt-1 text-sm text-muted-foreground">{module.description}</p> : null}
              </div>
              <div className="flex shrink-0 items-center">
                <MoveButtons label={module.title} canUp={!busy && index > 0} canDown={!busy && index < modules.length - 1} onUp={() => onMove(index, -1)} onDown={() => onMove(index, 1)} />
                <Button variant="ghost" size="icon" aria-label={`Edit ${module.title}`} onClick={() => onEdit(module)}>
                  <Pencil className="size-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${module.title}`} onClick={() => onDelete(module)}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
            <ul className="border-t">
              {own.map((lesson, lessonIndex) => (
                <li key={lesson.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b px-4 py-2.5 last:border-b-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium">{lesson.title}</p>
                      <StatusBadge status={lesson.status} />
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {lesson.duration_minutes} min · {lesson.is_required ? "Required" : "Optional"} ·{" "}
                      {lesson.quiz ? `Quiz with ${lesson.quiz.questionCount} ${lesson.quiz.questionCount === 1 ? "question" : "questions"} (${lesson.quiz.status})` : "No quiz"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <MoveButtons
                      label={lesson.title}
                      canUp={!busy && lessonIndex > 0}
                      canDown={!busy && lessonIndex < own.length - 1}
                      onUp={() => onMoveLesson(own, lessonIndex, -1)}
                      onDown={() => onMoveLesson(own, lessonIndex, 1)}
                    />
                    <Button variant="ghost" size="icon" aria-label={`Edit ${lesson.title}`} onClick={() => onEditLesson(lesson)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Delete ${lesson.title}`} onClick={() => onDeleteLesson(lesson)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t p-3">
              <Button variant="outline" size="sm" onClick={() => onAddLesson(module, own.length)}>
                <Plus className="size-4" aria-hidden="true" />
                Add lesson
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
