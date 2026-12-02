import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Artwork } from "@/components/ui/artwork";
import { SaveArtistPlaylist } from "@/features/library/save-artist-playlist";
import { PlayButton } from "./play-button";
import { TrackList } from "./track-list";
import type { MusicCollection, Track } from "./types";

export function CollectionDetail({
  collection,
  tracks,
  albums,
  kind,
}: {
  collection: MusicCollection;
  tracks: Track[];
  albums: MusicCollection[];
  kind: "playlist" | "album";
}) {
  const recording = tracks[0]?.provider === "yesnowave" ? tracks[0] : undefined;
  return (
    <>
      <Link
        className="back-link"
        href={kind === "playlist" ? "/library" : recording ? "/" : "/search"}
      >
        <ArrowLeft size={17} aria-hidden="true" />
        Jelajahi koleksi
      </Link>
      <section className="collection-hero">
        <Artwork tone={collection.tone} title={collection.title} imageUrl={collection.artworkUrl} />
        <div className="collection-copy">
          <p className="eyebrow">{kind === "playlist" ? "KOLEKSI ARTIS" : "ALBUM"}</p>
          <h1>{collection.title}</h1>
          <p>{collection.description}</p>
          <div className="collection-byline">
            <strong>{recording ? collection.mood : "Senandung"}</strong>
            <span>· {tracks.length} lagu</span>
            {recording ? (
              <a href={recording.sourceUrl}>· Yes No Wave Music</a>
            ) : (
              <span>· Sumber YouTube</span>
            )}
          </div>
        </div>
      </section>
      <div className="collection-actions">
        <PlayButton tracks={tracks} label={`Putar ${collection.title}`} />
        {kind === "playlist" && <SaveArtistPlaylist name={collection.title} tracks={tracks} />}
      </div>
      {recording ? (
        <a className="text-link" href={recording.licenseUrl}>
          Lisensi rilis
        </a>
      ) : (
        <p className="preview-note">
          Video diputar melalui YouTube. Lirik tersedia pada video lirik; CC mengikuti ketersediaan
          sumber.
        </p>
      )}
      <TrackList tracks={tracks} albums={albums} />
    </>
  );
}
