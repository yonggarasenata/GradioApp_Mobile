import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AccentButton, ErrorState, Icon, LoadingScreen, Row, SectionTitle, Surface } from "@/components/gradio";
import { QuizRunner } from "@/components/QuizRunner";
import { Text } from "@/components/ui/Text";
import { useAuth } from "@/lib/auth";
import { fetchExam, refreshOverview, submitExam } from "@/lib/data";
import { readable } from "@/lib/layout";
import { levelName } from "@/lib/progress";
import { useStudyTimer } from "@/lib/study-timer";
import { useLoad } from "@/lib/use-load";

export default function ExamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ready, session } = useAuth();
  const insets = useSafeAreaInsets();
  const { data, failed, loaded, reload } = useLoad(() => fetchExam(id), [id]);
  const [started, setStarted] = useState(false);
  useStudyTimer(started);

  if (ready && !session) return <Redirect href="/sign-in" />;

  if (!data) {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ headerShown: true, title: "Final examination" }} />
        {failed ? (
          <ErrorState message="We could not load this examination." onRetry={() => void reload()} />
        ) : loaded ? (
          <View className="items-center gap-item px-margin py-pause">
            <Text className="text-center text-[17px] text-foreground">This examination is not available.</Text>
            <AccentButton label="Back" onPress={() => router.back()} />
          </View>
        ) : (
          <LoadingScreen />
        )}
      </View>
    );
  }

  const { exam, questions, attempts } = data;
  const level = exam.levels;
  const backToSubject = () => router.replace({ pathname: "/subject/[id]", params: { id: level.subject_id } });
  const passedBefore = attempts.some((a) => a.passed);

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}>
      <Stack.Screen options={{ headerShown: true, title: "Final examination" }} />
      <Text className="text-[15px] font-semibold text-olive">{level.title}</Text>
      <Text accessibilityRole="header" className="text-[28px] font-bold text-foreground" style={{ lineHeight: 34 }}>
        {exam.title}
      </Text>
      {exam.description ? <Text className="mt-inline text-[17px] text-muted-foreground">{exam.description}</Text> : null}

      {questions.length === 0 ? (
        <Surface className="mt-inset flex-row items-center gap-item p-inset">
          <Icon name="lock.fill" size={22} tone="mutedForeground" />
          <Text className="flex-1 text-[17px] text-foreground">
            Complete every required lesson and quiz of {level.title} to open this examination.
          </Text>
        </Surface>
      ) : !started ? (
        <View className="mt-inset gap-inset">
          <Surface className="gap-stack p-inset">
            <Text className="text-[17px] text-foreground">
              {questions.length} questions · {exam.pass_score}% to pass · {exam.points_reward} points the first time you pass
            </Text>
            <Text className="text-[15px] text-muted-foreground">
              {passedBefore
                ? "You already passed this examination. You can take it again for practice."
                : level.level_no < 4
                  ? `Passing unlocks ${levelName(level.level_no + 1)}. If you do not pass, you stay on ${level.title} and can retake it.`
                  : "Passing completes this subject. If you do not pass, you can retake it."}
            </Text>
          </Surface>
          <AccentButton label={attempts.length > 0 ? "Retake examination" : "Start examination"} onPress={() => setStarted(true)} />
          {attempts.length > 0 ? (
            <View>
              <SectionTitle title="Previous attempts" />
              {attempts.slice(0, 5).map((a, i) => (
                <Row key={a.id} last={i === Math.min(attempts.length, 5) - 1}>
                  <Icon name={a.passed ? "checkmark.circle.fill" : "xmark.circle"} size={22} tone={a.passed ? "primary" : "mutedForeground"} />
                  <Text className="flex-1 text-[17px] text-foreground">
                    {new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </Text>
                  <Text className="text-[17px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                    {a.score}%
                  </Text>
                </Row>
              ))}
            </View>
          ) : null}
        </View>
      ) : (
        <View className="mt-inset">
          <QuizRunner
            questions={questions}
            submitLabel="Submit examination"
            onSubmit={async (answers) => {
              const result = await submitExam(exam.id, answers);
              await Promise.all([reload(), refreshOverview()]);
              return result;
            }}
            renderResult={(result, retry) => (
              <View className="mt-stack gap-stack">
                <Text className={result.passed ? "text-[15px] text-hero-foreground" : "text-[15px] text-foreground"}>
                  {result.passed
                    ? level.level_no < 4
                      ? `${levelName(level.level_no + 1)} is now unlocked.`
                      : "You completed every level of this subject."
                    : `You stay on ${level.title} for now. Review the explanations below and retake the examination when you are ready.`}
                </Text>
                {result.passed ? <AccentButton label="Continue" onPress={backToSubject} /> : <AccentButton label="Retake examination" onPress={retry} />}
              </View>
            )}
          />
        </View>
      )}
    </ScrollView>
  );
}
