# Product Requirements Document (PRD) - Topiszajba

## 1. Product Overview

### 1.1 Product Name
Topiszajba - Darts Event Image Gallery

### 1.2 Product Description
Topiszajba is a Progressive Web Application (PWA) designed for managing and displaying images from darts events and tournaments. The service provides a fast, mobile-first gallery experience where users can browse event photos organized into galleries, view thumbnails, and examine full-size images in a lightbox viewer.

### 1.3 Target Platform
- Primary: Mobile devices (PWA)
- Secondary: Desktop and wide-resolution displays
- PWA features: Installable, offline-capable, fast loading

### 1.4 Visual Identity
- Color Palette: Black, Red, Green (inspired by traditional dartboard colors)
- Default Theme: Dark mode
- Alternative Theme: Light mode
- Design Philosophy: Clean, fast, image-focused interface

### 1.5 Technical Stack
- Framework: Astro 5
- Language: TypeScript 5
- UI Library: React 19
- Styling: Tailwind 4
- Components: Shadcn/ui
- Database: Supabase (PostgreSQL)
- Image Storage: Mixed architecture
  - Google Drive: High-resolution original images (for future purchase/download feature)
  - Supabase Storage: Optimized images for web display

### 1.6 Architecture Overview

The system uses a mixed storage architecture:

1. Google Drive serves as the primary repository for high-resolution original images
2. A manual synchronization script processes images from Google Drive
3. Optimized versions are generated and stored in Supabase Storage
4. Gallery metadata (event name, tournament date, etc.) is stored in Supabase Database
5. The PWA frontend fetches optimized images from Supabase for fast display

---

## 2. User Problem

### 2.1 Problem Statement
Darts event photographers and organizers need a dedicated platform to showcase tournament and event photos to attendees and fans. Current solutions lack:

- Fast, mobile-optimized image browsing experiences
- Protection against unauthorized image downloads
- Easy gallery organization by events and tournaments
- Smooth navigation between images on mobile devices

### 2.2 Target Users

1. Event Attendees (Primary Users)
   - Darts tournament participants and spectators
   - Want to browse and view photos from events they attended
   - Primarily use mobile devices
   - Need fast, responsive image loading

2. Event Photographers/Organizers (Secondary Users)
   - Upload and organize photos from darts events
   - Need a simple way to create galleries
   - Want to protect images from unauthorized downloads
   - May want to sell images in the future

### 2.3 User Needs
- Quick access to event photos on mobile devices
- Fast image loading with minimal wait times
- Intuitive gallery navigation
- Ability to view images in detail
- Smooth transition between images
- Option to install as a mobile app (PWA)

---

## 3. Functional Requirements

### 3.1 Gallery Management

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-001 | System shall display a list of available galleries | Must Have |
| FR-002 | Each gallery shall show a cover image, event name, and date | Must Have |
| FR-003 | Galleries shall be sorted by date (newest first) | Must Have |
| FR-004 | System shall support gallery metadata via JSON configuration files | Must Have |

### 3.2 Image Display

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-005 | System shall display images as thumbnails in a grid layout | Must Have |
| FR-006 | Thumbnails shall use lazy loading for performance | Must Have |
| FR-007 | Clicking a thumbnail shall open full-size image in lightbox | Must Have |
| FR-008 | Lightbox shall support navigation to next/previous images | Must Have |
| FR-009 | Lightbox shall support swipe gestures on mobile | Must Have |
| FR-010 | System shall implement infinite scroll pagination | Must Have |
| FR-011 | Images shall be served in optimized formats (WebP where supported) | Should Have |

### 3.3 Image Protection

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-012 | System shall disable right-click context menu on images | Must Have |
| FR-013 | System shall prevent drag-and-drop of images | Must Have |
| FR-014 | System shall disable long-press save on mobile | Must Have |
| FR-015 | System shall apply CSS to prevent image selection | Must Have |

### 3.4 PWA Features

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-016 | Application shall be installable as PWA | Must Have |
| FR-017 | Application shall provide offline fallback page | Should Have |
| FR-018 | Application shall cache static assets for fast loading | Must Have |
| FR-019 | Application shall display appropriate splash screens | Should Have |

### 3.5 Theme Support

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-020 | System shall support dark mode (default) | Must Have |
| FR-021 | System shall support light mode | Must Have |
| FR-022 | System shall persist theme preference | Should Have |
| FR-023 | System shall respect system theme preference | Should Have |

