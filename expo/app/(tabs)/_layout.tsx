import { Redirect } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { View } from "react-native";

import { LoadingScreen } from "@/components/gradio";
import { usePlatformTabsOptions } from "@/components/native";
import { useAuth } from "@/lib/auth";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  const platformTabs = usePlatformTabsOptions();
  const colors = useThemeColors();
  const { ready, session } = useAuth();
  if (!ready) {
    return (
      <View className="flex-1 bg-background pt-hero">
        <LoadingScreen />
      </View>
    );
  }
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <NativeTabs {...platformTabs} tintColor={colors.primary} indicatorColor={colors.secondary} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
