import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCatalog } from "@/features/catalog/catalog.server";
import { tracksForCollection } from "@/features/catalog/catalog-utils";
import { CollectionDetail } from "@/features/catalog/collection-detail";
import { indonesianAlbums, searchIndonesianTracks } from "@/features/catalog/indonesian-releases";

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return [...indonesianAlbums, ...getCatalog().albums].map(({ id }) => ({ id }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return {
    title:
      (
        indonesianAlbums.find((item) => item.id === id) ??
        getCatalog().albums.find((item) => item.id === id)
      )?.title ?? "Koleksi tidak ditemukan",
  };
}
export default async function AlbumPage({ params }: Props) {
  const { id } = await params;
  const release = indonesianAlbums.find((item) => item.id === id);
  if (release)
    return (
      <CollectionDetail
        collection={release}
        kind="album"
        tracks={tracksForCollection(release, searchIndonesianTracks(""))}
        albums={[]}
      />
    );
  const catalog = getCatalog();
  const collection = catalog.albums.find((item) => item.id === id);
  if (!collection) notFound();
  return (
    <CollectionDetail
      collection={collection}
      kind="album"
      tracks={tracksForCollection(collection, catalog.tracks)}
      albums={catalog.albums}
    />
  );
}