### 3.6 Synchronization

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-024 | Admin shall be able to run manual sync script | Must Have |
| FR-025 | Sync script shall read from Google Drive | Must Have |
| FR-026 | Sync script shall generate optimized image versions | Must Have |
| FR-027 | Sync script shall upload optimized images to Supabase Storage | Must Have |
| FR-028 | Sync script shall read gallery metadata from JSON files | Must Have |
| FR-029 | Sync script shall update Supabase Database with gallery/image metadata | Must Have |

### 3.7 Performance

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-030 | Initial page load shall complete within 3 seconds on 3G | Must Have |
| FR-031 | Thumbnail images shall be optimized for web (max 400px width) | Must Have |
| FR-032 | Full-size images shall be optimized for viewing (max 1920px width) | Must Have |
| FR-033 | System shall implement image preloading for adjacent images | Should Have |

---

## 4. Product Boundaries

### 4.1 In Scope (MVP)

- Public gallery viewing (no authentication required)
- Gallery listing with event metadata
- Thumbnail grid view with lazy loading
- Lightbox image viewer with navigation
- Infinite scroll pagination
- Basic image protection (technical measures)
- PWA support (installable, offline fallback)
- Dark and light theme support
- Mobile-first responsive design
- Manual synchronization script
- Google Drive integration for source images
- Supabase Storage for optimized images
- Supabase Database for metadata

### 4.2 Out of Scope (MVP)

- User authentication and authorization
- Image purchasing and payment processing
- Image download functionality
- Watermarking on images
- Automatic synchronization
- Admin panel for gallery management
- User comments or likes
- Social media sharing
- Image search functionality
- User favorites or collections
- Email notifications
- Analytics dashboard

### 4.3 Future Considerations (Post-MVP)

- Image purchase system with payment integration
- High-resolution image download for purchased images
- User accounts and order history
- Watermarking for preview images
- Automatic synchronization with Google Drive
- Admin panel for gallery and order management
- Social sharing features
- Advanced search and filtering

---

## 5. User Stories

### 5.1 Gallery Browsing

#### US-001: View Gallery List
- ID: US-001
- Title: View Gallery List
- Description: As a visitor, I want to see a list of all available galleries so that I can choose which event photos to browse.
- Acceptance Criteria:
  - Gallery list is displayed on the homepage
  - Each gallery shows a cover image thumbnail
  - Each gallery displays the event name
  - Each gallery displays the event date
  - Galleries are sorted by date (newest first)
  - Gallery list loads within 3 seconds on 3G connection

#### US-002: Open Gallery
- ID: US-002
- Title: Open Gallery
- Description: As a visitor, I want to open a gallery by clicking on it so that I can view all photos from that event.
- Acceptance Criteria:
  - Clicking on a gallery navigates to the gallery detail page
  - Gallery detail page shows the event name as header
  - Gallery detail page displays image thumbnails in a grid
  - URL is updated to reflect the selected gallery
  - Back button returns to gallery list

#### US-003: View Empty Gallery State
- ID: US-003
- Title: View Empty Gallery State
- Description: As a visitor, I want to see an appropriate message when a gallery has no images so that I understand the current state.
- Acceptance Criteria:
  - Empty gallery displays a friendly message
  - Message indicates no photos are available yet
  - Visual style is consistent with the rest of the application

#### US-004: View Gallery Information
- ID: US-004
- Title: View Gallery Information
- Description: As a visitor, I want to see detailed information about an event so that I know more about the tournament.
- Acceptance Criteria:
  - Gallery page displays event name
  - Gallery page displays event date
  - Gallery page displays total number of photos
  - Information is clearly visible above the image grid

### 5.2 Image Viewing

#### US-005: View Image Thumbnails
- ID: US-005
- Title: View Image Thumbnails
- Description: As a visitor, I want to see image thumbnails in a grid layout so that I can quickly browse through photos.
- Acceptance Criteria:
  - Images are displayed in a responsive grid
  - Grid shows 2 columns on mobile devices
  - Grid shows 3-4 columns on tablets
  - Grid shows 4-6 columns on desktop
  - Thumbnails maintain aspect ratio
  - Thumbnails load progressively with lazy loading

