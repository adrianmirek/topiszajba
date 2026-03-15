# UI Architecture for Topiszajba — Darts Event Image Gallery

## 1. UI Structure Overview

Topiszajba is a **mobile-first Progressive Web App** with a fully public, read-only interface. There is no authentication layer in the MVP. The application consists of two primary Astro SSR pages, a client-side React lightbox overlay, a static offline fallback page, and a static 404 page.

The visual identity uses a dartboard-inspired palette (black, red, green) with **dark mode as the default** and a user-switchable light mode. A fixed minimal header is persistent across all pages and provides access to the theme toggle. Navigation is linear and shallow — users move from the gallery list into a gallery detail, open a lightbox, and return via the browser back button or an explicit back link.

All gallery and image data is fetched from three REST endpoints. The gallery list page uses SSR + "Load More" offset pagination. The gallery detail page uses SSR for the first batch of images and client-side cursor-based infinite scroll for subsequent batches. The lightbox shares the loaded image state with the infinite scroll list.

```
App Shell (Fixed Header + Theme Toggle)
├── / — Gallery List Page                [SSR, Astro]
│   └── /galleries/[slug] — Gallery Detail Page   [SSR, Astro]
│       └── Lightbox Overlay             [React island, client-side]
├── /offline — Offline Fallback Page     [Static, Astro]
└── /* — 404 Page                        [Static, Astro]
```

---

## 2. View List

---

### 2.1 Gallery List Page

**Path:** `/`

**Main Purpose:** Entry point of the application. Displays all published galleries as cards sorted by event date (newest first). Allows users to discover and navigate to a specific event gallery.

**Key Information to Display:**
- Gallery cover image (thumbnail URL from API)
- Event name
- Event date (formatted, human-readable)
- Image count badge (optional)
- Placeholder artwork when `cover_image_url` is `null`

**Key View Components:**
- `AppHeader` — fixed top bar with logo/app name (left) and theme toggle (right)
- `GalleryCard` — responsive card with cover image and overlay metadata
- `GalleryGrid` — CSS grid container, responsive columns (1 / 2 / 3)
- `NullCoverPlaceholder` — dartboard SVG icon on dark card background
- `LoadMoreButton` — triggers `GET /api/galleries?page=N&limit=20`; hidden when `has_next_page === false`
- `LoadingSpinner` — shown during "Load More" fetch
- `ErrorBanner` — inline error with "Retry" button on fetch failure
- `SkeletonCard` — loading placeholder for initial SSR hydration or first load

**Data Flow:**
- Initial page data fetched server-side via `GET /api/galleries?page=1&limit=20`
- "Load More" fetches subsequent pages client-side; results appended to the card list
- Scroll position saved to `sessionStorage['galleryListScroll']` on card click; restored on mount after back-navigation

**UX Considerations:**
- Scroll position is preserved when returning from a gallery detail page (bfcache + `sessionStorage` fallback)
- Cards are visually distinct even without a cover image (placeholder prevents empty/broken appearance)
- "Load More" is preferred over infinite scroll to avoid accidental triggering while reading metadata; loading state is clearly indicated
- Gallery cards have hover states on desktop (subtle image brightness increase, card elevation)

**Accessibility:**
- Each `GalleryCard` is an `<a>` element with a descriptive `aria-label` (e.g. "Summer Open 2025, July 15, 42 photos")
- Images have `alt` text combining event name and date
- "Load More" button is focusable and announces loading state via `aria-busy`
- Keyboard navigation flows naturally through the card grid

**Security:**
- All cover images are served from Supabase Storage public URLs; no auth tokens in URLs
- No user input on this page

---

### 2.2 Gallery Detail Page

**Path:** `/galleries/[slug]`

**Main Purpose:** Displays all images for a specific event in a responsive thumbnail grid. Supports infinite scroll for loading additional images and opens the lightbox on thumbnail click.

**Key Information to Display:**
- Event name (page H1)
- Event date (formatted)
- Total image count (from `gallery.image_count`)
- Optional event description (if present in API response)
- Thumbnail grid of all loaded images
- Loading indicator during infinite scroll fetch
- End-of-gallery indicator when `has_next_page === false`

