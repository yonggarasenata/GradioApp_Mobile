import { Image } from "expo-image";
import { SymbolView, type SFSymbol } from "expo-symbols";
import type { ReactNode } from "react";
import { Platform, Pressable, View, type ViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { LEVEL_MARKS, LEVEL_NAMES } from "@/lib/progress";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors, type ThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Tone = keyof Pick<ThemeColors, "foreground" | "mutedForeground" | "primary" | "accent" | "olive" | "destructive" | "heroForeground" | "heroMuted" | "primaryForeground" | "accentForeground">;

export function Icon({ name, size = 20, tone = "foreground" }: { name: SFSymbol; size?: number; tone?: Tone }) {
  const c = useThemeColors();
  return <SymbolView {...symbolProps(name)} size={size} tintColor={c[tone]} />;
}

/** Padding for a tab's scroll content: the status bar on Android and in Quick view, and room for the floating tab bar. */
export function useTabPadding() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return {
    paddingTop: Platform.OS === "ios" ? 8 : insets.top + 12,
    paddingBottom: clearance + 32,
  };
}

export function Surface({ className, style, ...props }: ViewProps) {
  const c = useThemeColors();
  return <View className={cn("rounded-card bg-card", className)} style={[{ boxShadow: c.shadow }, style]} {...props} />;
}

export function SectionTitle({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="mb-item flex-row items-center justify-between">
      <Text accessibilityRole="header" className="flex-1 text-[22px] font-bold text-foreground">
        {title}
      </Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} hitSlop={12} className="min-h-[44px] justify-center active:opacity-70">
          <Text className="text-[15px] font-semibold text-primary">{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Thumb({ uri, label, className }: { uri: string | null | undefined; label: string; className?: string }) {
  return (
    <View className={cn("items-center justify-center overflow-hidden bg-muted", className)}>
      {uri ? (
        <Image source={{ uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={150} accessibilityLabel={label} />
      ) : (
        <Icon name="book" size={28} tone="mutedForeground" />
      )}
    </View>
  );
}

export function ProgressBar({ value, tone = "primary", label }: { value: number; tone?: "primary" | "accent"; label?: string }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      className="h-[6px] overflow-hidden rounded-full bg-muted"
    >
      <View className={cn("h-full rounded-full", tone === "accent" ? "bg-accent" : "bg-primary")} style={{ width: `${pct * 100}%` }} />
    </View>
  );
}

/**
 * Gradio's signature: the four stamped levels (10, 11, 12, U) joined by a line. Passed levels are stamped in yellow,
 * the current level in green, later levels stay blank until their examination is passed.
 */
export function LevelTrail({
  current,
  selected,
  onSelect,
  onHero,
  size = 32,
}: {
  current: number;
  selected?: number;
  onSelect?: (levelNo: number) => void;
  onHero?: boolean;
  size?: number;
}) {
  return (
    <View className="flex-row items-center" accessibilityLabel={`Current level: ${LEVEL_NAMES[current - 1] ?? ""}`}>
      {LEVEL_MARKS.map((mark, i) => {
        const no = i + 1;
        const done = no < current;
        const isCurrent = no === current;
        const stamp = (
          <View
            className={cn(
              "items-center justify-center rounded-full",
              done && "bg-accent",
              isCurrent && (onHero ? "bg-hero-foreground" : "bg-primary"),
              !done && !isCurrent && (onHero ? "border border-hero-muted/50" : "bg-muted"),
              selected === no && !onHero && "border-2 border-foreground",
            )}
            style={{ width: size, height: size }}
          >
            <Text
              className={cn(
                "font-bold",
                done && "text-accent-foreground",
                isCurrent && (onHero ? "text-hero" : "text-primary-foreground"),
                !done && !isCurrent && (onHero ? "text-hero-muted" : "text-muted-foreground"),
              )}
              style={{ fontSize: size * 0.4 }}
            >
              {mark}
            </Text>
          </View>
        );
        return (
          <View key={mark} className={cn("flex-row items-center", i < 3 && "flex-1")}>
            {onSelect ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={LEVEL_NAMES[i]}
                accessibilityState={{ selected: selected === no }}
                onPress={() => onSelect(no)}
                className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-70"
              >
                {stamp}
              </Pressable>
            ) : (
              stamp
            )}
            {i < 3 ? (
              <View className={cn("mx-inline h-[2px] flex-1 rounded-full", done ? "bg-accent" : onHero ? "bg-hero-muted/40" : "bg-muted")} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export function AccentButton({ label, onPress, disabled, className }: { label: string; onPress: () => void; disabled?: boolean; className?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      className={cn("min-h-[52px] items-center justify-center rounded-control bg-accent px-4 active:opacity-80", disabled && "opacity-50", className)}
    >
      <Text className="text-[17px] font-semibold text-accent-foreground">{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, tone = "muted" }: { label: string; tone?: "muted" | "accent" | "primary" }) {
  return (
    <View className={cn("self-start rounded-full px-[10px] py-[3px]", tone === "accent" ? "bg-accent" : tone === "primary" ? "bg-primary/15" : "bg-muted")}>
      <Text className={cn("text-[13px] font-semibold", tone === "accent" ? "text-accent-foreground" : tone === "primary" ? "text-primary" : "text-muted-foreground")}>
        {label}
      </Text>
    </View>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <View className={cn("rounded-card bg-muted", className)} />;
}

export function LoadingScreen() {
  return (
    <View className="gap-inset px-margin pt-margin" accessibilityLabel="Loading">
      <SkeletonBlock className="h-[150px]" />
      <SkeletonBlock className="h-[96px]" />
      <SkeletonBlock className="h-[180px]" />
      <SkeletonBlock className="h-[120px]" />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View className="items-center gap-item px-margin py-pause">
      <Icon name="exclamationmark.triangle" size={28} tone="mutedForeground" />
      <Text className="text-center text-[17px] text-foreground">{message}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} className="min-h-[44px] justify-center rounded-control bg-primary/15 px-inset active:opacity-80">
        <Text className="text-[17px] font-semibold text-primary">Retry</Text>
      </Pressable>
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={cn("min-h-[44px] items-center justify-center rounded-full px-4 active:opacity-80", selected ? "bg-primary" : "bg-muted")}
    >
      <Text className={cn("text-[15px] font-semibold", selected ? "text-primary-foreground" : "text-foreground")}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, onPress, last, label }: { children: ReactNode; onPress?: () => void; last?: boolean; label?: string }) {
  const body = <View className="min-h-[56px] flex-row items-center gap-item py-item">{children}</View>;
  return (
    <View>
      {onPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="active:opacity-70">
          {body}
        </Pressable>
      ) : (
        body
      )}
      {last ? null : <View className="h-hairline bg-border" />}
    </View>
  );
}
