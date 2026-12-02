import paths from "../../../data/artist-previews.json";

const previews: Readonly<Record<string, string>> = paths;

export function artistPreviewUrl(videoId?: string) {
  return videoId && Object.hasOwn(previews, videoId)
    ? `https://embed.music.apple.com${previews[videoId]}`
    : null;
}
