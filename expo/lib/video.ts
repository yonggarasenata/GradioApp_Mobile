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

/** YouTube refuses to play a video that does not say which app is showing it, so the player sits inside a page that carries the app's address. */
export const EMBED_ORIGIN = "https://app.gradiolearninghub.ntb7wv";

/** The page the phone loads to show an embedded player. */
export function embedPage(embedUrl: string): string {
  const src = embedUrl.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe{display:block;width:100%;height:100%;border:0}</style></head><body><iframe src="${src}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></body></html>`;
}
