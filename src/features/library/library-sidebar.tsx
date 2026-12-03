"use client";
import { ListMusic } from "lucide-react";
import Link from "next/link";
import { useLibrary } from "./use-library";

export function LibrarySidebar() {
  const { library, error } = useLibrary();
  return (
    <>
      <Link className="button button--secondary" href="/library#create-playlist">
        + Buat playlist
      </Link>
      <p className="nav-caption">PLAYLIST KAMU</p>
      {error ? (
        <p className="preview-note">Koleksi belum dapat dibaca.</p>
      ) : library.playlists.length ? (
        library.playlists.map((playlist) => (
          <Link
            className="sidebar-playlist"
            key={playlist.id}
            href={`/library#playlist-${playlist.id}`}
          >
            <span className="playlist-icon" aria-hidden="true">
              <ListMusic size={24} />
            </span>
            <span>
              {playlist.name}
              <small>{playlist.trackIds.length} lagu</small>
            </span>
          </Link>
        ))
      ) : (
        <p className="preview-note">Playlist buatanmu akan tampil di sini.</p>
      )}
    </>
  );
}
