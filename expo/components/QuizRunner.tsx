import { type ReactNode, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { AccentButton, Icon, Surface } from "@/components/gradio";
import { Text } from "@/components/ui/Text";
import type { GradeResult, Question } from "@/lib/data";
import { success, tick } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Props = {
  questions: Question[];
  submitLabel: string;
  onSubmit: (answers: Record<string, string>) => Promise<GradeResult>;
  /** What follows the result: next lesson, retake, back to the subject. `retry` clears the answers. */
  renderResult: (result: GradeResult, retry: () => void) => ReactNode;
};

/** Multiple-choice and true/false questions, then the graded result with an explanation under every question. */
export function QuizRunner({ questions, submitLabel, onSubmit, renderResult }: Props) {
  const c = useThemeColors();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<GradeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answered = questions.filter((q) => answers[q.id]).length;
  const graded = new Map(result?.results.map((r) => [r.question_id, r]));

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await onSubmit(answers);
      setResult(next);
      if (next.passed) success();
    } catch (e) {
      setError(e instanceof Error && /locked|Complete every|not available|no questions/.test(e.message) ? e.message : "We could not submit your answers. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const retry = () => {
    setAnswers({});
    setResult(null);
  };

  return (
    <View className="gap-inset">
      {result ? (
        <Surface className={cn("gap-stack p-inset", result.passed ? "bg-hero" : "bg-card")}>
          <View className="flex-row items-baseline gap-stack">
            <Text className={cn("text-[34px] font-bold", result.passed ? "text-hero-foreground" : "text-foreground")} style={{ fontVariant: ["tabular-nums"], lineHeight: 41 }}>
              {result.score}%
            </Text>
            <Text className={cn("text-[17px] font-semibold", result.passed ? "text-accent" : "text-destructive")}>
              {result.passed ? "Passed" : "Not passed yet"}
            </Text>
          </View>
          <Text className={cn("text-[15px]", result.passed ? "text-hero-muted" : "text-muted-foreground")}>
            {result.correct_count} of {result.total_count} correct · {result.pass_score}% needed to pass
            {result.points_awarded > 0 ? ` · +${result.points_awarded} points` : ""}
          </Text>
          {renderResult(result, retry)}
        </Surface>
      ) : null}

      {questions.map((q, index) => {
        const g = graded.get(q.id);
        return (
          <Surface key={q.id} className="p-inset">
            <Text className="text-[13px] font-semibold text-muted-foreground">
              Question {index + 1} of {questions.length} · {q.kind === "true_false" ? "True or false" : "Multiple choice"}
            </Text>
            <Text className="mb-item mt-inline text-[17px] font-semibold text-foreground">{q.prompt}</Text>
            <View className="gap-stack" accessibilityRole="radiogroup">
              {q.options.map((o) => {
                const picked = answers[q.id] === o.id;
                const isRight = g ? g.correct_option_id === o.id : false;
                const isWrongPick = g ? picked && !g.is_correct : false;
                return (
                  <Pressable
                    key={o.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: picked, disabled: Boolean(result) }}
                    disabled={Boolean(result) || busy}
                    onPress={() => {
                      tick();
                      setAnswers((a) => ({ ...a, [q.id]: o.id }));
                    }}
                    className={cn(
                      "min-h-[52px] flex-row items-center gap-item rounded-control border px-item py-stack active:opacity-80",
                      g ? (isRight ? "border-primary bg-primary/10" : isWrongPick ? "border-destructive bg-destructive/10" : "border-border") : picked ? "border-primary bg-primary/10" : "border-border",
                    )}
                  >
                    <View
                      className={cn("h-[22px] w-[22px] items-center justify-center rounded-full border-2", picked || isRight ? "border-primary" : "border-muted-foreground/50")}
                    >
                      {picked ? <View className={cn("h-[10px] w-[10px] rounded-full", isWrongPick ? "bg-destructive" : "bg-primary")} /> : null}
                    </View>
                    <Text className="flex-1 text-[17px] text-foreground">{o.text}</Text>
                    {g && isRight ? <Icon name="checkmark.circle.fill" size={20} tone="primary" /> : null}
                    {g && isWrongPick ? <Icon name="xmark.circle.fill" size={20} tone="destructive" /> : null}
                  </Pressable>
                );
              })}
            </View>
            {g ? (
              <View className="mt-item rounded-control bg-muted p-item">
                <Text className={cn("text-[15px] font-semibold", g.is_correct ? "text-primary" : "text-destructive")}>
                  {g.is_correct ? "Correct" : g.selected ? "Incorrect" : "Not answered"}
                </Text>
                {g.explanation ? <Text className="mt-inline text-[15px] text-foreground">{g.explanation}</Text> : null}
              </View>
            ) : null}
          </Surface>
        );
      })}

      {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
      {result ? null : busy ? (
        <View className="min-h-[52px] items-center justify-center rounded-control bg-accent">
          <ActivityIndicator color={c.accentForeground} />
        </View>
      ) : (
        <View className="gap-stack">
          <AccentButton label={submitLabel} disabled={answered < questions.length} onPress={() => void submit()} />
          {answered < questions.length ? (
            <Text className="text-center text-[13px] text-muted-foreground">
              {answered} of {questions.length} answered
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}
