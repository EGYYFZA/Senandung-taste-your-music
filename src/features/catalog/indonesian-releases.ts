import releases from "../../../data/indonesian-releases.json";
import type { MusicCollection, Track } from "./types";

const entries = releases.flatMap((release) =>
  release.tracks.map((row) => {
    const number = Number.parseInt(row.file, 10);
    const providerId = `${release.code}-${number}`;
    const track: Track = {
      id: `yesnowave:${providerId}`,
      provider: "yesnowave",
      providerId,
      artist: release.artist,
      title: row.title,
      durationSeconds: row.seconds,
      albumId: release.code,
      mood: release.album,
      tone: "sage",
      lyricVideo: false,
      sourceUrl: `https://yesnowave.com/releases/${release.code}/`,
      artworkUrl: release.cover,
      licenseUrl: release.license,
    };
    return {
      track,
      number,
      audio: `https://archive.org/download/${release.code}/${encodeURIComponent(row.file)}`,
    };
  }),
);

export const indonesianAlbums: MusicCollection[] = releases
  .toSorted((a, b) => b.released.localeCompare(a.released))
  .map((release) => ({
    id: release.code,
    title: release.album,
    description: release.artist,
    artworkUrl: release.cover,
    mood: release.released.slice(0, 4),
    tone: "sage",
    trackIds: entries
      .filter(({ track }) => track.albumId === release.code)
      .map(({ track }) => track.id),
  }));

const discoveryTracks = entries.toSorted((a, b) => a.number - b.number).map(({ track }) => track);

export function searchIndonesianTracks(query: string) {
  const term = query.trim().toLocaleLowerCase("id");
  if (!term) return discoveryTracks;
  const words = term.split(/\s+/);
  return entries
    .map(({ track }) => track)
    .filter((t) =>
      words.every((w) => [t.artist, t.title, t.mood].join(" ").toLocaleLowerCase("id").includes(w)),
    );
}
export function labelStream(id: string) {
  return entries.find(({ track }) => track.providerId === id)?.audio;
}