**Key View Components:**
- `AppHeader` — same as gallery list; includes back button or back link to `/`
- `GalleryMetaHeader` — section below the app header showing event name, date, and image count
- `ThumbnailGrid` — responsive CSS grid (2 / 3–4 / 4–6 columns by breakpoint)
- `ThumbnailImage` — lazy-loaded `<img>` with protection attributes; correct aspect ratio from API dimensions
- `SkeletonThumbnail` — dimensionally accurate placeholder during image load (uses `thumbnail_width` / `thumbnail_height`)
- `ImageErrorPlaceholder` — shown when an individual thumbnail fails to load; includes retry action
- `InfiniteScrollSentinel` — Intersection Observer trigger element at the bottom of the grid
- `LoadingSpinner` — shown at the bottom during cursor-page fetch
- `EndOfGalleryIndicator` — subtle message when all images are loaded
- `InlineErrorBanner` — "Failed to load more images — Tap to retry" when a cursor-page fetch fails
- `EmptyGalleryState` — friendly message when `image_count === 0`
- `Lightbox` — React island rendered client-side, conditionally mounted

**Data Flow:**
- Gallery metadata fetched server-side via `GET /api/galleries/:slug`
- First image page fetched server-side via `GET /api/galleries/:slug/images?cursor=0&limit=25`
- Subsequent pages fetched client-side when `InfiniteScrollSentinel` enters the viewport
- `next_cursor` and `has_next_page` tracked in a React context (or Zustand store) shared with the Lightbox
- Images array held in shared state; lightbox reads and appends to the same array

**UX Considerations:**
- Thumbnails have their `width` and `height` attributes set from API-provided dimensions to prevent Cumulative Layout Shift (CLS)
- Lazy loading (`loading="lazy"`) applied to all thumbnails below the fold; first visible row may use `loading="eager"` for LCP
- Infinite scroll threshold is set early enough (e.g. 300px before sentinel) so images load before the user reaches the bottom
- A "scroll to top" affordance appears when the user has scrolled significantly (optional enhancement)

**Accessibility:**
- Each thumbnail is wrapped in a `<button>` with `aria-label="View photo N of M"` (N = position, M = `image_count`)
- `ThumbnailGrid` uses `role="list"` with `ThumbnailImage` wrapped in `role="listitem"`
- Focus management: when lightbox closes, focus returns to the thumbnail that triggered it
- `InfiniteScrollSentinel` announces new content loading via `aria-live="polite"` region

**Security:**
- `onContextMenu={e => e.preventDefault()}` on all `<img>` elements
- `draggable="false"` on all `<img>` elements
- CSS: `user-select: none`, `-webkit-touch-callout: none` on images
- `pointer-events: none` on `<img>`; click events handled by the wrapping `<button>`
- Filenames are never displayed in the UI
- 404 response from API (unpublished or non-existent gallery) renders the Astro 404 page

---

### 2.3 Lightbox Overlay

**Path:** Rendered within `/galleries/[slug]` (not a separate route)

**Main Purpose:** Displays a single image at full display size. Provides sequential navigation through all gallery images, including images not yet loaded by the infinite scroll. Closes to return to the thumbnail grid.

**Key Information to Display:**
- Full display-size image (`display_url`, max 1920px)
- Image counter (e.g. "5 / 42" using `image_count` and current index)
- Navigation controls (previous / next)
- Close control

**Key View Components:**
- `LightboxOverlay` — full-screen fixed element with dark semi-transparent backdrop (`role="dialog"`, `aria-modal="true"`)
- `LightboxImage` — centered image scaled to fit viewport; uses `display_width` / `display_height` for aspect ratio
- `LightboxImageLoader` — spinner shown while `display_url` image loads
- `LightboxImageError` — error state for failed display image load; includes retry
- `LightboxCounter` — image position indicator (e.g. "5 / 42"); auto-hides on mobile after a few seconds; tap to show again
- `LightboxPrevButton` — left arrow; visible on desktop, hidden on mobile (swipe used instead)
- `LightboxNextButton` — right arrow; visible on desktop, hidden on mobile
- `LightboxCloseButton` — X button in top-right corner of overlay

