import { CollectionCard } from "./collection-card";
import type { MusicCollection } from "./types";

export function ArtistCollections({ collections }: { collections: MusicCollection[] }) {
  return (
    <section className="section-spaced" aria-labelledby="artist-heading">
      <div className="section-heading">
        <h2 id="artist-heading">Koleksi artis</h2>
      </div>
      <div className="collection-grid">
        {collections.map((collection) => (
          <CollectionCard key={collection.id} collection={collection} />
        ))}
      </div>
    </section>
  );
}
