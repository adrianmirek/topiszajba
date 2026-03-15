import { useState, useEffect, useCallback } from "react";
import type { ReactNode } from "react";
import { Target, AlertCircle, RefreshCw, ChevronDown } from "lucide-react";
import type { GalleryDTO, PaginationMeta, PaginatedGalleriesResponse } from "../types";
import { showToast } from "./ui/toast";

// ─── NullCoverPlaceholder ─────────────────────────────────────────────────────

function NullCoverPlaceholder() {
  return (
    <div className="aspect-[4/3] bg-zinc-900 dark:bg-zinc-950 flex items-center justify-center">
      <svg
        viewBox="0 0 100 100"
        className="h-20 w-20 opacity-50"
        aria-hidden="true"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Dartboard rings */}
        <circle cx="50" cy="50" r="48" stroke="#222" strokeWidth="2" fill="#111" />
        <circle cx="50" cy="50" r="40" fill="#16a34a" />
        <circle cx="50" cy="50" r="32" fill="#111" />
        <circle cx="50" cy="50" r="24" fill="#dc2626" />
        <circle cx="50" cy="50" r="16" fill="#111" />
        <circle cx="50" cy="50" r="8" fill="#dc2626" />
        <circle cx="50" cy="50" r="3" fill="#111" />
      </svg>
    </div>
  );
}

// ─── GalleryCard ──────────────────────────────────────────────────────────────

interface GalleryCardProps {
  gallery: GalleryDTO;
  onScrollSave: () => void;
}

function GalleryCard({ gallery, onScrollSave }: GalleryCardProps) {
  const formattedDate = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(gallery.event_date));

  const label = `${gallery.event_name}, ${formattedDate}, ${gallery.image_count} photos`;

  return (
    <a
      href={`/galleries/${gallery.slug}`}
      aria-label={label}
      onClick={onScrollSave}
      className="group block rounded-lg overflow-hidden bg-card border border-border hover:border-red-600/50 transition-all duration-200 hover:shadow-lg hover:shadow-black/20"
    >
      <div className="relative overflow-hidden">
        {gallery.cover_image_url ? (
          <img
            src={gallery.cover_image_url}
            alt={`${gallery.event_name} — ${formattedDate}`}
            className="w-full aspect-[4/3] object-cover group-hover:brightness-110 transition-[filter] duration-200"
            loading="lazy"
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
          />
        ) : (
          <NullCoverPlaceholder />
        )}
        {gallery.image_count > 0 && (
          <div className="absolute top-2 right-2 bg-black/70 text-white text-xs px-2 py-0.5 rounded-full">
            {gallery.image_count} photos
          </div>
        )}
      </div>
      <div className="p-3">
        <h2 className="font-semibold text-foreground text-sm leading-snug line-clamp-2">{gallery.event_name}</h2>
        <p className="text-muted-foreground text-xs mt-1">{formattedDate}</p>
      </div>
    </a>
  );
}

// ─── SkeletonCard ─────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="rounded-lg overflow-hidden bg-card border border-border animate-pulse">
      <div className="aspect-[4/3] bg-muted" />
      <div className="p-3 space-y-2">
        <div className="h-4 bg-muted rounded w-3/4" />
        <div className="h-3 bg-muted rounded w-1/2" />
      </div>
    </div>
  );
}

// ─── LoadingSpinner ───────────────────────────────────────────────────────────

function LoadingSpinner() {
  return (
    <div className="flex justify-center py-8" role="status" aria-label="Loading more galleries">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-red-600" />
    </div>
  );
}

// ─── ErrorBanner ─────────────────────────────────────────────────────────────

interface ErrorBannerProps {
  message: string;
  onRetry: () => void;
}

function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
    >
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span className="flex-1">{message}</span>
      <button
        onClick={onRetry}
        className="flex items-center gap-1.5 rounded-md bg-destructive/20 px-3 py-1.5 hover:bg-destructive/30 transition-colors text-xs font-medium min-h-[44px]"
      >
        <RefreshCw className="h-3 w-3" />
        Retry
      </button>
    </div>
  );
}

