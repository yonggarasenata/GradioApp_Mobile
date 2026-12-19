import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, { FadeOut } from "react-native-reanimated";

import { useAuth } from "@/lib/auth";

/** How long the logo stays up at least, so it never flashes by. */
const MIN_VISIBLE_MS = 1400;

/** The Gradio logo over the whole screen while the app starts, then it fades into the first screen. */
export function LaunchScreen() {
  const { ready } = useAuth();
  const [held, setHeld] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setHeld(false), MIN_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, []);

  if (ready && !held) return null;

  return (
    <Animated.View
      testID="launch-screen"
      accessibilityLabel="Gradio is loading"
      exiting={FadeOut.duration(280)}
      // The logo artwork sits on this off-white in both light and dark appearance.
      className="items-center justify-center bg-[#fefffe] dark:bg-[#fefffe]"
      style={[StyleSheet.absoluteFill, { zIndex: 100 }]}
    >
      <Image
        source={require("../assets/logo.png")}
        contentFit="contain"
        accessibilityLabel="Gradio"
        style={{ width: 220, height: 287 }}
      />
    </Animated.View>
  );
}