#### US-006: Open Image in Lightbox
- ID: US-006
- Title: Open Image in Lightbox
- Description: As a visitor, I want to click on a thumbnail to see a larger version so that I can view the photo in detail.
- Acceptance Criteria:
  - Clicking a thumbnail opens the lightbox overlay
  - Lightbox displays the full-size optimized image
  - Lightbox has a dark semi-transparent background
  - Image is centered and scaled to fit the viewport
  - Close button is clearly visible

#### US-007: Close Lightbox
- ID: US-007
- Title: Close Lightbox
- Description: As a visitor, I want to close the lightbox so that I can return to browsing thumbnails.
- Acceptance Criteria:
  - Clicking the close button closes the lightbox
  - Clicking outside the image closes the lightbox
  - Pressing Escape key closes the lightbox
  - Swiping down on mobile closes the lightbox
  - Focus returns to the previously selected thumbnail

#### US-008: View Image Loading State
- ID: US-008
- Title: View Image Loading State
- Description: As a visitor, I want to see a loading indicator while an image loads so that I know content is being fetched.
- Acceptance Criteria:
  - Loading spinner or skeleton is displayed while image loads
  - Loading indicator is replaced by image once loaded
  - Failed image loads display an error placeholder
  - Error state allows retry action

### 5.3 Navigation

#### US-009: Navigate to Next Image
- ID: US-009
- Title: Navigate to Next Image
- Description: As a visitor, I want to navigate to the next image in the lightbox so that I can view photos sequentially.
- Acceptance Criteria:
  - Next button is visible in the lightbox
  - Clicking next button shows the next image
  - Pressing right arrow key shows the next image
  - Swiping left on mobile shows the next image
  - Navigation wraps to first image after last image
  - Next image preloads for smooth transition

#### US-010: Navigate to Previous Image
- ID: US-010
- Title: Navigate to Previous Image
- Description: As a visitor, I want to navigate to the previous image in the lightbox so that I can go back to photos I passed.
- Acceptance Criteria:
  - Previous button is visible in the lightbox
  - Clicking previous button shows the previous image
  - Pressing left arrow key shows the previous image
  - Swiping right on mobile shows the previous image
  - Navigation wraps to last image before first image
  - Previous image preloads for smooth transition

#### US-011: Infinite Scroll Loading
- ID: US-011
- Title: Infinite Scroll Loading
- Description: As a visitor, I want more images to load automatically as I scroll so that I can browse without clicking pagination buttons.
- Acceptance Criteria:
  - Additional images load when scrolling near the bottom
  - Loading indicator appears during fetch
  - New images append seamlessly to the grid
  - Scroll position is maintained after new images load
  - No duplicate images are displayed
  - Loading stops when all images are displayed

#### US-012: Navigate Back to Gallery List
- ID: US-012
- Title: Navigate Back to Gallery List
- Description: As a visitor, I want to easily return to the gallery list so that I can browse other events.
- Acceptance Criteria:
  - Back navigation button is visible on gallery page
  - Browser back button returns to gallery list
  - Gallery list maintains scroll position when returning

### 5.4 PWA Features

#### US-013: Install PWA
- ID: US-013
- Title: Install PWA
- Description: As a visitor, I want to install the application on my device so that I can access it like a native app.
- Acceptance Criteria:
  - Install prompt appears on supported browsers
  - Application can be installed to home screen
  - Installed app opens in standalone mode
  - App icon and splash screen display correctly
  - App name displays as "Topiszajba"

#### US-014: View Offline Fallback
- ID: US-014
- Title: View Offline Fallback
- Description: As a visitor, I want to see a helpful message when offline so that I understand why content is unavailable.
- Acceptance Criteria:
  - Offline page displays when network is unavailable
  - Message explains the offline state
  - User is prompted to check connection
  - Page automatically refreshes when connection returns

#### US-015: Fast Subsequent Loads
- ID: US-015
- Title: Fast Subsequent Loads
- Description: As a visitor, I want the app to load quickly on repeat visits so that I can access content immediately.
- Acceptance Criteria:
  - Static assets are cached by service worker
  - Cached pages load instantly
  - App shell renders before content fetches
  - Previously viewed images are cached

### 5.5 Image Protection

#### US-016: Prevent Right-Click Download
- ID: US-016
- Title: Prevent Right-Click Download
- Description: As a site owner, I want to prevent right-click saving of images so that casual downloading is discouraged.
- Acceptance Criteria:
  - Right-click context menu is disabled on images
  - Custom context menu appears or no menu appears
  - Protection applies to both thumbnails and lightbox images

