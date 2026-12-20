import { View } from "react-native";

import { toEmbedUrl } from "@/lib/video";

import { Icon } from "./gradio";
import { Text } from "./ui/Text";

export type VideoPlayerProps = { url: string; title: string };

export function VideoFallback({ message }: { url: string; message: string }) {
  return (
    <View className="flex-1 items-center justify-center gap-item bg-hero px-margin">
      <Icon name="play.circle" size={36} tone="heroForeground" />
      <Text className="text-center text-[15px] text-hero-foreground">{message}</Text>
    </View>
  );
}

export function VideoPlayer({ url, title }: VideoPlayerProps) {
  const embed = url ? toEmbedUrl(url) : null;
  const fill = { width: "100%", height: "100%", border: 0, display: "block" } as const;
  return (
    <View className="overflow-hidden bg-hero" style={{ aspectRatio: 16 / 9, width: "100%" }}>
      {!url ? (
        <VideoFallback url="" message="This lesson has no video yet." />
      ) : embed ? (
        <iframe src={embed} title={title} style={fill} referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      ) : (
        <video src={url} controls playsInline aria-label={title} style={{ ...fill, objectFit: "contain" }} />
      )}
    </View>
  );
}
