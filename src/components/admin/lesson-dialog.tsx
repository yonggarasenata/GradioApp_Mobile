import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { asMaterials, createQuiz, deleteRow, getQuiz, saveLesson, updateQuiz, type Lesson, type Material, type Quiz, type Status } from "@/lib/admin-data";

import { QuestionEditor } from "./question-editor";
import { errorText, Field, StatusSelect } from "./shared";

export type LessonTarget = { moduleId: string; nextOrder: number; lesson: Lesson | null };

function QuizSettings({ quiz, onSaved }: { quiz: Quiz; onSaved: () => void }) {
  const [title, setTitle] = useState(quiz.title);
  const [pass, setPass] = useState(String(quiz.pass_score));
  const [points, setPoints] = useState(String(quiz.points_reward));
  const [status, setStatus] = useState<Status>(quiz.status);
  const save = useMutation({
    mutationFn: () =>
      updateQuiz(quiz.id, {
        title: title.trim() || "Lesson quiz",
        pass_score: Math.min(100, Math.max(0, Number(pass) || 0)),
        points_reward: Math.max(0, Number(points) || 0),
        status,
      }),
    onSuccess: () => {
      toast.success("Quiz settings saved");
      onSaved();
    },
    onError: (e) => toast.error(errorText(e, "The quiz could not be saved.")),
  });
  const remove = useMutation({
    mutationFn: () => deleteRow("quizzes", quiz.id),
    onSuccess: () => {
      toast.success("Quiz deleted");
      onSaved();
    },
    onError: (e) => toast.error(errorText(e, "The quiz could not be deleted.")),
  });
  return (
    <div className="grid gap-4 rounded-lg border bg-muted/40 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="quiz-title" label="Quiz title" className="sm:col-span-2">
          <Input id="quiz-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field id="quiz-pass" label="Passing score (%)">
          <Input id="quiz-pass" type="number" min={0} max={100} value={pass} onChange={(e) => setPass(e.target.value)} />
        </Field>
        <Field id="quiz-points" label="Points for the first pass">
          <Input id="quiz-points" type="number" min={0} value={points} onChange={(e) => setPoints(e.target.value)} />
        </Field>
        <Field id="quiz-status" label="Status" className="sm:col-span-2">
          <StatusSelect id="quiz-status" value={status} onChange={setStatus} />
        </Field>
      </div>
      <div className="flex justify-between gap-2">
        <Button type="button" variant="ghost" className="text-destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
          <Trash2 className="size-4" /> Delete quiz
        </Button>
        <Button type="button" disabled={save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Saving" : "Save quiz settings"}
        </Button>
      </div>
    </div>
  );
}

/** Everything about one lesson: details, video, materials, and its quiz with questions. */
export function LessonDialog({ target, onClose, onSaved }: { target: LessonTarget | null; onClose: () => void; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [tab, setTab] = useState("details");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [video, setVideo] = useState("");
  const [thumbnail, setThumbnail] = useState("");
  const [duration, setDuration] = useState("10");
  const [points, setPoints] = useState("5");
  const [required, setRequired] = useState(true);
  const [status, setStatus] = useState<Status>("draft");
  const [objectives, setObjectives] = useState("");
  const [materials, setMaterials] = useState<Material[]>([]);

  useEffect(() => {
    if (!target) return;
    const l = target.lesson;
    setLessonId(l?.id ?? null);
    setTab("details");
    setTitle(l?.title ?? "");
    setDescription(l?.description ?? "");
    setVideo(l?.video_url ?? "");
    setThumbnail(l?.thumbnail_url ?? "");
    setDuration(String(l?.duration_minutes ?? 10));
    setPoints(String(l?.points_reward ?? 5));
    setRequired(l?.is_required ?? true);
    setStatus(l?.status ?? "draft");
    setObjectives((l?.objectives ?? []).join("\n"));
    setMaterials(asMaterials(l?.materials));
  }, [target]);

  const quiz = useQuery({ queryKey: ["quiz", lessonId], queryFn: () => getQuiz(lessonId ?? ""), enabled: Boolean(lessonId) });
  const refreshQuiz = () => {
    void queryClient.invalidateQueries({ queryKey: ["quiz", lessonId] });
    onSaved();
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!target) throw new Error("No lesson selected");
      return saveLesson(lessonId, {
        module_id: target.moduleId,
        title: title.trim(),
        description: description.trim(),
        video_url: video.trim(),
        thumbnail_url: thumbnail.trim() || null,
        duration_minutes: Math.max(0, Number(duration) || 0),
        points_reward: Math.max(0, Number(points) || 0),
        is_required: required,
        status,
        objectives: objectives.split("\n").map((o) => o.trim()).filter(Boolean),
        materials: materials.filter((m) => m.title.trim() && m.url.trim()).map((m) => ({ title: m.title.trim(), url: m.url.trim() })),
        sort_order: target.lesson?.sort_order ?? target.nextOrder,
      });
    },
    onSuccess: (saved) => {
      toast.success(lessonId ? "Lesson saved" : "Lesson created. You can add its quiz now.");
      setLessonId(saved.id);
      onSaved();
    },
    onError: (e) => toast.error(errorText(e, "The lesson could not be saved.")),
  });

  const addQuiz = useMutation({
    mutationFn: () => createQuiz(lessonId ?? "", `${title.trim() || "Lesson"} quiz`, status),
    onSuccess: refreshQuiz,
    onError: (e) => toast.error(errorText(e, "The quiz could not be created.")),
  });

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{lessonId ? "Edit lesson" : "New lesson"}</DialogTitle>
          <DialogDescription>Students see a published lesson as soon as you save it.</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="details">Lesson</TabsTrigger>
            <TabsTrigger value="quiz" disabled={!lessonId}>
              Quiz and questions
            </TabsTrigger>
          </TabsList>
          <TabsContent value="details">
            <form
              className="grid gap-4 pt-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (title.trim()) save.mutate();
              }}
            >
              <Field id="lesson-title" label="Title">
                <Input id="lesson-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={140} />
              </Field>
              <Field id="lesson-description" label="Description">
                <Textarea id="lesson-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
              </Field>
              <Field id="lesson-video" label="Video link" hint="A YouTube or Vimeo link, or a direct link to a video file (.mp4).">
                <Input id="lesson-video" type="url" placeholder="https://" value={video} onChange={(e) => setVideo(e.target.value)} />
              </Field>
              <Field id="lesson-thumbnail" label="Thumbnail image link">
                <Input id="lesson-thumbnail" type="url" placeholder="https://" value={thumbnail} onChange={(e) => setThumbnail(e.target.value)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field id="lesson-duration" label="Estimated duration (min)">
                  <Input id="lesson-duration" type="number" min={0} value={duration} onChange={(e) => setDuration(e.target.value)} />
                </Field>
                <Field id="lesson-points" label="Points for completing">
                  <Input id="lesson-points" type="number" min={0} value={points} onChange={(e) => setPoints(e.target.value)} />
                </Field>
                <Field id="lesson-status" label="Status">
                  <StatusSelect id="lesson-status" value={status} onChange={setStatus} />
                </Field>
              </div>
              <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                <div>
                  <Label htmlFor="lesson-required">Required for the final examination</Label>
                  <p className="text-xs text-muted-foreground">Students must finish required lessons and their quizzes before the examination opens.</p>
                </div>
                <Switch id="lesson-required" checked={required} onCheckedChange={setRequired} />
              </div>
              <Field id="lesson-objectives" label="Learning objectives" hint="One objective per line.">
                <Textarea id="lesson-objectives" value={objectives} onChange={(e) => setObjectives(e.target.value)} rows={4} />
              </Field>
              <div className="grid gap-2">
                <Label>Supplementary materials</Label>
                {materials.map((m, i) => (
                  <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
                    <Input aria-label={`Material ${i + 1} title`} placeholder="Title" value={m.title} onChange={(e) => setMaterials(materials.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                    <Input aria-label={`Material ${i + 1} link`} placeholder="https://" value={m.url} onChange={(e) => setMaterials(materials.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove material ${i + 1}`} onClick={() => setMaterials(materials.filter((_, j) => j !== i))}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => setMaterials([...materials, { title: "", url: "" }])}>
                  <Plus className="size-4" /> Add material
                </Button>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={onClose}>
                  Close
                </Button>
                <Button type="submit" disabled={save.isPending || !title.trim()}>
                  {save.isPending ? "Saving" : lessonId ? "Save lesson" : "Create lesson"}
                </Button>
              </div>
            </form>
          </TabsContent>
          <TabsContent value="quiz">
            <div className="grid gap-4 pt-2">
              {quiz.isPending ? (
                <p className="text-sm text-muted-foreground">Loading the quiz…</p>
              ) : quiz.isError ? (
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <p className="text-sm">The quiz could not be loaded.</p>
                  <Button variant="outline" size="sm" onClick={() => void quiz.refetch()}>
                    Retry
                  </Button>
                </div>
              ) : quiz.data ? (
                <>
                  <QuizSettings key={quiz.data.id + quiz.data.updated_at} quiz={quiz.data} onSaved={refreshQuiz} />
                  <QuestionEditor parent={{ quizId: quiz.data.id }} onCountChange={onSaved} />
                </>
              ) : (
                <div className="grid justify-items-start gap-3 rounded-lg border border-dashed p-4">
                  <p className="text-sm text-muted-foreground">This lesson has no quiz yet. Students can mark it as complete without one.</p>
                  <Button type="button" disabled={addQuiz.isPending} onClick={() => addQuiz.mutate()}>
                    <Plus className="size-4" /> Add a quiz to this lesson
                  </Button>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
