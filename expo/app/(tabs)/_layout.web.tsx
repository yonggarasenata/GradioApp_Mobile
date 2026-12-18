import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { LoadingScreen } from "@/components/gradio";
import { useAuth } from "@/lib/auth";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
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
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.primary }} tabBar={(props) => <FloatingTabBar {...props} />}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.web }} tintColor={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
