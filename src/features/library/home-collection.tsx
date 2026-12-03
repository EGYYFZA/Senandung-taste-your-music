"use client";

import Link from "next/link";
import { useState } from "react";
import { Artwork } from "@/components/ui/artwork";
import { PlayButton } from "@/features/catalog/play-button";
import { TrackList } from "@/features/catalog/track-list";
import type { MusicCollection, Track } from "@/features/catalog/types";
import annual from "../../../data/indonesia-year-end.json";
import { useLibrary } from "./use-library";

const ranks = new Map(annual.tracks.map((t) => [t.trackId, t.rank]));

export function HomeCollection({
  tracks,
  playlists,
}: {
  tracks: Track[];
  playlists: MusicCollection[];
}) {
  const { library, error } = useLibrary();
  const [selection, setSelection] = useState("");
  const [expanded, setExpanded] = useState("");
  const saved = library.tracks ?? [];
  const trackById = new Map([...saved, ...tracks].map((track) => [track.id, track]));
  const personal = library.playlists.map((p) => ({
    id: p.id,
    title: p.name,
    trackIds: p.trackIds,
    href: `/library#playlist-${p.id}`,
  }));
  if (library.likes.length)
    personal.push({
      id: "likes",
      title: "Lagu yang disukai",
      trackIds: library.likes,
      href: "/library#liked-heading",
    });
  if (saved.length)
    personal.push({
      id: "saved",
      title: "Lagu tersimpan",
      trackIds: saved.map((t) => t.id),
      href: "/library#saved-heading",
    });
  const year = {
    id: "annual",
    title: `Favorit Indonesia ${annual.year}`,
    trackIds: annual.tracks.map((t) => t.trackId),
    href: "/library",
  };
  const choices = [...personal, year, ...playlists];
  const current =
    choices.find((p) => p.id === selection) ??
    personal.find((p) => p.trackIds.some((id) => trackById.has(id))) ??
    year;
  const queue = current.trackIds.flatMap((id) => trackById.get(id) ?? []);
  const first = queue[0];
  const isAnnual = current.id === year.id;
  return (
    <section aria-labelledby="home-collection">
      <div className="release-hero">
        <div className="hero-sleeve">
          <Artwork
            title={current.title}
            tone={first?.tone ?? "sage"}
            imageUrl={first?.artworkUrl}
          />
        </div>
        <div className="hero-info">
          <label className="hero-kicker" htmlFor="home-playlist">
            Playlist beranda
          </label>
          <select
            id="home-playlist"
            value={current.id}
            onChange={(e) => {
              setSelection(e.target.value);
              setExpanded("");
            }}
          >
            {personal.length > 0 && (
              <optgroup label="Koleksi kamu">
                {personal.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.title}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Pilihan tahunan">
              <option value={year.id}>{year.title}</option>
            </optgroup>
            <optgroup label="Koleksi artis">
              {playlists.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.title}
                </option>
              ))}
            </optgroup>
          </select>
          <h1 id="home-collection">{current.title}</h1>
          <p>
            {queue.length} lagu
            {isAnnual && (
              <>
                {" "}
                dari koleksi Senandung dalam urutan{" "}
                <a className="text-link" href={annual.sourceUrl} target="_blank" rel="noreferrer">
                  Top Songs of {annual.year}: Indonesia · Apple Music
                </a>
              </>
            )}
          </p>
          <div className="hero-actions">
            {first && <PlayButton tracks={queue} label="Putar playlist" />}
            <Link
              className="text-link"
              href={"href" in current ? current.href : `/playlist/${current.id}`}
            >
              Buka koleksi
            </Link>
          </div>
        </div>
      </div>
      {error && <p role="status">Koleksi perangkat belum dapat dibaca.</p>}
      {first ? (
        <TrackList
          tracks={queue}
          ranks={isAnnual ? ranks : undefined}
          visibleCount={expanded === current.id ? undefined : 5}
        />
      ) : (
        <p>Belum ada lagu yang bisa diputar di playlist ini.</p>
      )}
      {queue.length > 5 && (
        <button
          className="button button--secondary"
          type="button"
          aria-expanded={expanded === current.id}
          onClick={() => setExpanded(expanded === current.id ? "" : current.id)}
        >
          {expanded === current.id ? "Tampilkan lebih sedikit" : `Lihat semua ${queue.length} lagu`}
        </button>
      )}
    </section>
  );
}
