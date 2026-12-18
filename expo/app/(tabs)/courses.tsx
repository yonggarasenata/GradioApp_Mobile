import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";

import { Chip, ErrorState, LoadingScreen, Pill, Thumb, useTabPadding } from "@/components/gradio";
import { SegmentedControl } from "@/components/native";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { enroll, refreshOverview, useOverview, type Subject } from "@/lib/data";
import { readable } from "@/lib/layout";
import { levelName } from "@/lib/progress";

type Filter = "all" | "enrolled" | "available";

export default function Courses() {
  const { data, error } = useOverview();
  const pad = useTabPadding();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState("All");
  const [joining, setJoining] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshOverview();
    }, []),
  );

  const categories = useMemo(() => ["All", ...Array.from(new Set((data?.subjects ?? []).map((s) => s.category)))], [data]);
  const levelBySubject = useMemo(() => new Map((data?.enrollments ?? []).map((e) => [e.subject_id, e.current_level_no])), [data]);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.subjects ?? []).filter((s) => {
      const enrolled = levelBySubject.has(s.id);
      if (filter === "enrolled" && !enrolled) return false;
      if (filter === "available" && enrolled) return false;
      if (category !== "All" && s.category !== category) return false;
      return !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
    });
  }, [data, query, filter, category, levelBySubject]);

  if (!data) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: pad.paddingTop }}>
        {error ? <ErrorState message={error} onRetry={() => void refreshOverview()} /> : <LoadingScreen />}
      </View>
    );
  }

  const join = async (s: Subject) => {
    setJoining(s.id);
    try {
      await enroll(s.id);
      toast.show({ message: `You are enrolled in ${s.name}` });
    } catch {
      toast.show({ message: "We could not enroll you. Try again." });
    } finally {
      setJoining(null);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <FlatList
        data={list}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, pad]}
        ListHeaderComponent={
          <View className="gap-item pb-item">
            <Text accessibilityRole="header" className="px-margin text-[34px] font-bold text-foreground" style={{ letterSpacing: -0.6, lineHeight: 41 }}>
              Courses
            </Text>
            <View className="px-margin">
              <Input
                accessibilityLabel="Search subjects"
                value={query}
                onChangeText={setQuery}
                placeholder="Search subjects"
                autoCorrect={false}
                returnKeyType="search"
                clearButtonMode="while-editing"
              />
            </View>
            <View className="px-margin">
              <SegmentedControl<Filter>
                options={[
                  { label: "All", value: "all" },
                  { label: "Enrolled", value: "enrolled" },
                  { label: "Available", value: "available" },
                ]}
                value={filter}
                onChange={setFilter}
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
              {categories.map((cat) => (
                <Chip key={cat} label={cat} selected={category === cat} onPress={() => setCategory(cat)} />
              ))}
            </ScrollView>
          </View>
        }
        ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
        ListEmptyComponent={
          <View className="items-center gap-stack px-margin py-pause">
            <Text className="text-center text-[17px] font-semibold text-foreground">No subjects match</Text>
            <Text className="text-center text-[15px] text-muted-foreground">Try another search or clear the filters.</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setQuery("");
                setFilter("all");
                setCategory("All");
              }}
              className="min-h-[44px] justify-center rounded-control bg-primary/15 px-inset active:opacity-80"
            >
              <Text className="text-[17px] font-semibold text-primary">Clear filters</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item: s }) => {
          const level = levelBySubject.get(s.id);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${s.name}`}
              onPress={() => router.push({ pathname: "/subject/[id]", params: { id: s.id } })}
              className="flex-row gap-item px-margin py-item active:bg-secondary"
            >
              <Thumb uri={s.thumbnail_url} label={s.name} className="h-[84px] w-[112px] rounded-control" />
              <View className="flex-1 gap-inline">
                <Text className="text-[17px] font-bold text-foreground">{s.name}</Text>
                <Text numberOfLines={2} className="text-[15px] text-muted-foreground">
                  {s.description}
                </Text>
                <Text className="text-[13px] text-muted-foreground">4 levels · Grade 10 to University</Text>
                <View className="mt-inline flex-row items-center justify-between">
                  {level ? <Pill tone="primary" label={`Enrolled · ${levelName(level)}`} /> : <Pill label="Not enrolled" />}
                  {level ? null : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Enroll in ${s.name}`}
                      disabled={joining === s.id}
                      onPress={() => void join(s)}
                      className="min-h-[44px] justify-center rounded-control bg-accent px-inset active:opacity-80"
                    >
                      <Text className="text-[15px] font-semibold text-accent-foreground">{joining === s.id ? "Enrolling" : "Enroll"}</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </KeyboardAvoidingView>
  );
}