// ─── GalleryGrid ─────────────────────────────────────────────────────────────

function GalleryGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{children}</div>;
}

// ─── GalleryListIsland ────────────────────────────────────────────────────────

interface GalleryListIslandProps {
  initialGalleries: GalleryDTO[];
  initialMeta: PaginationMeta | null;
  initialError: boolean;
}

export default function GalleryListIsland({ initialGalleries, initialMeta, initialError }: GalleryListIslandProps) {
  const [galleries, setGalleries] = useState<GalleryDTO[]>(initialGalleries);
  const [meta, setMeta] = useState<PaginationMeta | null>(initialMeta);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    initialError ? "Failed to load galleries. Please try again." : null
  );
  const [nextPage, setNextPage] = useState((initialMeta?.page ?? 1) + 1);

  // Restore scroll position when returning from a gallery detail page
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("galleryListScroll");
      if (saved) {
        window.scrollTo({ top: parseInt(saved, 10), behavior: "instant" });
        sessionStorage.removeItem("galleryListScroll");
      }
    } catch {
      /* ignored */
    }
  }, []);

  const saveScrollPosition = useCallback(() => {
    try {
      sessionStorage.setItem("galleryListScroll", String(window.scrollY));
    } catch {
      /* ignored */
    }
  }, []);

  const retryInitial = useCallback(async () => {
    setError(null);
    setLoading(true);
    setGalleries([]);
    try {
      const res = await fetch("/api/galleries?page=1&limit=20");
      if (res.status === 429) {
        showToast("Too many requests — please wait a moment and try again.");
        setError("Failed to load galleries.");
        return;
      }
      if (!res.ok) {
        setError("Failed to load galleries.");
        return;
      }
      const data: PaginatedGalleriesResponse = await res.json();
      setGalleries(data.data);
      setMeta(data.meta);
      setNextPage(data.meta.page + 1);
    } catch {
      setError("Failed to load galleries. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/galleries?page=${nextPage}&limit=20`);
      if (res.status === 429) {
        showToast("Too many requests — please wait a moment and try again.");
        return;
      }
      if (!res.ok) {
        setError("Failed to load more galleries.");
        return;
      }
      const data: PaginatedGalleriesResponse = await res.json();
      setGalleries((prev) => [...prev, ...data.data]);
      setMeta(data.meta);
      setNextPage(data.meta.page + 1);
    } catch {
      setError("Failed to load more galleries. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [loading, nextPage]);

  const hasNextPage = meta?.has_next_page ?? false;

  // Loading skeleton for initial fetch (retry path)
  if (loading && galleries.length === 0) {
    return (
      <GalleryGrid>
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </GalleryGrid>
    );
  }

  // Full-page error when no galleries loaded yet
  if (error && galleries.length === 0) {
    return (
      <div className="py-8">
        <ErrorBanner message={error} onRetry={retryInitial} />
      </div>
    );
  }

  // Empty state
  if (!loading && galleries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center gap-4">
        <Target className="h-16 w-16 text-muted-foreground" />
        <div>
          <h2 className="text-lg font-semibold text-foreground">No galleries yet</h2>
          <p className="text-muted-foreground text-sm mt-1">Check back soon for upcoming darts events.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <GalleryGrid>
        {galleries.map((gallery) => (
          <GalleryCard key={gallery.id} gallery={gallery} onScrollSave={saveScrollPosition} />
        ))}
        {loading && Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={`skel-${i}`} />)}
      </GalleryGrid>

      {/* Inline error for Load More failures */}
      {error && galleries.length > 0 && <ErrorBanner message={error} onRetry={loadMore} />}

      {/* Load More button */}
      {!error && hasNextPage && !loading && (
        <div className="flex justify-center pt-2">
          <button
            onClick={loadMore}
            aria-busy={loading}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-6 py-3 text-sm font-medium hover:bg-accent transition-colors min-h-[44px]"
          >
            <ChevronDown className="h-4 w-4" />
            Load More
          </button>
        </div>
      )}

      {/* Spinner when appending pages */}
      {loading && galleries.length > 0 && <LoadingSpinner />}
    </div>
  );
}
