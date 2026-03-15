import { useState, useEffect, useRef, useCallback } from "react";
import { X, ChevronLeft, ChevronRight, AlertCircle, RefreshCw } from "lucide-react";
import { useGalleryStore } from "./GalleryImageStore";

// ─── LightboxImageError ───────────────────────────────────────────────────────

function LightboxImageError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 text-white">
      <AlertCircle className="h-10 w-10 opacity-60" aria-hidden="true" />
      <p className="text-sm opacity-80">Failed to load image</p>
      <button
        onClick={onRetry}
        className="flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-sm hover:bg-white/20 transition-colors min-h-[44px]"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        Retry
      </button>
    </div>
  );
}

// ─── LightboxImageLoader ──────────────────────────────────────────────────────

function LightboxImageLoader() {
  return (
    <div role="status" aria-label="Loading image">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/30 border-t-white" />
    </div>
  );
}

// ─── Lightbox ─────────────────────────────────────────────────────────────────

interface LightboxProps {
  onClose: () => void;
}

export default function Lightbox({ onClose }: LightboxProps) {
  const { images, lightboxIndex, imageCount, hasNextPage, isFetching, setLightboxIndex, fetchNextPage } =
    useGalleryStore();

  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [counterVisible, setCounterVisible] = useState(true);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const touchStart = useRef({ x: 0, y: 0 });
  const counterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentImage = lightboxIndex !== null ? images[lightboxIndex] : null;

  // Reset image state when the displayed photo changes
  useEffect(() => {
    setImgLoaded(false);
    setImgError(false);
  }, [lightboxIndex]);

  // Auto-hide counter on mobile after 3 s; reset on navigation
  useEffect(() => {
    setCounterVisible(true);
    if (counterTimerRef.current) clearTimeout(counterTimerRef.current);
    counterTimerRef.current = setTimeout(() => setCounterVisible(false), 3000);
    return () => {
      if (counterTimerRef.current) clearTimeout(counterTimerRef.current);
    };
  }, [lightboxIndex]);

  // Focus the close button on mount
  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  // Preload adjacent images
  useEffect(() => {
    if (lightboxIndex === null) return;
    [lightboxIndex - 1, lightboxIndex + 1].forEach((idx) => {
      if (idx >= 0 && idx < images.length) {
        const img = new window.Image();
        img.src = images[idx].display_url;
      }
    });
  }, [lightboxIndex, images]);

  // Auto-fetch when within 3 images of the end of the loaded array
  useEffect(() => {
    if (lightboxIndex === null) return;
    const nearEnd = images.length - lightboxIndex <= 3;
    if (nearEnd && hasNextPage && !isFetching) {
      fetchNextPage();
    }
  }, [lightboxIndex, images.length, hasNextPage, isFetching, fetchNextPage]);

  const navigateNext = useCallback(() => {
    if (lightboxIndex === null) return;
    setLightboxIndex((lightboxIndex + 1) % images.length);
  }, [lightboxIndex, images.length, setLightboxIndex]);

  const navigatePrev = useCallback(() => {
    if (lightboxIndex === null) return;
    setLightboxIndex((lightboxIndex - 1 + images.length) % images.length);
  }, [lightboxIndex, images.length, setLightboxIndex]);

  // Keyboard navigation + focus trap
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "ArrowRight") {
        navigateNext();
        return;
      }
      if (e.key === "ArrowLeft") {
        navigatePrev();
        return;
      }
      if (e.key === "Tab") {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const focusable = dialog.querySelectorAll<HTMLElement>(
          'button:not([tabindex="-1"]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, navigateNext, navigatePrev]);

  // Touch / swipe gesture handlers
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const dx = e.changedTouches[0].clientX - touchStart.current.x;
      const dy = e.changedTouches[0].clientY - touchStart.current.y;
      const THRESHOLD = 50;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > THRESHOLD) {
        if (dx < 0) navigateNext();
        else navigatePrev();
      } else if (dy > THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        onClose();
      }
    },
    [navigateNext, navigatePrev, onClose]
  );

  const showCounter = useCallback(() => {
    setCounterVisible(true);
    if (counterTimerRef.current) clearTimeout(counterTimerRef.current);
    counterTimerRef.current = setTimeout(() => setCounterVisible(false), 3000);
  }, []);

  const position = lightboxIndex !== null ? lightboxIndex + 1 : 0;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Image lightbox"
      className="fixed inset-0 z-50"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/*
       * Backdrop — full-screen button behind all content.
       * tabIndex={-1} keeps it out of the Tab cycle (Escape already closes).
       * aria-hidden hides it from screen readers (the dialog label suffices).
       */}
      <button
        onClick={onClose}
        tabIndex={-1}
        aria-hidden="true"
        className="absolute inset-0 w-full bg-black/95 cursor-default"
      />

      {/* All visible controls sit above the backdrop (z-10) */}
      <div className="relative z-10 flex items-center justify-center w-full h-full">
        {/* Close button */}
        <button
          ref={closeButtonRef}
          onClick={onClose}
          aria-label="Close lightbox"
          className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Screen-reader live region for position announcements */}
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          Photo {position} of {imageCount}
        </span>

        {/*
         * Visual counter — tap to re-show on mobile.
         * aria-hidden because the sr-only region above handles announcements.
         * tabIndex={-1} keeps it out of the Tab cycle.
         */}
        <button
          type="button"
          onClick={showCounter}
          aria-hidden="true"
          tabIndex={-1}
          className={`absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 text-sm text-white tabular-nums transition-opacity duration-500 md:opacity-100 ${counterVisible ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        >
          {position} / {imageCount}
        </button>

        {/* Prev button — desktop only */}
        <button
          onClick={navigatePrev}
          aria-label="Previous image"
          className="absolute left-3 top-1/2 -translate-y-1/2 hidden md:flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
        >
          <ChevronLeft className="h-6 w-6" aria-hidden="true" />
        </button>

        {/* Next button — desktop only */}
        <button
          onClick={navigateNext}
          aria-label="Next image"
          className="absolute right-3 top-1/2 -translate-y-1/2 hidden md:flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
        >
          <ChevronRight className="h-6 w-6" aria-hidden="true" />
        </button>

        {/* Image area */}
        <div className="flex items-center justify-center w-full h-full px-4 md:px-20 py-16">
          {!currentImage ? null : imgError ? (
            <LightboxImageError
              onRetry={() => {
                setImgError(false);
                setImgLoaded(false);
              }}
            />
          ) : (
            <>
              {!imgLoaded && <LightboxImageLoader />}
              <img
                key={currentImage.id}
                src={currentImage.display_url}
                width={currentImage.display_width}
                height={currentImage.display_height}
                alt=""
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                onLoad={() => setImgLoaded(true)}
                onError={() => setImgError(true)}
                className={`max-w-full max-h-full object-contain pointer-events-none select-none transition-opacity duration-300 ${imgLoaded ? "opacity-100" : "opacity-0 absolute"}`}
                style={
                  {
                    maxHeight: "calc(100vh - 120px)",
                    userSelect: "none",
                    WebkitTouchCallout: "none",
                  } as React.CSSProperties
                }
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
