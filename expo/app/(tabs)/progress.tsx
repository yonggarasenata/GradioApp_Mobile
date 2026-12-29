import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";

import { CertificateButton } from "@/components/CertificateButton";
import { ErrorState, LevelTrail, LoadingScreen, ProgressBar, Row, SectionTitle, Surface, useTabPadding } from "@/components/gradio";
import { ProgressRing } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { enrolledSubjects, refreshOverview, useOverview } from "@/lib/data";
import { readable } from "@/lib/layout";
import { formatDuration, levelName, overallPercent } from "@/lib/progress";
import { useThemeColors } from "@/lib/theme";

const SOURCE_LABEL: Record<string, string> = { lesson: "Lesson completed", quiz: "Quiz passed", exam: "Final examination passed" };

export default function Progress() {
  const { data, error, loading } = useOverview();
  const pad = useTabPadding();
  const c = useThemeColors();

  useFocusEffect(
    useCallback(() => {
      void refreshOverview();
    }, []),
  );

  const mine = useMemo(() => (data ? enrolledSubjects(data) : []), [data]);

  if (!data) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: pad.paddingTop }}>
        {error ? <ErrorState message={error} onRetry={() => void refreshOverview()} /> : <LoadingScreen />}
      </View>
    );
  }

  const overall = overallPercent(mine.map((m) => m.percent));
  const totalSeconds = data.study.reduce((sum, d) => sum + d.seconds, 0);
  const totalPoints = data.enrollments.reduce((sum, e) => sum + e.points, 0);
  const quizzesPassed = data.progress.reduce((sum, p) => sum + p.quizzes_passed, 0);
  const examsPassed = data.progress.filter((p) => p.exam_passed).length;
  const activities = data.doneLessonIds.length + quizzesPassed + examsPassed;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, pad, { paddingHorizontal: 20 }]}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void refreshOverview()} tintColor={c.primary} />}
    >
      <Text accessibilityRole="header" className="text-[34px] font-bold text-foreground" style={{ letterSpacing: -0.6, lineHeight: 41 }}>
        Progress
      </Text>

      <View className="mt-inset flex-row items-center gap-margin">
        <ProgressRing progress={overall / 100} size={132} label={`${overall}%`} caption="overall" next="Start" color={c.primary} accessibilityLabel={`Overall progress ${overall} percent`} />
        <View className="flex-1 gap-item">
          {[
            { label: "Total points", value: totalPoints.toLocaleString("en-US") },
            { label: "Learning hours", value: formatDuration(totalSeconds) },
            { label: "Completed activities", value: String(activities) },
          ].map((s) => (
            <View key={s.label}>
              <Text className="text-[22px] font-bold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {s.value}
              </Text>
              <Text className="text-[13px] text-muted-foreground">{s.label}</Text>
            </View>
          ))}
        </View>
      </View>
      <Text className="mt-item text-[15px] text-muted-foreground">
        {data.doneLessonIds.length} lessons · {quizzesPassed} quizzes passed · {examsPassed} examinations passed
      </Text>

      <View className="mt-group">
        <SectionTitle title="Subjects" />
        {mine.length === 0 ? (
          <Surface className="gap-item p-inset">
            <Text className="text-[17px] text-foreground">Your subject progress will appear here once you enroll in a subject.</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push("/courses")} className="min-h-[44px] justify-center self-start rounded-control bg-primary/15 px-inset active:opacity-80">
              <Text className="text-[17px] font-semibold text-primary">Browse courses</Text>
            </Pressable>
          </Surface>
        ) : (
          <View className="gap-item">
            {mine.map((m) => (
              <View key={m.subject.id}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${m.subject.name}`}
                onPress={() => router.push({ pathname: "/subject/[id]", params: { id: m.subject.id } })}
                className="active:opacity-80"
              >
                <Surface className="gap-stack p-inset">
                  <View className="flex-row items-baseline justify-between gap-stack">
                    <Text className="flex-1 text-[17px] font-bold text-foreground">{m.subject.name}</Text>
                    <Text className="text-[17px] font-bold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                      {m.percent}%
                    </Text>
                  </View>
                  <ProgressBar value={m.percent / 100} label={`${m.subject.name} completion`} />
                  <LevelTrail current={m.enrollment.current_level_no} size={28} />
                  <View className="flex-row justify-between pt-inline">
                    <View>
                      <Text className="text-[13px] text-muted-foreground">Current level</Text>
                      <Text className="text-[15px] font-semibold text-foreground">{levelName(m.enrollment.current_level_no)}</Text>
                    </View>
                    <View>
                      <Text className="text-[13px] text-muted-foreground">Points</Text>
                      <Text className="text-[15px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                        {m.enrollment.points}
                      </Text>
                    </View>
                    <View>
                      <Text className="text-[13px] text-muted-foreground">Leaderboard</Text>
                      <Text className="text-[15px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                        {m.rank ? `#${m.rank.rank} of ${m.rank.total}` : "Not ranked"}
                      </Text>
                    </View>
                  </View>
                </Surface>
              </Pressable>
              {data.certificates.filter(cert => cert.subject_id === m.subject.id).map(cert => <CertificateButton key={cert.level_id} certificate={cert} showLevel />)}
              </View>
            ))}
          </View>
        )}
      </View>

      {data.activity.length > 0 ? (
        <View className="mt-group">
          <SectionTitle title="Recent points" />
          {data.activity.map((a, i) => (
            <Row key={a.id} last={i === data.activity.length - 1}>
              <View className="flex-1">
                <Text className="text-[17px] text-foreground">{SOURCE_LABEL[a.source] ?? "Activity"}</Text>
                <Text className="text-[13px] text-muted-foreground">
                  {data.subjects.find((s) => s.id === a.subject_id)?.name ?? "Subject"} ·{" "}
                  {new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </Text>
              </View>
              <Text className="text-[17px] font-semibold text-olive" style={{ fontVariant: ["tabular-nums"] }}>
                +{a.points}
              </Text>
            </Row>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}
