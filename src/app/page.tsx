import Link from "next/link";
import { Artwork } from "@/components/ui/artwork";
import { ArtistCollections } from "@/features/catalog/artist-collections";
import { getCatalog } from "@/features/catalog/catalog.server";
import { CollectionCard } from "@/features/catalog/collection-card";
import { IndonesiaRising } from "@/features/catalog/indonesia-rising";
import { indonesianAlbums, searchIndonesianTracks } from "@/features/catalog/indonesian-releases";
import { MusicCatalog } from "@/features/catalog/music-catalog";
import { PlayButton } from "@/features/catalog/play-button";

export default function HomePage() {
  const tracks = searchIndonesianTracks("");
  const album = tracks.filter((track) => track.albumId === "yesno122");
  const featured = album[0];
  return (
    <>
      {featured && (
        <section className="release-hero" aria-labelledby="featured-release">
          <div className="hero-sleeve">
            <Artwork tone={featured.tone} title={featured.mood} imageUrl={featured.artworkUrl} />
          </div>
          <div className="hero-info">
            <p className="hero-kicker">Album sorotan</p>
            <h1 id="featured-release">{featured.mood}</h1>
            <p>
              {featured.artist} · {album.length} lagu
            </p>
            <div className="hero-actions">
              <PlayButton tracks={album} label="Putar album" />
              <Link className="text-link" href="/library">
                Koleksi saya
              </Link>
            </div>
          </div>
        </section>
      )}
      <ArtistCollections collections={getCatalog().playlists} />
      <section className="section-spaced" aria-labelledby="album-heading">
        <div className="section-heading">
          <h2 id="album-heading">Jelajahi album Indonesia</h2>
        </div>
        <div className="album-shelf">
          {indonesianAlbums.map((collection) => (
            <CollectionCard
              key={collection.id}
              collection={collection}
              kind="album"
              tracks={tracks.filter((track) => track.albumId === collection.id)}
            />
          ))}
        </div>
      </section>
      <MusicCatalog layout="shelf" />
      <IndonesiaRising />
    </>
  );
}