**Interaction Model:**
- **Open:** Click/tap on any `ThumbnailImage` → sets `lightboxIndex` in shared state → mounts overlay
- **Navigate Next:** Click `LightboxNextButton` / swipe left / press `ArrowRight` key
- **Navigate Previous:** Click `LightboxPrevButton` / swipe right / press `ArrowLeft` key
- **Close:** Click `LightboxCloseButton` / click backdrop / press `Escape` / swipe down
- **End-of-loaded-list auto-fetch:** When navigating to the last loaded image and `has_next_page === true`, automatically fetch the next cursor page and append images to the shared array before advancing

**Preloading Strategy:**
- On image display, preload `display_url` of index + 1 and index − 1 using `<link rel="preload">`
- If index + 1 is beyond the loaded array and `has_next_page === true`, trigger a cursor-page fetch proactively (threshold: within 3 images of the loaded array end)

**UX Considerations:**
- Navigation wraps: after last image → first image; before first image → last image
- Counter auto-hides on mobile to maximize image area; tap anywhere on counter area to re-show
- Swipe-down gesture closes the lightbox (mobile)
- Loading spinner replaces image during fetch; transition is smooth

**Accessibility:**
- `role="dialog"` with `aria-modal="true"` and `aria-label="Image lightbox"`
- Focus trapped inside the overlay while open
- Focus returns to the triggering thumbnail on close
- All buttons have descriptive `aria-label` attributes
- `aria-live="polite"` region announces image counter updates for screen readers
- Keyboard: `Tab` cycles through close/prev/next buttons; `Escape` closes; arrow keys navigate

**Security:**
- Same image protection attributes as thumbnails applied to the display image
- `display_url` never exposed as a download link

---

### 2.4 Offline Fallback Page

**Path:** `/offline`

**Main Purpose:** Shown by the service worker when the user is offline and the requested page is not in the cache. Communicates offline status clearly and waits for reconnection.

**Key Information to Display:**
- Offline status indicator
- Friendly message explaining the situation
- Prompt to check network connection
- Automatic page reload when connection is restored

**Key View Components:**
- `AppHeader` — static version (no API calls); theme toggle still functional
- `OfflineIllustration` — dartboard SVG or brand icon
- `OfflineMessage` — heading + body text explaining offline state
- `ReconnectionWatcher` — JavaScript listening to `navigator.onLine` / `online` event to trigger `window.location.reload()`

**UX Considerations:**
- Page uses the full app shell so the experience feels consistent with the rest of the app
- Auto-reloads on reconnection without requiring user action
- Theme toggle works even offline (reads from `localStorage`)

**Accessibility:**
- `aria-live="assertive"` region announces reconnection and reload
- Page is fully static; no failed API calls or broken elements

---

### 2.5 404 Page

**Path:** `/*` (catch-all)

**Main Purpose:** Shown for any invalid URL, including slugs of non-existent or unpublished galleries. Provides orientation and a path back to the homepage.

**Key Information to Display:**
- "Page not found" or "Gallery not found" message
- Brief explanation
- Link back to the gallery list (`/`)

**Key View Components:**
- `AppHeader` — static version
- `NotFoundMessage` — heading, body text, CTA button/link to homepage
- Optional dartboard-themed illustration

**UX Considerations:**
- API returns `404` (not `403`) for unpublished galleries, so users see the same 404 page whether the gallery never existed or is simply unpublished — preventing information leakage
- CTA is prominent; user is never stranded

**Accessibility:**
- `<h1>` clearly states the error condition
- CTA link has descriptive text ("Return to Gallery List")

---

## 3. User Journey Map

### Primary Journey: Browse and View Photos

```
[User lands on /]
  │
  ▼
[Gallery List Page]
  ├── Views gallery cards (SSR, instant)
  ├── Scrolls down → clicks "Load More" → more galleries append
  │
  └── Clicks a gallery card
        │
        ▼
      [Gallery Detail Page /galleries/[slug]]
        ├── Sees event metadata (name, date, image count)
        ├── Browses thumbnail grid (first 25 images, SSR)
        ├── Scrolls down → InfiniteScrollSentinel triggers → next 25 images load
        │
        └── Clicks a thumbnail
              │
              ▼
            [Lightbox Overlay]
              ├── Views full-size image
              ├── Swipes left / clicks → next image
              ├── Swipes right / clicks → previous image
              ├── Reaches last loaded image + has_next_page=true → auto-fetches next page
              │
              └── Swipes down / clicks X / presses Escape
                    │
                    ▼
                  [Gallery Detail Page — focus restored to clicked thumbnail]
                    │
                    └── Presses browser back / clicks back link
                          │
                          ▼
                        [Gallery List Page — scroll position restored]
```

