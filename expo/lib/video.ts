/** A page that plays the video inside a frame (YouTube, Vimeo), or null when the link is a plain video file. */
export function toEmbedUrl(url: string): string | null {
  const trimmed = url.trim();
  const youtube =
    /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/|youtube\.com\/live\/)([A-Za-z0-9_-]{6,})/.exec(trimmed);
  if (youtube) return `https://www.youtube.com/embed/${youtube[1]}?playsinline=1&rel=0`;
  const vimeo = /vimeo\.com\/(?:video\/)?(\d+)/.exec(trimmed);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}
