import { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { AlertCircle, RefreshCw, ImageOff } from "lucide-react";
import type { ImageDTO, GalleryDTO, PaginatedImagesResponse, CursorPaginationMeta } from "../types";
import { GalleryImageStoreContext } from "./GalleryImageStore";
import type { GalleryImageStoreValue } from "./GalleryImageStore";
import Lightbox from "./Lightbox";
import { showToast } from "./ui/toast";

// ─── SkeletonThumbnail ────────────────────────────────────────────────────────

function SkeletonThumbnail() {
  return <div className="absolute inset-0 bg-muted animate-pulse" />;
}

// ─── ImageErrorPlaceholder ────────────────────────────────────────────────────

function ImageErrorPlaceholder({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="w-full aspect-[3/2] bg-muted flex flex-col items-center justify-center gap-2 rounded-sm">
      <ImageOff className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
      <button
        onClick={onRetry}
        className="text-xs text-muted-foreground hover:text-foreground transition-colors underline min-h-[44px] px-2"
        aria-label="Retry loading this image"
      >
        Retry
      </button>
    </div>
  );
}

// ─── ThumbnailImage ───────────────────────────────────────────────────────────

interface ThumbnailImageProps {
  image: ImageDTO;
  index: number;
  totalCount: number;
  onClick: (index: number) => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
}

function ThumbnailImage({ image, index, totalCount, onClick, buttonRef }: ThumbnailImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // With SSR + hydration, eager images may already be decoded by the time
  // React mounts and attaches the onLoad handler — check img.complete on mount.
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else if (img.complete && img.naturalWidth === 0) {
      setError(true);
    }
  }, []);

  if (error) {
    return (
      <li>
        <ImageErrorPlaceholder onRetry={() => setError(false)} />
      </li>
    );
  }

  return (
    <li>
      <button
        ref={buttonRef}
        onClick={() => onClick(index)}
        aria-label={`View photo ${index + 1} of ${totalCount}`}
        className="relative block w-full overflow-hidden rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        style={{ aspectRatio: `${image.thumbnail_width} / ${image.thumbnail_height}` }}
      >
        {!loaded && <SkeletonThumbnail />}
        <img
          ref={imgRef}
          src={image.thumbnail_url}
          width={image.thumbnail_width}
          height={image.thumbnail_height}
          alt=""
          loading={index < 8 ? "eager" : "lazy"}
          draggable={false}
          onContextMenu={(e) => e.preventDefault()}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          className={`w-full h-full object-cover pointer-events-none transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
          style={{ userSelect: "none", WebkitTouchCallout: "none" } as React.CSSProperties}
        />
      </button>
    </li>
  );
}

// ─── InfiniteScrollSentinel ───────────────────────────────────────────────────

function InfiniteScrollSentinel({ onIntersect }: { onIntersect: () => void }) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  // Keep a stable ref so the observer callback doesn't go stale.
  // Synced via useLayoutEffect (after commit, never during render) to satisfy the React Compiler.
  const onIntersectRef = useRef(onIntersect);
  useLayoutEffect(() => {
    onIntersectRef.current = onIntersect;
  });

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onIntersectRef.current();
        }
      },
      { rootMargin: "300px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return <div ref={sentinelRef} aria-hidden="true" className="h-px" />;
}

// ─── InlineErrorBanner ────────────────────────────────────────────────────────

function InlineErrorBanner({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive mt-4"
    >
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="flex-1">Failed to load more images — tap to retry</span>
      <button
        onClick={onRetry}
        className="flex items-center gap-1.5 rounded-md bg-destructive/20 px-3 py-1.5 hover:bg-destructive/30 transition-colors text-xs font-medium min-h-[44px]"
      >
        <RefreshCw className="h-3 w-3" aria-hidden="true" />
        Retry
      </button>
    </div>
  );
}

// ─── EndOfGalleryIndicator ────────────────────────────────────────────────────

function EndOfGalleryIndicator() {
  return (
    <p className="text-center py-8 text-muted-foreground text-sm" aria-live="polite">
      All photos loaded
    </p>
  );
}

// ─── EmptyGalleryState ────────────────────────────────────────────────────────

function EmptyGalleryState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center gap-4">
      <svg
        viewBox="0 0 100 100"
        className="h-20 w-20 opacity-30"
        aria-hidden="true"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="50" cy="50" r="48" stroke="currentColor" strokeWidth="2" />
        <circle cx="50" cy="50" r="36" stroke="currentColor" strokeWidth="2" />
        <circle cx="50" cy="50" r="24" stroke="currentColor" strokeWidth="2" />
        <circle cx="50" cy="50" r="12" stroke="currentColor" strokeWidth="2" />
        <circle cx="50" cy="50" r="4" fill="currentColor" />
      </svg>
      <div>
        <h2 className="text-lg font-semibold text-foreground">No photos available yet</h2>
        <p className="text-muted-foreground text-sm mt-1">Check back soon — photos will appear here after the event.</p>
      </div>
    </div>
  );
}

// ─── LoadingSpinner ───────────────────────────────────────────────────────────

function LoadingSpinner() {
  return (
    <div className="flex justify-center py-8" role="status" aria-label="Loading more photos">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-red-600" />
    </div>
  );
}

// ─── GalleryDetailIsland ──────────────────────────────────────────────────────

interface GalleryDetailIslandProps {
  gallery: GalleryDTO;
  initialImages: ImageDTO[];
  initialMeta: CursorPaginationMeta | null;
  slug: string;
}

export default function GalleryDetailIsland({ gallery, initialImages, initialMeta, slug }: GalleryDetailIslandProps) {
  const [images, setImages] = useState<ImageDTO[]>(initialImages);
  const [nextCursor, setNextCursor] = useState<number | null>(initialMeta?.next_cursor ?? null);
  const [hasNextPage, setHasNextPage] = useState<boolean>(initialMeta?.has_next_page ?? false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ref map for thumbnail buttons — used to restore focus after lightbox closes.
  const thumbnailRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map());

  // Returns a ref callback for the given index. .current is written only after
  // render (when the callback fires), never read during render — React compiler safe.
  const setThumbnailRef = useCallback(
    (index: number) =>
      (el: HTMLButtonElement | null): void => {
        thumbnailRefs.current.set(index, el);
      },
    []
  );

  // If SSR silently failed (initialImages empty but gallery has photos),
  // do the initial fetch client-side on mount.
  // Capture the condition at component init time so the effect deps are stable.
  const needsInitialFetch = useRef(initialImages.length === 0 && gallery.image_count > 0);
  useEffect(() => {
    if (!needsInitialFetch.current) return;
    setIsFetching(true);
    fetch(`/api/galleries/${slug}/images?cursor=0&limit=25`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: PaginatedImagesResponse) => {
        setImages(data.data);
        setNextCursor(data.meta.next_cursor);
        setHasNextPage(data.meta.has_next_page);
      })
      .catch(() => setError("Failed to load photos. Please refresh the page."))
      .finally(() => setIsFetching(false));
  }, [slug]);

  const fetchNextPage = useCallback(async () => {
    if (isFetching || !hasNextPage || nextCursor === null) return;
    setIsFetching(true);
    setError(null);
    try {
      const res = await fetch(`/api/galleries/${slug}/images?cursor=${nextCursor}&limit=25`);
      if (res.status === 429) {
        showToast("Too many requests — please wait a moment.");
        return;
      }
      if (!res.ok) {
        setError("Failed to load more images.");
        return;
      }
      const data: PaginatedImagesResponse = await res.json();
      setImages((prev) => [...prev, ...data.data]);
      setNextCursor(data.meta.next_cursor);
      setHasNextPage(data.meta.has_next_page);
    } catch {
      setError("Failed to load more images. Check your connection.");
    } finally {
      setIsFetching(false);
    }
  }, [isFetching, hasNextPage, nextCursor, slug]);

  const handleOpenLightbox = useCallback((index: number) => {
    setLightboxIndex(index);
  }, []);

  const handleCloseLightbox = useCallback(() => {
    const prevIndex = lightboxIndex;
    setLightboxIndex(null);
    if (prevIndex !== null) {
      requestAnimationFrame(() => {
        thumbnailRefs.current.get(prevIndex)?.focus();
      });
    }
  }, [lightboxIndex]);

  const storeValue: GalleryImageStoreValue = {
    images,
    nextCursor,
    hasNextPage,
    lightboxIndex,
    imageCount: gallery.image_count,
    isFetching,
    slug,
    setLightboxIndex,
    fetchNextPage,
  };

  if (gallery.image_count === 0) {
    return <EmptyGalleryState />;
  }

  // Initial client-side fetch in progress (SSR data was unavailable)
  if (isFetching && images.length === 0) {
    return (
      <div className="px-2 sm:px-4 pb-12 max-w-7xl mx-auto">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-1">
          {Array.from({ length: Math.min(gallery.image_count, 12) }).map((_, i) => (
            <div key={i} className="aspect-[3/2] bg-muted animate-pulse rounded-sm" />
          ))}
        </div>
      </div>
    );
  }

  // Full-page error when initial fetch fails and no images to show
  if (error && images.length === 0) {
    return (
      <div className="px-4 py-8 max-w-7xl mx-auto">
        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{error}</span>
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-1.5 rounded-md bg-destructive/20 px-3 py-1.5 hover:bg-destructive/30 transition-colors text-xs font-medium min-h-[44px]"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            Reload
          </button>
        </div>
      </div>
    );
  }

  return (
    <GalleryImageStoreContext.Provider value={storeValue}>
      <div className="px-2 sm:px-4 pb-12 max-w-7xl mx-auto">
        {/* Screen-reader live region for loading announcements */}
        <div aria-live="polite" aria-atomic="true" className="sr-only">
          {isFetching && "Loading more photos"}
        </div>

        <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-1">
          {images.map((image, index) => (
            <ThumbnailImage
              key={image.id}
              image={image}
              index={index}
              totalCount={gallery.image_count}
              onClick={handleOpenLightbox}
              buttonRef={setThumbnailRef(index)}
            />
          ))}
        </ul>

        {error && <InlineErrorBanner onRetry={fetchNextPage} />}
        {isFetching && !error && <LoadingSpinner />}
        {!isFetching && !error && !hasNextPage && images.length > 0 && <EndOfGalleryIndicator />}
        {!isFetching && !error && hasNextPage && <InfiniteScrollSentinel onIntersect={fetchNextPage} />}
      </div>

      {lightboxIndex !== null && <Lightbox onClose={handleCloseLightbox} />}
    </GalleryImageStoreContext.Provider>
  );
}