### Secondary Journey: PWA Installation

```
[User visits / on mobile browser]
  │
  ├── Browser shows install prompt (BeforeInstallPromptEvent)
  │     └── User taps "Install" → app added to home screen
  │
  └── User opens app from home screen → launches in standalone mode
```

### Secondary Journey: Offline Access

```
[User is online and visits /galleries/slug]
  │
  └── Service worker caches page + static assets
        │
        └── User goes offline
              │
              └── User navigates to uncached page → Service worker serves /offline
                    │
                    └── Connection restored → page auto-reloads
```

### Error Journey: Invalid Gallery URL

```
[User types or follows an invalid /galleries/bad-slug URL]
  │
  └── Astro SSR fetches GET /api/galleries/bad-slug → 404
        │
        └── Astro renders 404 page
              │
              └── User clicks "Return to Gallery List" → back to /
```

---

## 4. Layout and Navigation Structure

### Global App Shell

All pages share a **fixed minimal header** (40–48px height on mobile):

```
┌─────────────────────────────────────────────────┐
│  [Logo / App Name]                [☀/🌙 Toggle] │  ← Fixed Header (40-48px)
└─────────────────────────────────────────────────┘
│                                                 │
│              Page Content                       │
│                                                 │
```

- The header never scrolls away, ensuring the theme toggle is always accessible
- On the Gallery Detail page, a **back link** ("← All Galleries") appears directly below the header or is embedded into the header as a secondary element (left of logo on mobile, or as an inline breadcrumb on desktop)

### Navigation Rules

| From | To | Method |
|---|---|---|
| Gallery List | Gallery Detail | Click `GalleryCard` |
| Gallery Detail | Gallery List | Browser back / explicit back link |
| Gallery Detail | Lightbox | Click `ThumbnailImage` |
| Lightbox | Gallery Detail | Close gesture / Escape / backdrop click |
| Any page | 404 | Invalid URL |
| Any page (offline) | Offline Page | Service worker intercept |
| Offline Page | Requested Page | Auto-reload on reconnection |

### URL Structure

| View | URL Pattern |
|---|---|
| Gallery List | `/` |
| Gallery Detail | `/galleries/[slug]` |
| Offline Fallback | `/offline` |
| 404 | N/A (Astro catch-all) |

### Routing Strategy

- Astro file-based routing: `src/pages/index.astro`, `src/pages/galleries/[slug].astro`, `src/pages/offline.astro`
- Both primary pages use **SSR** (`output: 'server'` or `hybrid`) with `Cache-Control: public, max-age=60, stale-while-revalidate=300`
- The Lightbox does not have its own URL; the gallery detail page URL is canonical for any open lightbox state

### Theme Persistence

- Theme preference stored in `localStorage['theme']`
- On page load, a blocking inline script in `<head>` reads `localStorage` and applies `dark` or `light` class to `<html>` before render — preventing flash of incorrect theme
- System preference (`prefers-color-scheme: dark`) used as the default for first-time visitors

---

## 5. Key Components

### `AppHeader`
Persistent fixed header across all pages. Contains the app logo/name (left) and the `ThemeToggle` button (right). On the Gallery Detail page, optionally includes a back navigation link. Height: 40–48px on mobile, up to 56px on desktop.

### `ThemeToggle`
Icon button (sun / moon) that toggles between dark and light mode. Reads from and writes to `localStorage['theme']`. Updates the `dark` class on `<html>` instantly without page reload. Includes `aria-label` that reflects the current action ("Switch to light mode" / "Switch to dark mode").

