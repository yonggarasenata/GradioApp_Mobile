import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from "react-native";

import { TrendChart } from "@/components/charts";
import { AccentButton, ErrorState, Icon, LevelTrail, LoadingScreen, Row, SectionTitle, Surface, Thumb, useTabPadding } from "@/components/gradio";
import { SegmentedControl } from "@/components/native";
import { SubjectCard } from "@/components/SubjectCard";
import { Shelf } from "@/components/ui/Shelf";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth";
import { enroll, enrolledSubjects, refreshOverview, useOverview } from "@/lib/data";
import { readable } from "@/lib/layout";
import { formatDuration, levelName, overallPercent, studySeries, type ChartRange } from "@/lib/progress";
import { useThemeColors } from "@/lib/theme";

export default function Home() {
  const { profile } = useAuth();
  const { data, error, loading } = useOverview();
  const pad = useTabPadding();
  const c = useThemeColors();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const [range, setRange] = useState<ChartRange>("7");
  const [joining, setJoining] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshOverview();
    }, []),
  );

  const mine = useMemo(() => (data ? enrolledSubjects(data) : []), [data]);
  const series = useMemo(() => studySeries(data?.study ?? [], range, new Date()), [data, range]);

  if (!data) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: pad.paddingTop }}>
        {error ? <ErrorState message={error} onRetry={() => void refreshOverview()} /> : <LoadingScreen />}
      </View>
    );
  }

  const firstName = (profile?.full_name ?? "").trim().split(/\s+/)[0] || "there";
  const totalSeconds = data.study.reduce((sum, d) => sum + d.seconds, 0);
  const totalPoints = data.enrollments.reduce((sum, e) => sum + e.points, 0);
  const overall = overallPercent(mine.map((m) => m.percent));
  const resume = mine.find((m) => m.next) ?? mine[0];
  const discover = data.subjects.filter((s) => !data.enrollments.some((e) => e.subject_id === s.id)).slice(0, 3);
  const rangeMinutes = series.reduce((sum, p) => sum + p.minutes, 0);
  const tickEvery = series.length <= 7 ? 1 : Math.ceil(series.length / 5);
  const cardWidth = Math.min(300, width - 76);

  const join = async (id: string, name: string) => {
    setJoining(id);
    try {
      await enroll(id);
      toast.show({ message: `You are enrolled in ${name}` });
    } catch {
      toast.show({ message: "We could not enroll you. Try again." });
    } finally {
      setJoining(null);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, pad]}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void refreshOverview()} tintColor={c.primary} />}
    >
      <View className="px-margin">
        <Text className="text-[15px] text-muted-foreground">Welcome back</Text>
        <Text accessibilityRole="header" className="text-[34px] font-bold text-foreground" style={{ letterSpacing: -0.6, lineHeight: 41 }}>
          {firstName}
        </Text>
      </View>

      {resume ? (
        <View className="mx-margin mt-inset rounded-hero bg-hero p-margin" style={{ boxShadow: c.shadow }}>
          <Text className="text-[13px] font-semibold text-hero-muted">
            {resume.subject.name} · {levelName(resume.enrollment.current_level_no)}
          </Text>
          <Text className="mb-inset mt-inline text-[22px] font-bold text-hero-foreground">
            {resume.next ? resume.next.title : resume.current?.exam_eligible && !resume.current.exam_passed ? "Final examination is ready" : "Review your subject"}
          </Text>
          <LevelTrail current={resume.enrollment.current_level_no} onHero size={30} />
          <AccentButton
            className="mt-inset"
            label={resume.next ? "Continue Learning" : "Open subject"}
            onPress={() =>
              resume.next
                ? router.push({ pathname: "/lesson/[id]", params: { id: resume.next.id } })
                : router.push({ pathname: "/subject/[id]", params: { id: resume.subject.id } })
            }
          />
        </View>
      ) : (
        <Surface className="mx-margin mt-inset gap-item p-margin">
          <Text className="text-[22px] font-bold text-foreground">Choose your first subject</Text>
          <Text className="text-[15px] text-muted-foreground">Your lessons, points and progress will appear here once you enroll.</Text>
          <AccentButton label="Browse courses" onPress={() => router.push("/courses")} />
        </Surface>
      )}

      <View className="mx-margin mt-inset flex-row flex-wrap">
        {[
          { label: "Learning time", value: formatDuration(totalSeconds) },
          { label: "Points", value: totalPoints.toLocaleString("en-US") },
          { label: "Lessons completed", value: String(data.doneLessonIds.length) },
          { label: "Overall progress", value: `${overall}%` },
        ].map((stat, i) => (
          <View key={stat.label} className="w-1/2 py-stack" style={{ paddingRight: i % 2 === 0 ? 8 : 0 }}>
            <Text className="text-[28px] font-bold text-foreground" style={{ fontVariant: ["tabular-nums"], lineHeight: 34 }}>
              {stat.value}
            </Text>
            <Text className="text-[13px] text-muted-foreground">{stat.label}</Text>
          </View>
        ))}
      </View>

      <View className="mt-group px-margin">
        <SectionTitle title="Daily learning time" />
        <SegmentedControl<ChartRange>
          options={[
            { label: "7 days", value: "7" },
            { label: "30 days", value: "30" },
            { label: "All time", value: "all" },
          ]}
          value={range}
          onChange={setRange}
        />
        <Surface className="mt-item p-inset">
          <TrendChart
            data={series.map((p, i) => ({
              x: p.date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }),
              y: p.minutes,
              ...(i % tickEvery === 0
                ? { tick: p.date.toLocaleDateString("en-US", series.length <= 7 ? { weekday: "short" } : { month: "short", day: "numeric" }) }
                : {}),
            }))}
            color={c.olive}
            unit="min"
            unitSpoken="minutes"
            label="Today"
            area
            partial
            height={150}
            summary={
              rangeMinutes > 0
                ? `You studied ${formatDuration(rangeMinutes * 60)} ${range === "all" ? "in total" : `in the last ${range} days`}.`
                : "Open a lesson and your learning time will show here."
            }
            accessibilityLabel="Minutes of learning each day"
          />
        </Surface>
      </View>

      {mine.length > 0 ? (
        <View className="mt-group">
          <View className="px-margin">
            <SectionTitle title="My subjects" />
          </View>
          <Shelf
            data={mine}
            keyExtractor={(m) => m.subject.id}
            itemWidth={cardWidth}
            accessibilityLabel="My subjects"
            renderItem={(m) => <SubjectCard state={m} width={cardWidth} />}
          />
        </View>
      ) : null}

      {discover.length > 0 ? (
        <View className="mt-group px-margin">
          <SectionTitle title="Discover more" action={{ label: "All courses", onPress: () => router.push("/courses") }} />
          {discover.map((s, i) => (
            <Row key={s.id} last={i === discover.length - 1}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${s.name}`}
                onPress={() => router.push({ pathname: "/subject/[id]", params: { id: s.id } })}
                className="flex-1 flex-row items-center gap-item active:opacity-70"
              >
                <Thumb uri={s.thumbnail_url} label={s.name} className="h-[56px] w-[76px] rounded-control" />
                <View className="flex-1">
                  <Text className="text-[17px] font-semibold text-foreground">{s.name}</Text>
                  <Text numberOfLines={1} className="text-[15px] text-muted-foreground">
                    {s.description}
                  </Text>
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Enroll in ${s.name}`}
                disabled={joining === s.id}
                onPress={() => void join(s.id, s.name)}
                className="min-h-[44px] flex-row items-center gap-inline rounded-control bg-primary/15 px-item active:opacity-80"
              >
                <Icon name="plus" size={16} tone="primary" />
                <Text className="text-[15px] font-semibold text-primary">{joining === s.id ? "Enrolling" : "Enroll"}</Text>
              </Pressable>
            </Row>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}