#### US-017: Prevent Mobile Long-Press Save
- ID: US-017
- Title: Prevent Mobile Long-Press Save
- Description: As a site owner, I want to prevent long-press saving on mobile so that mobile users cannot easily download images.
- Acceptance Criteria:
  - Long-press does not trigger save dialog on images
  - Touch callout is disabled on iOS
  - User select is disabled on images
  - Image dragging is disabled

### 5.6 Theme Management

#### US-018: Toggle Theme
- ID: US-018
- Title: Toggle Theme
- Description: As a visitor, I want to switch between dark and light themes so that I can use my preferred viewing mode.
- Acceptance Criteria:
  - Theme toggle button is accessible from any page
  - Clicking toggle switches between dark and light mode
  - Theme change is instant without page reload
  - All UI elements update to match selected theme
  - Images remain unchanged regardless of theme

#### US-019: Persist Theme Preference
- ID: US-019
- Title: Persist Theme Preference
- Description: As a visitor, I want my theme preference to be remembered so that I do not have to set it every visit.
- Acceptance Criteria:
  - Selected theme is saved to local storage
  - Theme preference persists across browser sessions
  - Dark mode is default for new visitors
  - System preference is respected if no preference is saved

### 5.7 Responsive Design

#### US-020: Mobile Portrait View
- ID: US-020
- Title: Mobile Portrait View
- Description: As a mobile user, I want the interface to be optimized for portrait orientation so that I can browse comfortably.
- Acceptance Criteria:
  - Layout adapts to portrait mobile screens (< 640px)
  - Touch targets are minimum 44x44 pixels
  - Text is readable without zooming
  - Navigation is thumb-friendly
  - Lightbox fills mobile screen appropriately

#### US-021: Tablet and Desktop View
- ID: US-021
- Title: Tablet and Desktop View
- Description: As a desktop or tablet user, I want to see more content on screen so that I can take advantage of the larger display.
- Acceptance Criteria:
  - Grid shows more columns on wider screens
  - Lightbox navigation buttons are visible (not just swipe)
  - Hover states are present on interactive elements
  - Layout maximizes use of available space

### 5.8 Error Handling

#### US-022: Handle Gallery Not Found
- ID: US-022
- Title: Handle Gallery Not Found
- Description: As a visitor, I want to see a helpful message when a gallery does not exist so that I understand the URL is invalid.
- Acceptance Criteria:
  - 404 page displays for invalid gallery URLs
  - Message suggests returning to homepage
  - Link to gallery list is provided
  - Design matches overall application theme

#### US-023: Handle Image Load Failure
- ID: US-023
- Title: Handle Image Load Failure
- Description: As a visitor, I want to see feedback when an image fails to load so that I can try again or continue browsing.
- Acceptance Criteria:
  - Failed thumbnail shows error placeholder
  - Failed lightbox image shows error message
  - Retry option is available for failed images
  - Other images continue to load despite failures

### 5.9 Synchronization (Admin)

#### US-024: Run Synchronization Script
- ID: US-024
- Title: Run Synchronization Script
- Description: As an admin, I want to run a synchronization script so that images from Google Drive are processed and made available on the website.
- Acceptance Criteria:
  - Script can be executed from command line
  - Script authenticates with Google Drive API
  - Script provides progress feedback during execution
  - Script completes with success or error summary
  - Script can be run multiple times without creating duplicates

#### US-025: Sync New Gallery from Google Drive
- ID: US-025
- Title: Sync New Gallery from Google Drive
- Description: As an admin, I want to sync a new folder from Google Drive so that a new gallery is created on the website.
- Acceptance Criteria:
  - Script detects new folders in configured Google Drive location
  - Script reads gallery metadata from JSON configuration file
  - Script downloads original images from Google Drive
  - Script generates optimized thumbnail versions (max 400px)
  - Script generates optimized display versions (max 1920px)
  - Optimized images are uploaded to Supabase Storage
  - Gallery metadata is inserted into Supabase Database
  - Image records are created with references to storage URLs

