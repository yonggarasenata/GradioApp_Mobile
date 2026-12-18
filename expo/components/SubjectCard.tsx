import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { AccentButton, LevelTrail, ProgressBar, Surface, Thumb } from "@/components/gradio";
import { Text } from "@/components/ui/Text";
import type { SubjectState } from "@/lib/data";
import { levelName } from "@/lib/progress";

/** An enrolled subject: thumbnail, description, the level trail, completion, points and the way back in. */
export function SubjectCard({ state, width }: { state: SubjectState; width?: number }) {
  const { subject, enrollment, percent, next } = state;
  const open = () => router.push({ pathname: "/subject/[id]", params: { id: subject.id } });
  return (
    <Surface style={width ? { width } : undefined} className="overflow-hidden">
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${subject.name}`} onPress={open} className="active:opacity-80">
        <Thumb uri={subject.thumbnail_url} label={subject.name} className="h-[132px] w-full" />
        <View className="gap-stack px-inset pt-item">
          <View className="flex-row items-baseline justify-between gap-stack">
            <Text className="flex-1 text-[17px] font-bold text-foreground">{subject.name}</Text>
            <Text className="text-[15px] font-semibold text-olive" style={{ fontVariant: ["tabular-nums"] }}>
              {enrollment.points} pts
            </Text>
          </View>
          <Text numberOfLines={2} className="text-[15px] text-muted-foreground">
            {subject.description}
          </Text>
          <LevelTrail current={enrollment.current_level_no} size={28} />
          <View className="flex-row items-baseline justify-between">
            <Text className="text-[13px] font-semibold text-foreground">{levelName(enrollment.current_level_no)}</Text>
            <Text className="text-[13px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {percent}% complete
            </Text>
          </View>
          <ProgressBar value={percent / 100} label={`${subject.name} completion`} />
        </View>
      </Pressable>
      <View className="p-inset">
        <AccentButton
          label="Continue Learning"
          onPress={() => (next ? router.push({ pathname: "/lesson/[id]", params: { id: next.id } }) : open())}
        />
      </View>
    </Surface>
  );
}
