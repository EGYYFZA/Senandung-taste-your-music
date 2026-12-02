"use client";
import { usePlayer } from "@/features/player/player-provider";
import { artistPreviewUrl } from "./artist-preview";
import type { Track } from "./types";

export function TrackPreviewButton({ track }: { track: Track }) {
  const { openPreview } = usePlayer();
  if (!artistPreviewUrl(track.youtubeId)) return null;
  return (
    <button
      type="button"
      className="track-preview"
      aria-label={`Dengar cuplikan ${track.title}`}
      onClick={() => openPreview(track)}
    >
      Cuplikan
    </button>
  );
}
