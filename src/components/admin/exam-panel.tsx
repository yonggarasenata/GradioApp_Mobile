import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { updateExam, type Exam, type Status } from "@/lib/admin-data";

import { QuestionEditor } from "./question-editor";
import { errorText, Field, StatusBadge, StatusSelect } from "./shared";

/** The final examination of one level: passing score, reward, requirements and questions. */
export function ExamPanel({ exam, onSaved }: { exam: Exam; onSaved: () => void }) {
  const [title, setTitle] = useState(exam.title);
  const [description, setDescription] = useState(exam.description);
  const [pass, setPass] = useState(String(exam.pass_score));
  const [points, setPoints] = useState(String(exam.points_reward));
  const [lessons, setLessons] = useState(exam.require_lessons);
  const [quizzes, setQuizzes] = useState(exam.require_quizzes);
  const [status, setStatus] = useState<Status>(exam.status);
  const [editing, setEditing] = useState(false);

  const save = useMutation({
    mutationFn: () =>
      updateExam(exam.id, {
        title: title.trim() || "Final Examination",
        description: description.trim(),
        pass_score: Math.min(100, Math.max(0, Number(pass) || 0)),
        points_reward: Math.max(0, Number(points) || 0),
        require_lessons: lessons,
        require_quizzes: quizzes,
        status,
      }),
    onSuccess: () => {
      toast.success("Examination saved");
      onSaved();
    },
    onError: (e) => toast.error(errorText(e, "The examination could not be saved.")),
  });

  return (
    <section className="grid gap-4 rounded-xl border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Final examination</h3>
          <p className="text-sm text-muted-foreground">Students must pass it to unlock the next level. They can retake it as often as they need.</p>
        </div>
        <StatusBadge status={exam.status} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`exam-title-${exam.id}`} label="Title">
          <Input id={`exam-title-${exam.id}`} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field id={`exam-status-${exam.id}`} label="Status" hint="A level without a published examination cannot be passed.">
          <StatusSelect id={`exam-status-${exam.id}`} value={status} onChange={setStatus} />
        </Field>
        <Field id={`exam-description-${exam.id}`} label="Description" className="sm:col-span-2">
          <Textarea id={`exam-description-${exam.id}`} value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
        </Field>
        <Field id={`exam-pass-${exam.id}`} label="Passing score (%)">
          <Input id={`exam-pass-${exam.id}`} type="number" min={0} max={100} value={pass} onChange={(e) => setPass(e.target.value)} />
        </Field>
        <Field id={`exam-points-${exam.id}`} label="Points for the first pass">
          <Input id={`exam-points-${exam.id}`} type="number" min={0} value={points} onChange={(e) => setPoints(e.target.value)} />
        </Field>
        <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
          <Label htmlFor={`exam-lessons-${exam.id}`}>Require all required lessons</Label>
          <Switch id={`exam-lessons-${exam.id}`} checked={lessons} onCheckedChange={setLessons} />
        </div>
        <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
          <Label htmlFor={`exam-quizzes-${exam.id}`}>Require all quizzes passed</Label>
          <Switch id={`exam-quizzes-${exam.id}`} checked={quizzes} onCheckedChange={setQuizzes} />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" onClick={() => setEditing(true)}>
          Edit questions ({exam.questionCount})
        </Button>
        <Button type="button" disabled={save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Saving" : "Save examination"}
        </Button>
      </div>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{exam.title} questions</DialogTitle>
            <DialogDescription>Each question needs its options, the correct answer and an explanation.</DialogDescription>
          </DialogHeader>
          <QuestionEditor parent={{ examId: exam.id }} onCountChange={onSaved} />
        </DialogContent>
      </Dialog>
    </section>
  );
}