#### US-026: Sync Updated Images
- ID: US-026
- Title: Sync Updated Images
- Description: As an admin, I want existing galleries to be updated when new images are added to Google Drive so that the website reflects the latest content.
- Acceptance Criteria:
  - Script detects new images in existing gallery folders
  - Script processes only new images (not already synced)
  - New images are optimized and uploaded to Supabase Storage
  - Image count is updated in gallery metadata
  - Existing images remain unchanged

#### US-027: Configure Gallery Metadata via JSON
- ID: US-027
- Title: Configure Gallery Metadata via JSON
- Description: As an admin, I want to define gallery properties in a JSON file so that event information is correctly displayed on the website.
- Acceptance Criteria:
  - JSON file in gallery folder is read during sync
  - Event name from JSON is used as gallery title
  - Event date from JSON is stored and used for sorting
  - Description from JSON is stored (if provided)
  - Cover image can be specified in JSON
  - Published flag controls gallery visibility
  - Validation errors are reported for malformed JSON

#### US-028: Handle Sync Errors
- ID: US-028
- Title: Handle Sync Errors
- Description: As an admin, I want to see clear error messages when sync fails so that I can diagnose and fix issues.
- Acceptance Criteria:
  - Authentication failures display helpful error message
  - Network errors are reported with retry suggestion
  - Invalid image files are skipped with warning
  - Missing JSON metadata triggers informative error
  - Partial sync failures do not corrupt existing data
  - Error log is generated for troubleshooting

#### US-029: View Sync Results
- ID: US-029
- Title: View Sync Results
- Description: As an admin, I want to see a summary of sync results so that I know what was processed.
- Acceptance Criteria:
  - Summary shows number of galleries processed
  - Summary shows number of new images added
  - Summary shows number of images skipped (already synced)
  - Summary shows any warnings or errors encountered
  - Summary includes total execution time
  - Results can be logged to file for records

---

## 6. Success Metrics

### 6.1 Performance Metrics

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| Largest Contentful Paint (LCP) | < 2.5 seconds | Lighthouse audit |
| First Input Delay (FID) | < 100 milliseconds | Lighthouse audit |
| Cumulative Layout Shift (CLS) | < 0.1 | Lighthouse audit |
| Time to Interactive (TTI) | < 3.5 seconds | Lighthouse audit |
| PWA Score | > 90 | Lighthouse audit |

### 6.2 User Engagement Metrics

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| Average Images Viewed per Session | > 15 images | Analytics |
| Bounce Rate | < 40% | Analytics |
| PWA Installation Rate | > 5% of visitors | Analytics |
| Return Visitor Rate | > 30% | Analytics |

### 6.3 Technical Metrics

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| Image Load Success Rate | > 99% | Error logging |
| API Response Time | < 200ms | Server monitoring |
| Cache Hit Rate | > 80% | CDN analytics |
| Uptime | > 99.5% | Monitoring service |

### 6.4 Business Metrics (Future)

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| Image Purchase Conversion | > 2% | E-commerce analytics |
| Average Order Value | To be determined | E-commerce analytics |
| Customer Satisfaction | > 4.5/5 | User surveys |

---

## Appendix A: JSON Gallery Metadata Schema

The following JSON schema defines the structure for gallery metadata files used in the synchronization process:

```json
{
  "id": "string (unique identifier)",
  "eventName": "string (display name of the event)",
  "eventDate": "string (ISO 8601 date format)",
  "description": "string (optional event description)",
  "coverImage": "string (filename of cover image)",
  "folder": "string (Google Drive folder path)",
  "published": "boolean (whether gallery is visible)",
  "order": "number (optional sort order override)"
}
```

## Appendix B: Image Optimization Specifications

| Version | Max Width | Quality | Format | Use Case |
|---------|-----------|---------|--------|----------|
| Thumbnail | 400px | 80% | WebP/JPEG | Grid view |
| Display | 1920px | 85% | WebP/JPEG | Lightbox view |
| Original | Unchanged | Unchanged | Original | Future download/purchase |

## Appendix C: Database Schema Overview

### galleries
- id (uuid, primary key)
- event_name (text)
- event_date (date)
- description (text, nullable)
- cover_image_url (text)
- image_count (integer)
- published (boolean)
- created_at (timestamp)
- updated_at (timestamp)

### images
- id (uuid, primary key)
- gallery_id (uuid, foreign key)
- thumbnail_url (text)
- display_url (text)
- original_drive_id (text)
- filename (text)
- sort_order (integer)
- created_at (timestamp)
