import { requireOptionalNativeModule } from "expo";
import { Linking, Pressable, TurboModuleRegistry, View } from "react-native";

import { Icon } from "@/components/gradio";
import { Text } from "@/components/ui/Text";
import { EMBED_ORIGIN, embedPage, toEmbedUrl } from "@/lib/video";

export type VideoPlayerProps = { url: string; title: string };

// Both players are native modules; a build made before they were added does not have them, so they load behind a check.
const videoModule: typeof import("expo-video") | null = requireOptionalNativeModule("ExpoVideo") ? require("expo-video") : null;
const webViewModule: typeof import("react-native-webview") | null = TurboModuleRegistry.get("RNCWebViewModule")
  ? require("react-native-webview")
  : null;

function FilePlayer({ mod, url }: { mod: typeof import("expo-video"); url: string }) {
  const player = mod.useVideoPlayer(url);
  return <mod.VideoView player={player} style={{ width: "100%", height: "100%" }} nativeControls contentFit="contain" />;
}

export function VideoFallback({ url, message }: { url: string; message: string }) {
  return (
    <View className="flex-1 items-center justify-center gap-item bg-hero px-margin">
      <Icon name="play.circle" size={36} tone="heroForeground" />
      <Text className="text-center text-[15px] text-hero-foreground">{message}</Text>
      {url ? (
        <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(url)} className="min-h-[44px] justify-center rounded-control bg-accent px-inset active:opacity-80">
          <Text className="text-[15px] font-semibold text-accent-foreground">Open video</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function VideoPlayer({ url, title }: VideoPlayerProps) {
  const embed = url ? toEmbedUrl(url) : null;
  let body;
  if (!url) body = <VideoFallback url="" message="This lesson has no video yet." />;
  else if (embed) {
    body = webViewModule ? (
      <webViewModule.WebView
        source={{ html: embedPage(embed), baseUrl: EMBED_ORIGIN }}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        // A tap on "Watch on YouTube" leaves the player, so it opens outside the app instead of inside the small frame.
        onShouldStartLoadWithRequest={(request) => {
          if (request.isTopFrame === false || request.url.startsWith(EMBED_ORIGIN) || request.url.startsWith("about:")) return true;
          void Linking.openURL(request.url);
          return false;
        }}
        style={{ flex: 1 }}
      />
    ) : (
      <VideoFallback url={url} message="Update the app to play this video here, or open it in your browser." />
    );
  } else {
    body = videoModule ? (
      <FilePlayer mod={videoModule} url={url} />
    ) : (
      <VideoFallback url={url} message="Update the app to play this video here, or open it in your browser." />
    );
  }
  return (
    <View className="overflow-hidden bg-hero" style={{ aspectRatio: 16 / 9, width: "100%" }} accessibilityLabel={`Video: ${title}`}>
      {body}
    </View>
  );
}
