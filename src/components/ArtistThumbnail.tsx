import type { ComponentProps } from "react";
import { useArtistStill } from "../lib/artistArtwork";
import { Artwork } from "./primitives";

export function ArtistThumbnail({ artistName, src, ...props }: ComponentProps<typeof Artwork> & { artistName?: string }) {
  const still = useArtistStill(artistName);
  return <Artwork {...props} src={still ?? src} />;
}