### `GalleryCard`
Responsive card component for the gallery list. Contains a cover image (or `NullCoverPlaceholder`), event name, formatted event date, and optional image count badge. The entire card is an `<a>` tag linking to `/galleries/[slug]`. Saves scroll position to `sessionStorage` on click.

### `NullCoverPlaceholder`
A styled dark card with a centered dartboard SVG icon using the brand palette (red/green on black). Used when `cover_image_url` is `null`. Maintains the same dimensions as a regular `GalleryCard` cover image.

### `ThumbnailImage`
A protected image element wrapped in a `<button>`. Applies `loading="lazy"`, sets `width`/`height` from API dimensions, and enforces all image protection attributes (`draggable="false"`, `onContextMenu` suppressed, `user-select: none`, `-webkit-touch-callout: none`, `pointer-events: none` on the `<img>` itself). On click, opens the Lightbox by setting `lightboxIndex` in shared state.

### `SkeletonThumbnail`
A loading placeholder whose dimensions are derived from typical thumbnail aspect ratios (or a fixed aspect ratio like 3:2). Displayed while `ThumbnailImage` is loading. Prevents CLS by reserving space before the image loads.

### `InfiniteScrollSentinel`
An invisible element at the bottom of the `ThumbnailGrid`. An `IntersectionObserver` watches it; when it enters the viewport (within a configurable threshold), it dispatches a fetch of the next cursor page if `has_next_page === true`.

### `GalleryImageStore` (React Context / Zustand Store)
Shared state scoped to the Gallery Detail page. Holds:
- `images: Image[]` — all currently loaded images
- `nextCursor: number | null` — from `meta.next_cursor`
- `hasNextPage: boolean` — from `meta.has_next_page`
- `lightboxIndex: number | null` — index of the currently open image (`null` = closed)
- `fetchNextPage(): Promise<void>` — action to load the next cursor page

Both `ThumbnailGrid` / `InfiniteScrollSentinel` and `Lightbox` consume this store.

### `Lightbox`
A full-screen React overlay (`role="dialog"`, `aria-modal="true"`). Reads `lightboxIndex` and `images` from `GalleryImageStore`. Displays the `display_url` image for the current index. Handles keyboard events (Escape, ArrowLeft, ArrowRight), swipe gestures (left/right/down), and backdrop click. Traps focus while open and returns focus to the triggering thumbnail on close. Preloads adjacent images.

### `LightboxCounter`
Displays the current position within the gallery (e.g. "5 / 42"). Uses `image_count` from the gallery metadata as the total. Auto-hides on mobile after 3 seconds of inactivity; tap to re-show. Announces changes via `aria-live="polite"`.

### `ErrorBanner`
An inline error component with a descriptive message and a "Retry" button. Used in:
- Gallery List: when "Load More" fetch fails
- Gallery Detail: when a cursor-page infinite scroll fetch fails (appears below the grid)
- Lightbox: when the display image fails to load

### `Toast`
A Shadcn/ui `Toast` notification used for non-blocking errors, specifically the `429 Too Many Requests` rate-limit response. Appears at the bottom of the screen on mobile, top-right on desktop. Auto-dismisses after ~5 seconds.

### `EmptyGalleryState`
Displayed on the Gallery Detail page when `image_count === 0`. Shows a friendly message ("No photos available yet") with the brand illustration. Consistent with overall application styling.

### `ImageErrorPlaceholder`
Shown in place of a `ThumbnailImage` or `LightboxImage` that failed to load. Displays a broken-image icon with a "Retry" tap target. Does not affect surrounding images.

---

## 6. Responsiveness

| Breakpoint | Gallery List Grid | Thumbnail Grid | Lightbox |
|---|---|---|---|
| < 640px (mobile) | 1 column | 2 columns | Full screen, swipe gestures |
| 640–1023px (tablet) | 2 columns | 3–4 columns | Full screen, swipe + buttons |
| ≥ 1024px (desktop) | 3 columns | 4–6 columns | Centered with backdrop, arrow buttons |

- All touch targets are a minimum of 44×44px
- Text remains readable at all viewport sizes without zooming
- Lightbox fills the screen on mobile to maximize image viewing area

---

## 7. PWA Considerations

