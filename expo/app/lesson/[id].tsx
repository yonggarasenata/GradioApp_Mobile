import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AccentButton, ErrorState, Icon, LoadingScreen, Pill, Row, SectionTitle } from "@/components/gradio";
import { QuizRunner } from "@/components/QuizRunner";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { VideoPlayer } from "@/components/VideoPlayer";
import { useAuth } from "@/lib/auth";
import { completeLesson, fetchLesson, nextLessonFor, refreshOverview, submitQuiz, useOverview } from "@/lib/data";
import { readable } from "@/lib/layout";
import { useStudyTimer } from "@/lib/study-timer";
import { useLoad } from "@/lib/use-load";

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ready, session } = useAuth();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const overview = useOverview();
  const { data, failed, loaded, reload } = useLoad(() => fetchLesson(id), [id]);
  const [marking, setMarking] = useState(false);
  useStudyTimer(Boolean(data));

  if (ready && !session) return <Redirect href="/sign-in" />;

  if (!data) {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ headerShown: true, title: "Lesson" }} />
        {failed ? (
          <ErrorState message="We could not load this lesson." onRetry={() => void reload()} />
        ) : loaded ? (
          <View className="items-center gap-item px-margin py-pause">
            <Icon name="lock.fill" size={28} tone="mutedForeground" />
            <Text className="text-center text-[17px] text-foreground">
              This lesson is locked or no longer available. Unlock its level or bonus module to open it.
            </Text>
            <AccentButton label="Back" onPress={() => router.back()} />
          </View>
        ) : (
          <LoadingScreen />
        )}
      </View>
    );
  }

  const { lesson, quiz, questions } = data;
  const subjectId = lesson.modules.subject_id;
  const goNext = () => {
    const next = overview.data ? nextLessonFor(overview.data, subjectId) : null;
    if (next && next.id !== lesson.id) router.replace({ pathname: "/lesson/[id]", params: { id: next.id } });
    else router.replace({ pathname: "/subject/[id]", params: { id: subjectId } });
  };

  const markDone = async () => {
    setMarking(true);
    try {
      const points = await completeLesson(lesson.id);
      await Promise.all([reload(), refreshOverview()]);
      toast.show({ message: points > 0 ? `Lesson completed · +${points} points` : "Lesson completed" });
    } catch {
      toast.show({ message: "We could not save your progress. Try again." });
    } finally {
      setMarking(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { paddingBottom: insets.bottom + 32 }]}>
      <Stack.Screen options={{ headerShown: true, title: lesson.modules.title }} />
      <VideoPlayer url={lesson.video_url} title={lesson.title} />
      <View className="px-margin pt-inset">
        <View className="flex-row flex-wrap items-center gap-stack">
          <Pill label={`${lesson.duration_minutes} min`} />
          {data.done ? <Pill tone="primary" label="Completed" /> : null}
          {data.quizPassed ? <Pill tone="accent" label="Quiz passed" /> : null}
        </View>
        <Text accessibilityRole="header" className="mt-stack text-[28px] font-bold text-foreground" style={{ lineHeight: 34 }}>
          {lesson.title}
        </Text>
        <Text className="mt-inline text-[17px] text-muted-foreground">{lesson.description}</Text>

        {lesson.objectives.length > 0 ? (
          <View className="mt-group">
            <SectionTitle title="Learning objectives" />
            <View className="gap-stack">
              {lesson.objectives.map((o) => (
                <View key={o} className="flex-row gap-stack">
                  <View className="pt-[2px]">
                    <Icon name="checkmark.circle" size={20} tone="olive" />
                  </View>
                  <Text className="flex-1 text-[17px] text-foreground">{o}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {lesson.materials.length > 0 ? (
          <View className="mt-group">
            <SectionTitle title="Supplementary materials" />
            {lesson.materials.map((m, i) => (
              <Row key={`${m.url}-${i}`} last={i === lesson.materials.length - 1} label={`Open ${m.title}`} onPress={() => void Linking.openURL(m.url)}>
                <Icon name="doc.text" size={22} tone="mutedForeground" />
                <Text className="flex-1 text-[17px] text-foreground">{m.title}</Text>
                <Icon name="arrow.up.right" size={16} tone="mutedForeground" />
              </Row>
            ))}
          </View>
        ) : null}

        <View className="mt-group">
          {quiz && questions.length > 0 ? (
            <>
              <SectionTitle title="Quiz" />
              <Text className="mb-item text-[15px] text-muted-foreground">
                {questions.length} questions · {quiz.pass_score}% to pass · {quiz.points_reward} points the first time you pass
                {data.bestScore != null ? ` · Best score ${data.bestScore}%` : ""}
              </Text>
              <QuizRunner
                key={lesson.id}
                questions={questions}
                submitLabel="Submit answers"
                onSubmit={async (answers) => {
                  const result = await submitQuiz(quiz.id, answers);
                  await Promise.all([reload(), refreshOverview()]);
                  return result;
                }}
                renderResult={(result, retry) => (
                  <View className="mt-stack gap-stack">
                    {result.passed ? <AccentButton label="Next lesson" onPress={goNext} /> : <AccentButton label="Try again" onPress={retry} />}
                    {result.passed ? (
                      <Button variant="ghost" onPress={retry}>
                        Practice again
                      </Button>
                    ) : null}
                  </View>
                )}
              />
            </>
          ) : data.done ? (
            <AccentButton label="Next lesson" onPress={goNext} />
          ) : (
            <AccentButton label={marking ? "Saving" : "Mark lesson as complete"} disabled={marking} onPress={() => void markDone()} />
          )}
        </View>
      </View>
    </ScrollView>
  );
}
