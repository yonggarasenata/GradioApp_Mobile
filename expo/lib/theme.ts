import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// Gradio's idea: a field guide you climb, one stamped level at a time. Military green boards, olive cloth, warm yellow foil.
export const palette = {
  light: {
    background: "#f6f7f4",
    foreground: "#1a2014",
    card: "#ffffff",
    cardForeground: "#1a2014",
    primary: "#3f4a22",
    primaryForeground: "#ffffff",
    secondary: "#e9ece3",
    secondaryForeground: "#1a2014",
    muted: "#eceee8",
    mutedForeground: "#5b6350",
    destructive: "#b3261e",
    destructiveForeground: "#ffffff",
    border: "#e1e4db",
    input: "#eceee8",
    olive: "#6e7b3c",
    accent: "#e8b33a",
    accentForeground: "#2a2408",
    hero: "#3f4a22",
    heroForeground: "#ffffff",
    heroMuted: "#d6ddbe",
    shadow: "0 1px 2px rgba(26,32,20,0.05), 0 8px 20px rgba(26,32,20,0.06)",
  },
  dark: {
    background: "#10140c",
    foreground: "#f1f4ea",
    card: "#1a2013",
    cardForeground: "#f1f4ea",
    primary: "#a9b86b",
    primaryForeground: "#141a0a",
    secondary: "#252c1b",
    secondaryForeground: "#f1f4ea",
    muted: "#252c1b",
    mutedForeground: "#a3ab94",
    destructive: "#ff6b5e",
    destructiveForeground: "#1a0a08",
    border: "#2d3522",
    input: "#252c1b",
    olive: "#8e9c55",
    accent: "#f0c454",
    accentForeground: "#231c05",
    hero: "#2c3618",
    heroForeground: "#f1f4ea",
    heroMuted: "#bec7a5",
    shadow: "0 0 0 1px rgba(255,255,255,0.06)",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