- **Web App Manifest:** `name: "Topiszajba"`, `display: "standalone"`, `theme_color` matching dartboard palette, `background_color: #000000`
- **Service Worker:** Registered on first visit; caches app shell, static assets, icons, manifest, and `/offline` page
- **Install Prompt:** Handled via `BeforeInstallPromptEvent`; surfaced as a dismissible bottom sheet on mobile (not blocking)
- **Caching Strategy:**
  - App shell + static assets: Cache-first
  - Gallery and image API responses: Stale-while-revalidate (60s max-age, 300s stale)
  - Previously visited gallery pages: Cached and served stale while revalidating
  - Images from Supabase Storage: Cache-first (content-addressed URLs; images are immutable once uploaded)

---

## 8. Error State Summary

| Error Condition | Source | UI Response |
|---|---|---|
| Gallery not found / unpublished | `GET /api/galleries/:slug` → 404 | Astro 404 page with link to homepage |
| Gallery list fetch failure | `GET /api/galleries` | Inline `ErrorBanner` on `/` with "Retry" |
| Image page fetch failure (infinite scroll) | `GET /api/galleries/:slug/images` | `InlineErrorBanner` below grid: "Failed to load more — Tap to retry" |
| Individual thumbnail load failure | Browser image load error | `ImageErrorPlaceholder` replaces failed thumbnail |
| Display image load failure (lightbox) | Browser image load error | `LightboxImageError` with retry option |
| Rate limited | Any API call → 429 | Non-blocking `Toast`: "Too many requests — please wait" |
| Server error | Any API call → 500 | `ErrorBanner` with "Retry" in affected component |
| Offline (uncached page) | Service worker | `/offline` page served; auto-reload on reconnection |
| Null cover image | `cover_image_url: null` in API | `NullCoverPlaceholder` within `GalleryCard` |
| Empty gallery | `image_count === 0` | `EmptyGalleryState` on Gallery Detail page |

---

## 9. User Story Coverage

| User Story | UI Element / View |
|---|---|
| US-001: View Gallery List | Gallery List Page, `GalleryGrid`, `GalleryCard` |
| US-002: Open Gallery | `GalleryCard` → Gallery Detail Page |
| US-003: View Empty Gallery State | `EmptyGalleryState` |
| US-004: View Gallery Information | `GalleryMetaHeader` on Gallery Detail Page |
| US-005: View Image Thumbnails | `ThumbnailGrid`, `ThumbnailImage` |
| US-006: Open Image in Lightbox | `ThumbnailImage` click → `Lightbox` |
| US-007: Close Lightbox | `LightboxCloseButton`, Escape key, backdrop click, swipe-down |
| US-008: View Image Loading State | `SkeletonThumbnail`, `LightboxImageLoader` |
| US-009: Navigate to Next Image | `LightboxNextButton`, swipe left, ArrowRight key |
| US-010: Navigate to Previous Image | `LightboxPrevButton`, swipe right, ArrowLeft key |
| US-011: Infinite Scroll Loading | `InfiniteScrollSentinel`, `GalleryImageStore.fetchNextPage()` |
| US-012: Navigate Back to Gallery List | Back link in `AppHeader`, browser back, bfcache scroll restore |
| US-013: Install PWA | Web App Manifest + install bottom sheet |
| US-014: View Offline Fallback | `/offline` page, `ReconnectionWatcher` |
| US-015: Fast Subsequent Loads | Service worker caching, `Cache-Control` headers |
| US-016: Prevent Right-Click Download | `onContextMenu` suppressed on all `<img>` |
| US-017: Prevent Mobile Long-Press Save | `-webkit-touch-callout: none`, `user-select: none`, `draggable="false"` |
| US-018: Toggle Theme | `ThemeToggle` in `AppHeader` |
| US-019: Persist Theme Preference | `localStorage['theme']`, blocking inline script in `<head>` |
| US-020: Mobile Portrait View | Tailwind mobile-first breakpoints, 44px touch targets |
| US-021: Tablet and Desktop View | Responsive grid breakpoints, hover states, visible lightbox buttons |
| US-022: Handle Gallery Not Found | Astro 404 page |
| US-023: Handle Image Load Failure | `ImageErrorPlaceholder`, `LightboxImageError` |
