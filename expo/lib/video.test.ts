import { expect, test } from "bun:test";

import { embedPage, toEmbedUrl } from "./video";

test("video links from YouTube and Vimeo become embeddable players, files stay files", () => {
  expect(toEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0");
  expect(toEmbedUrl("https://youtu.be/dQw4w9WgXcQ?t=10")).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0");
  expect(toEmbedUrl("https://vimeo.com/76979871")).toBe("https://player.vimeo.com/video/76979871");
  expect(toEmbedUrl("https://example.com/lesson.mp4")).toBeNull();
});

test("the phone's player page tells YouTube who is showing the video, and reads share links", () => {
  expect(toEmbedUrl("https://youtu.be/mbsAtyoNIpU?si=8-H4JYeAwujafC4w")).toBe("https://www.youtube.com/embed/mbsAtyoNIpU?playsinline=1&rel=0");
  const page = embedPage("https://www.youtube.com/embed/mbsAtyoNIpU?playsinline=1&rel=0");
  expect(page).toContain('src="https://www.youtube.com/embed/mbsAtyoNIpU?playsinline=1&amp;rel=0"');
  expect(page).toContain('referrerpolicy="strict-origin-when-cross-origin"');
});
