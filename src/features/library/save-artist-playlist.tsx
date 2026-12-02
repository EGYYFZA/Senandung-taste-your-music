"use client";
import { useState } from "react";
import type { Track } from "@/features/catalog/types";
import { readLibrary, withSavedTrack, writeLibrary } from "./library-storage";

export function SaveArtistPlaylist({ name, tracks }: { name: string; tracks: Track[] }) {
  const [notice, setNotice] = useState("");
  function save() {
    try {
      let library = readLibrary(localStorage);
      const existing = library.playlists.find((p) => p.name.toLowerCase() === name.toLowerCase());
      const id = existing?.id ?? crypto.randomUUID();
      if (!existing) library.playlists.push({ id, name, trackIds: [] });
      for (const track of tracks) {
        const saved = library.tracks?.find((item) => item.id === track.id);
        library = withSavedTrack(library, saved ?? track, id);
      }
      writeLibrary(localStorage, library);
      setNotice(`Semua ${tracks.length} lagu ada di playlist ${name}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Playlist belum tersimpan.");
    }
  }
  return (
    <div>
      <button type="button" className="button button--secondary" onClick={save}>
        Simpan sebagai playlist
      </button>
      <span className="preview-note" role="status">
        {notice}
      </span>
    </div>
  );
}
