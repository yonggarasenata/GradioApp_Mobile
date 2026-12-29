import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AccentButton, ErrorState, Icon, LevelTrail, LoadingScreen, Pill, ProgressBar, Row, SectionTitle, Surface, Thumb } from "@/components/gradio";
import { CertificateButton } from "@/components/CertificateButton";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth";
import { enroll, fetchSubjectDetail, refreshOverview, useOverview, type SubjectDetail } from "@/lib/data";
import { readable } from "@/lib/layout";
import { examBlockers, isBonusUnlocked, levelFraction, levelName } from "@/lib/progress";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const quizIdOf = (l: SubjectDetail["lessons"][number]) => (Array.isArray(l.quizzes) ? l.quizzes[0]?.id : l.quizzes?.id);

export default function SubjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ready, session } = useAuth();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const toast = useToast();
  const overview = useOverview();
  const { data: detail, failed, reload } = useLoad(() => fetchSubjectDetail(id), [id]);
  const [selected, setSelected] = useState<number | null>(null);
  const [joining, setJoining] = useState(false);

  const subject = overview.data?.subjects.find((s) => s.id === id);
  const enrollment = overview.data?.enrollments.find((e) => e.subject_id === id);
  const progress = useMemo(() => (overview.data?.progress ?? []).filter((p) => p.subject_id === id), [overview.data, id]);
  const done = useMemo(() => new Set(overview.data?.doneLessonIds ?? []), [overview.data]);
  const currentNo = enrollment?.current_level_no ?? 1;

  useEffect(() => {
    void refreshOverview();
  }, [id]);
  useEffect(() => {
    setSelected(null);
  }, [id, currentNo]);

  if (ready && !session) return <Redirect href="/sign-in" />;

  const title = subject?.name ?? "Subject";
  if (!detail || !overview.data) {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ headerShown: true, title }} />
        {failed || overview.error ? (
          <ErrorState
            message="We could not load this subject."
            onRetry={() => {
              void reload();
              void refreshOverview();
            }}
          />
        ) : (
          <LoadingScreen />
        )}
      </View>
    );
  }
  if (!subject) {
    return (
      <View className="flex-1 items-center justify-center gap-item bg-background px-margin">
        <Stack.Screen options={{ headerShown: true, title: "Subject" }} />
        <Text className="text-center text-[17px] text-foreground">This subject is no longer available.</Text>
        <AccentButton label="Browse courses" onPress={() => router.replace("/courses")} />
      </View>
    );
  }

  const levelNo = selected ?? currentNo;
  const level = detail.levels.find((l) => l.level_no === levelNo);
  const levelProgress = progress.find((p) => p.level_no === levelNo);
  const locked = Boolean(enrollment) && levelNo > currentNo;
  const modules = detail.modules.filter((m) => !m.is_bonus && m.level_id === level?.id);
  const bonus = detail.modules.filter((m) => m.is_bonus);
  const exam = detail.exams.find((x) => x.level_id === level?.id);
  const passedQuiz = new Set(detail.passedQuizIds);
  const points = enrollment?.points ?? 0;
  const myRank = detail.leaderboard.find((r) => r.is_me);

  const join = async () => {
    setJoining(true);
    try {
      await enroll(subject.id);
      await reload();
      toast.show({ message: `You are enrolled in ${subject.name}` });
    } catch {
      toast.show({ message: "We could not enroll you. Try again." });
    } finally {
      setJoining(false);
    }
  };

  const lessonRows = (moduleId: string, open: boolean) => {
    const lessons = detail.lessons.filter((l) => l.module_id === moduleId);
    if (!open) return null;
    if (lessons.length === 0) return <Text className="py-item text-[15px] text-muted-foreground">Lessons for this module are coming soon.</Text>;
    return lessons.map((l, i) => {
      const quizId = quizIdOf(l);
      const complete = done.has(l.id) && (!quizId || passedQuiz.has(quizId));
      return (
        <Row key={l.id} last={i === lessons.length - 1} label={`Open lesson ${l.title}`} onPress={() => router.push({ pathname: "/lesson/[id]", params: { id: l.id } })}>
          <Icon name={complete ? "checkmark.circle.fill" : "play.circle"} size={24} tone={complete ? "primary" : "mutedForeground"} />
          <View className="flex-1">
            <Text className="text-[17px] text-foreground">{l.title}</Text>
            <Text className="text-[13px] text-muted-foreground">
              {l.duration_minutes} min{quizId ? (passedQuiz.has(quizId) ? " · Quiz passed" : " · Quiz") : ""}
            </Text>
          </View>
          <Icon name="chevron.right" size={16} tone="mutedForeground" />
        </Row>
      );
    });
  };

  const blockers = levelProgress ? examBlockers(levelProgress) : null;

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { paddingBottom: insets.bottom + 32 }]}>
      <Stack.Screen options={{ headerShown: true, title }} />
      <Thumb uri={subject.thumbnail_url} label={subject.name} className="h-[190px] w-full" />
      <View className="px-margin pt-inset">
        <Text accessibilityRole="header" className="text-[28px] font-bold text-foreground" style={{ lineHeight: 34 }}>
          {subject.name}
        </Text>
        <Text className="mt-inline text-[17px] text-muted-foreground">{subject.description}</Text>

        {enrollment ? (
          <View className="mt-inset flex-row justify-between">
            <View>
              <Text className="text-[22px] font-bold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {points}
              </Text>
              <Text className="text-[13px] text-muted-foreground">Points</Text>
            </View>
            <View>
              <Text className="text-[22px] font-bold text-foreground">{myRank ? `#${myRank.rank}` : "–"}</Text>
              <Text className="text-[13px] text-muted-foreground">Leaderboard</Text>
            </View>
            <View>
              <Text className="text-[22px] font-bold text-foreground">{levelName(currentNo)}</Text>
              <Text className="text-[13px] text-muted-foreground">Current level</Text>
            </View>
          </View>
        ) : (
          <View className="mt-inset gap-stack">
            <AccentButton label={joining ? "Enrolling" : "Enroll in this subject"} disabled={joining} onPress={() => void join()} />
            <Text className="text-center text-[13px] text-muted-foreground">You will start at the level of your current grade.</Text>
          </View>
        )}

        <View className="mt-group">
          <SectionTitle title="Levels" />
          <LevelTrail current={enrollment ? currentNo : 0} selected={levelNo} onSelect={setSelected} size={36} />
          <View className="mt-item flex-row items-center justify-between gap-stack">
            <Text className="flex-1 text-[17px] font-bold text-foreground">{level?.title ?? levelName(levelNo)}</Text>
            {locked ? <Pill label="Locked" /> : levelProgress?.exam_passed ? <Pill tone="accent" label="Completed" /> : enrollment && levelNo === currentNo ? <Pill tone="primary" label="Current" /> : null}
          </View>
          {locked ? (
            <View className="mt-stack flex-row items-center gap-stack rounded-control bg-muted p-item">
              <Icon name="lock.fill" size={18} tone="mutedForeground" />
              <Text className="flex-1 text-[15px] text-foreground">
                Pass the {levelName(levelNo - 1)} final examination to unlock this level.
              </Text>
            </View>
          ) : enrollment && levelProgress ? (
            <View className="mt-stack gap-inline">
              <ProgressBar value={levelFraction(levelProgress)} label={`${level?.title ?? ""} completion`} />
              <Text className="text-[13px] text-muted-foreground">
                {levelProgress.lessons_done} of {levelProgress.lessons_total} lessons · {levelProgress.quizzes_passed} of {levelProgress.quizzes_total} quizzes
              </Text>
            </View>
          ) : null}
        </View>

        <View className="mt-inset gap-item">
          {modules.length === 0 ? <Text className="text-[15px] text-muted-foreground">Modules for this level are coming soon.</Text> : null}
          {modules.map((m) => (
            <Surface key={m.id} className="px-inset pt-item">
              <View className="flex-row items-center gap-stack">
                <Text className="flex-1 text-[17px] font-bold text-foreground">{m.title}</Text>
                {locked || !enrollment ? <Icon name="lock.fill" size={16} tone="mutedForeground" /> : null}
              </View>
              <Text className="pb-stack text-[15px] text-muted-foreground">{m.description}</Text>
              {!enrollment ? (
                <Text className="pb-item text-[13px] text-muted-foreground">Enroll to open the lessons of this module.</Text>
              ) : locked ? (
                <View className="pb-item" />
              ) : (
                lessonRows(m.id, true)
              )}
            </Surface>
          ))}
        </View>

        {exam && enrollment ? (
          <View className="mt-inset rounded-card bg-hero p-inset" style={{ boxShadow: c.shadow }}>
            <View className="flex-row items-center gap-stack">
              <Icon name="rosette" size={22} tone="heroForeground" />
              <Text className="flex-1 text-[17px] font-bold text-hero-foreground">{exam.title}</Text>
            </View>
            <Text className="mt-inline text-[15px] text-hero-muted">
              {exam.pass_score}% to pass · {exam.points_reward} points
              {levelProgress?.exam_best != null ? ` · Best score ${levelProgress.exam_best}%` : ""}
            </Text>
            {levelProgress?.exam_passed ? (
              <Text className="mt-stack text-[15px] font-semibold text-accent">
                Passed{levelNo < 4 ? `. ${levelName(levelNo + 1)} is unlocked.` : ". You completed this subject."}
              </Text>
            ) : locked ? (
              <Text className="mt-stack text-[15px] text-hero-muted">Unlocks with this level.</Text>
            ) : levelProgress?.exam_eligible ? (
              <AccentButton
                className="mt-item"
                label={levelProgress.exam_best != null ? "Retake final examination" : "Take final examination"}
                onPress={() => router.push({ pathname: "/exam/[id]", params: { id: exam.id } })}
              />
            ) : (
              <View className="mt-stack flex-row items-center gap-stack">
                <Icon name="lock.fill" size={16} tone="heroMuted" />
                <Text className="flex-1 text-[15px] text-hero-muted">
                  {blockers && (blockers.lessonsLeft > 0 || blockers.quizzesLeft > 0)
                    ? `Finish ${blockers.lessonsLeft} more ${blockers.lessonsLeft === 1 ? "lesson" : "lessons"} and pass ${blockers.quizzesLeft} more ${blockers.quizzesLeft === 1 ? "quiz" : "quizzes"} to open the examination.`
                    : "Complete every required lesson and quiz to open the examination."}
                </Text>
              </View>
            )}
            {overview.data.certificates.filter(cert => cert.level_id === levelProgress?.level_id).map(cert => <CertificateButton key={cert.level_id} certificate={cert} />)}
          </View>
        ) : null}

        {bonus.length > 0 ? (
          <View className="mt-group">
            <SectionTitle title="Bonus modules" />
            <View className="gap-item">
              {bonus.map((m) => {
                const open = Boolean(enrollment) && isBonusUnlocked(points, m.required_points);
                return (
                  <Surface key={m.id} className="px-inset pt-item">
                    <View className="flex-row items-center gap-stack">
                      <Text className="flex-1 text-[17px] font-bold text-foreground">{m.title}</Text>
                      {open ? <Pill tone="accent" label="Unlocked" /> : <Icon name="lock.fill" size={16} tone="mutedForeground" />}
                    </View>
                    <Text className="pb-stack text-[15px] text-muted-foreground">{m.description}</Text>
                    {open ? (
                      lessonRows(m.id, true)
                    ) : (
                      <View className="gap-inline pb-item">
                        <ProgressBar tone="accent" value={m.required_points === 0 ? 1 : points / m.required_points} label={`Points toward ${m.title}`} />
                        <Text className="text-[13px] text-muted-foreground">
                          Requires {m.required_points} points in {subject.name} · you have {points}
                        </Text>
                      </View>
                    )}
                  </Surface>
                );
              })}
            </View>
          </View>
        ) : null}

        <View className="mt-group">
          <SectionTitle title="Leaderboard" />
          {detail.leaderboard.length === 0 ? (
            <Text className="text-[15px] text-muted-foreground">Enroll and earn points to appear on the {subject.name} leaderboard.</Text>
          ) : (
            detail.leaderboard.map((r, i) => (
              <Row key={`${r.rank}-${r.full_name}-${i}`} last={i === detail.leaderboard.length - 1}>
                <View className={r.rank <= 3 ? "h-[32px] w-[32px] items-center justify-center rounded-full bg-accent" : "h-[32px] w-[32px] items-center justify-center rounded-full bg-muted"}>
                  <Text className={r.rank <= 3 ? "text-[15px] font-bold text-accent-foreground" : "text-[15px] font-bold text-muted-foreground"}>{r.rank}</Text>
                </View>
                <Text className={r.is_me ? "flex-1 text-[17px] font-bold text-primary" : "flex-1 text-[17px] text-foreground"}>
                  {r.full_name || "Student"}
                  {r.is_me ? " (you)" : ""}
                </Text>
                <Text className="text-[17px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {r.points} pts
                </Text>
              </Row>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
}
