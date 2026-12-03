import { ArtistCollections } from "@/features/catalog/artist-collections";
import { getCatalog } from "@/features/catalog/catalog.server";
import { CollectionCard } from "@/features/catalog/collection-card";
import { IndonesiaRising } from "@/features/catalog/indonesia-rising";
import { indonesianAlbums, searchIndonesianTracks } from "@/features/catalog/indonesian-releases";
import { MusicCatalog } from "@/features/catalog/music-catalog";
import { HomeCollection } from "@/features/library/home-collection";

export default function HomePage() {
  const tracks = searchIndonesianTracks("");
  const catalog = getCatalog();
  return (
    <>
      <HomeCollection tracks={[...catalog.tracks, ...tracks]} playlists={catalog.playlists} />
      <ArtistCollections collections={catalog.playlists} />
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
