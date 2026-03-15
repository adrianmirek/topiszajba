import { createContext, useContext } from "react";
import type { ImageDTO } from "../types";

export interface GalleryImageStoreValue {
  images: ImageDTO[];
  nextCursor: number | null;
  hasNextPage: boolean;
  lightboxIndex: number | null;
  /** Total image count from gallery metadata (not just loaded images). */
  imageCount: number;
  isFetching: boolean;
  slug: string;
  setLightboxIndex: (index: number | null) => void;
  fetchNextPage: () => Promise<void>;
}

export const GalleryImageStoreContext = createContext<GalleryImageStoreValue | null>(null);

export function useGalleryStore(): GalleryImageStoreValue {
  const ctx = useContext(GalleryImageStoreContext);
  if (!ctx) throw new Error("useGalleryStore must be used within GalleryDetailIsland");
  return ctx;
}
