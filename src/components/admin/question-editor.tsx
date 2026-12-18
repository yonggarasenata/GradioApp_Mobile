import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { addQuestion, deleteRow, listQuestions, questionProblem, saveQuestion, swapQuestions, type Question, type QuestionParent } from "@/lib/admin-data";

import { errorText, MoveButtons } from "./shared";

function QuestionCard({ question, index, total, onChanged, onMove }: { question: Question; index: number; total: number; onChanged: () => void; onMove: (delta: number) => void }) {
  const [prompt, setPrompt] = useState(question.prompt);
  const [options, setOptions] = useState(question.options);
  const [correct, setCorrect] = useState(question.correctOptionId);
  const [explanation, setExplanation] = useState(question.explanation);
  const multiple = question.kind === "multiple_choice";
  const problem = questionProblem({ prompt, options, correctOptionId: correct });

  const save = useMutation({
    mutationFn: () => saveQuestion({ id: question.id, kind: question.kind, prompt, options, correctOptionId: correct, explanation }),
    onSuccess: () => {
      toast.success("Question saved");
      onChanged();
    },
    onError: (e) => toast.error(errorText(e, "The question could not be saved.")),
  });
  const remove = useMutation({
    mutationFn: () => deleteRow("questions", question.id),
    onSuccess: () => {
      toast.success("Question deleted");
      onChanged();
    },
    onError: (e) => toast.error(errorText(e, "The question could not be deleted.")),
  });

  return (
    <div className="grid gap-3 rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground">
          Question {index + 1} · {multiple ? "Multiple choice" : "True or false"}
        </p>
        <div className="flex items-center">
          <MoveButtons label={`question ${index + 1}`} canUp={index > 0} canDown={index < total - 1} onUp={() => onMove(-1)} onDown={() => onMove(1)} />
          <Button type="button" variant="ghost" size="icon" onClick={() => remove.mutate()} disabled={remove.isPending} aria-label={`Delete question ${index + 1}`}>
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`prompt-${question.id}`}>{multiple ? "Question" : "Statement"}</Label>
        <Textarea id={`prompt-${question.id}`} value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={2} />
      </div>
      <div className="grid gap-2">
        <Label>Answer options (select the correct one)</Label>
        <RadioGroup value={correct} onValueChange={setCorrect} className="grid gap-2">
          {options.map((option, i) => (
            <div key={option.id} className="flex items-center gap-2">
              <RadioGroupItem value={option.id} id={`${question.id}-${option.id}`} aria-label={`Mark option ${i + 1} as correct`} />
              {multiple ? (
                <Input
                  aria-label={`Option ${i + 1}`}
                  value={option.text}
                  onChange={(e) => setOptions(options.map((o) => (o.id === option.id ? { ...o, text: e.target.value } : o)))}
                />
              ) : (
                <Label htmlFor={`${question.id}-${option.id}`} className="font-normal">
                  {option.text}
                </Label>
              )}
              {multiple && options.length > 2 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove option ${i + 1}`}
                  onClick={() => {
                    setOptions(options.filter((o) => o.id !== option.id));
                    if (correct === option.id) setCorrect("");
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              ) : null}
            </div>
          ))}
        </RadioGroup>
        {multiple && options.length < 6 ? (
          <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => setOptions([...options, { id: crypto.randomUUID().slice(0, 8), text: "" }])}>
            <Plus className="size-4" /> Add option
          </Button>
        ) : null}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`explanation-${question.id}`}>Explanation shown after answering</Label>
        <Textarea id={`explanation-${question.id}`} value={explanation} onChange={(e) => setExplanation(e.target.value)} rows={2} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-destructive">{problem ?? ""}</p>
        <Button type="button" size="sm" disabled={Boolean(problem) || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Saving" : "Save question"}
        </Button>
      </div>
    </div>
  );
}

/** Questions, answer options, correct answers and explanations of one quiz or one examination. */
export function QuestionEditor({ parent, onCountChange }: { parent: QuestionParent; onCountChange?: () => void }) {
  const queryClient = useQueryClient();
  const key = ["questions", "quizId" in parent ? parent.quizId : parent.examId];
  const questions = useQuery({ queryKey: key, queryFn: () => listQuestions(parent) });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: key });
    onCountChange?.();
  };
  const add = useMutation({
    mutationFn: (kind: "multiple_choice" | "true_false") => addQuestion(parent, kind, questions.data?.length ?? 0),
    onSuccess: refresh,
    onError: (e) => toast.error(errorText(e, "The question could not be added.")),
  });
  const move = useMutation({
    mutationFn: async ({ index, delta }: { index: number; delta: number }) => {
      const list = questions.data ?? [];
      const a = list[index];
      const b = list[index + delta];
      if (a && b) await swapQuestions(a, b, index, index + delta);
    },
    onSuccess: refresh,
    onError: (e) => toast.error(errorText(e, "The order could not be changed.")),
  });

  if (questions.isPending) return <Skeleton className="h-32 w-full" />;
  if (questions.isError) {
    return (
      <div className="flex items-center justify-between rounded-lg border p-4">
        <p className="text-sm">The questions could not be loaded.</p>
        <Button variant="outline" size="sm" onClick={() => void questions.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {questions.data.length === 0 ? <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No questions yet. Add the first one below.</p> : null}
      {questions.data.map((q, index) => (
        <QuestionCard key={`${q.id}-${q.sort_order}`} question={q} index={index} total={questions.data.length} onChanged={refresh} onMove={(delta) => move.mutate({ index, delta })} />
      ))}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={add.isPending} onClick={() => add.mutate("multiple_choice")}>
          <Plus className="size-4" /> Multiple-choice question
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={add.isPending} onClick={() => add.mutate("true_false")}>
          <Plus className="size-4" /> True/false question
        </Button>
      </div>
    </div>
  );
}
