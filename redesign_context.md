# PABIT Portfolio Redesign & Development Context

> **Living Documentation for Developers & Designers**  
> *Last Updated: October 2026*  
> *Repository Root:* [top/](file:///c:/Projects/top/)

---

## 1. Executive Summary & Vision

The PABIT portfolio is an immersive, high-craft creative developer portfolio framed inside an analog, vintage CRT television monitor running a real-time 3D VHS tape deck carousel.

### The Strategic Redesign
Originally, each VHS tape on the homepage carousel mapped directly to an individual client work / case study (e.g. `remyshoots`, `depthfirst`, `makereign-academy`, etc.).

The website architecture is undergoing a major structural evolution:
- **Homepage Carousel as Main Navigation Deck**: The homepage tapes are now the primary section navigators for the entire website rather than just a list of individual projects.
- **Tape 1 — "My Projects"**: Dedicated tape showcasing custom artwork ([my-projects-tapecover-clean.png](file:///c:/Projects/top/certificates/my-projects-tapecover-clean.png)). Clicking this tape navigates to a dedicated projects hub (`/future-page-1` / `/my-projects`), which will house the complete showcase of Puneet's works.
- **Tapes 2–7 — "Future Pages"**: Tapes 2 through 7 (`future-page-2` through `future-page-7`) have clean empty tape covers and navigate to clean CRT template pages, ready to be assigned to new site sections in upcoming milestones.
- **Preservation of Existing Work**: All existing case studies in [work/](file:///c:/Projects/top/work/) and structured data in [projects-data.js](file:///c:/Projects/top/projects-data.js) are 100% intact and preserved for integration into the new Projects showcase.

---

## 2. System Architecture & Tech Stack

```
                          ┌────────────────────────────┐
                          │         index.html         │
                          │   (Pre-rendered Next SSR)  │
                          └──────────────┬─────────────┘
                                         │
        ┌────────────────────────────────┼────────────────────────────────┐
        │                                │                                │
┌───────▼──────────────┐   ┌─────────────▼────────────┐   ┌───────────────▼────────────┐
│   3D Canvas Deck     │   │     CRT Display Layer    │   │      Navigation & UI       │
│ Three.js / R3F       │   │ .vhs-crt (z-index: 25)   │   │ .vhs-head / .vhs-caption   │
│ .vhs-canvas (z: 30)  │   │ - .vhs-crt-lines canvas  │   │ .vhs-foot (z-index: 20)    │
│ Tape physics, 3D mesh│   │ - .grain (film noise)    │   │ Dynamic monospace captions │
│ Texture generation   │   │ - .vhs-crt-roll beam     │   │ True CRT text shadow bloom │
└──────────────────────┘   └──────────────────────────┘   └────────────────────────────┘
```

- **Runtime / Server**: Node.js static server ([server.js](file:///c:/Projects/top/server.js)) hosting pre-rendered Next.js static output with client-side hydration.
- **3D Graphics Engine**: Three.js WebGL canvas utilizing custom mesh extrusions, HalfFloatType bent-CRT screen shaders (`BENT_CANVAS`), dynamic procedural canvas texture generation, and spring physics.
- **Styling Architecture**: Vanilla CSS design system in [styles.css](file:///c:/Projects/top/styles.css) paired with Next.js pre-compiled styles in [_next/static/immutable/chunks/24l721ux8dkx7.css](file:///c:/Projects/top/_next/static/immutable/chunks/24l721ux8dkx7.css).

---

## 3. Current Homepage Tape Deck Configuration

The carousel in [index.html](file:///c:/Projects/top/index.html) is hydrated with the following 7 tapes:

| Tape | Slug | Title | Discipline / Index | Description | Sleeve Asset | Status |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **01** | `future-page-1` | **My Projects** | `TAPE 01` | *Explore projects by Puneet* | [my-projects-tapecover-clean.png](file:///c:/Projects/top/certificates/my-projects-tapecover-clean.png) | **Active Cover & Live** |
| **02** | `future-page-2` | `future-page-2` | `TAPE 02` | *Future Page 2* | `empty-cover.png` (`null`) | Ready for feature assignment |
| **03** | `future-page-3` | `future-page-3` | `TAPE 03` | *Future Page 3* | `empty-cover.png` (`null`) | Ready for feature assignment |
| **04** | `future-page-4` | `future-page-4` | `TAPE 04` | *Future Page 4* | `empty-cover.png` (`null`) | Ready for feature assignment |
| **05** | `future-page-5` | `future-page-5` | `TAPE 05` | *Future Page 5* | `empty-cover.png` (`null`) | Ready for feature assignment |
| **06** | `future-page-6` | `future-page-6` | `TAPE 06` | *Future Page 6* | `empty-cover.png` (`null`) | Ready for feature assignment |
| **07** | `future-page-7` | `future-page-7` | `TAPE 07` | *Future Page 7* | `empty-cover.png` (`null`) | Ready for feature assignment |

---

## 4. Critical Technical Discoveries & Gotchas

### 4.1. The Sleeve Data Contract vs Fallback Auto-Cover
In [_next/static/immutable/chunks/1gvz9m-n0qmop.js](file:///c:/Projects/top/_next/static/immutable/chunks/1gvz9m-n0qmop.js):
- **Requirement**: The original codebase expected `e.sleeve` as an object:
  ```json
  "sleeve": {
    "kind": "image",
    "src": "/certificates/my-projects-tapecover-clean.png",
    "width": 1696,
    "height": 2528,
    "alt": "My Projects VHS cover",
    "focus": "$undefined"
  }
  ```
- **Gotcha**: If `sleeve` is passed simply as a string, `e.sleeve?.src` evaluates to `undefined`.
- **Consequence**: When `sleeve` is `undefined`, the engine triggers its fallback generator in `1gh2i6gkorm5q.js`, which:
  1. Applies `e.filter = "saturate(0.88) contrast(1.08) brightness(0.9)"` (severely dims artwork).
  2. Paints a top dark vignette gradient (`rgba(8,8,8, 0.78)` to 32% depth).
  3. Paints a bottom dark vignette gradient (`rgba(8,8,8, 0.88)` over lower 55%).
  4. Force-stamps the rainbow "PABIT HOME VIDEO" and "VHS" logos over the artwork.
- **Fix Applied**: Both [index.html](file:///c:/Projects/top/index.html) and [_next/static/immutable/chunks/1gvz9m-n0qmop.js](file:///c:/Projects/top/_next/static/immutable/chunks/1gvz9m-n0qmop.js) now support both direct string and object declarations (`sleeve: (e.sleeve?.src || (typeof e.sleeve === "string" ? e.sleeve : void 0))`).

### 4.2. Neutralizing Harsh Canvas Vignette (`drawWear`)
- Located in [_next/static/immutable/chunks/1gh2i6gkorm5q.js](file:///c:/Projects/top/_next/static/immutable/chunks/1gh2i6gkorm5q.js) (Module 599109):
  - Previously had a heavy radial dark vignette: `s.addColorStop(1, "rgba(10,6,2,0.35)")`.
  - Had 7 radial burn gradients scattering dark brown circles across the sleeve.
- **Fix Applied**: Neutralized the radial vignette and dark burns while keeping authentic edge wear, distress scuffs, and scratches around the borders.
- Active tape material lighting multiplier (`c.lit`) was tuned to `.20 + 1.05 * c.lit` to ensure the poster colors pop with vivid warmth.

### 4.3. CRT Layer Stacking & Z-Index Architecture
To achieve the authentic CRT TV effect, elements must strictly respect the depth stack:

| Layer | CSS Selector | Z-Index | Role / Description |
| :--- | :--- | :---: | :--- |
| **TV Bezel & Glass** | `.tv-glass` | `60` | Outer CRT glass reflection curvature |
| **3D WebGL Canvas** | `.vhs-canvas` | `30` | Three.js tape carousel (`pointer-events: none`) |
| **CRT Filter Overlay** | `.vhs-crt` | **`25`** | **Scanlines, RGB subpixels, grain, and roll beam** |
| **Interactive Header** | `.vhs-head` | `20` | PABIT logo, counter, navigation links |
| **Tape Captions** | `.vhs-caption` | **`20`** | **Title, description, and tape index (Under CRT)** |
| **Footer & Controls**| `.vhs-foot` | `20` | SAST clock, B&W switch, contact email |
| **Active Click Target**| `.vhs-open` | `1` | Invisible raycast proxy for tape click |

> [!IMPORTANT]
> Never set `.vhs-caption` to `z-index: 30` or higher. Keeping it at `z-index: 20` guarantees that `.vhs-crt-lines` (the scanline canvas) and `.grain` render **over** the text, embedding the captions directly into the CRT raster display.

### 4.4. Caption Typography & Chromatic Aberration
Defined in [styles.css](file:///c:/Projects/top/styles.css):
- **Font**: Monospace `var(--font-mono)` (`PPNeueMontrealMono_Medium`).
- **Title (`.vhs-title-link`)**:
  - Color: `rgba(236, 233, 225, 0.78)` (authentic vintage phosphor cream).
  - Hover: `#ffffff` (`opacity: 0.9`).
  - Text Shadow: `0 0 6px rgba(236, 233, 225, 0.4), -0.7px 0 rgba(255, 40, 70, 0.6), 0.7px 0 rgba(40, 150, 255, 0.6)` (RGB chromatic aberration with red fringe left, cyan fringe right).
- **Description (`.vhs-caption-desc`)**:
  - Color: `#ffffff` (crisp white with CRT scanline raster cuts).
- **Discipline / Index (`.vhs-caption-discipline`)**:
  - Color: `var(--ink-dim, rgba(236, 233, 225, 0.5))` (muted phosphor).

### 4.5. Dynamic Client Navigation
In [_next/static/immutable/chunks/1gvz9m-n0qmop.js](file:///c:/Projects/top/_next/static/immutable/chunks/1gvz9m-n0qmop.js):
- Original code routed clicks to `/work/${slug}`.
- Modified to route directly to `/${slug}` (e.g. `/future-page-1`), allowing tape clicks to open root-level section pages.

---

## 5. The "My Projects" Showcase Page

### 5.1. Sideways 3D Tape Deck & Stacked Editorial Architecture
The **My Projects** page (`/future-page-1` and `/my-projects`) has undergone a complete redesign matching Puneet's wireframe diagram:
- **Left Column (42% Width) — 3D Sideways Tape Carousel ([projects-arc-deck.js](file:///c:/Projects/top/projects-arc-deck.js))**:
  - Arranged along a vertical circular arc on the left side of the screen ($R = 3.8$, hub center to the left at $x = -3.96$).
  - Exactly 5 tapes visible at any time along the vertical arc ($[-2, -1, 0, 1, 2]$) with graceful opacity fading beyond $|dist| > 1.8$.
  - Uses exact homepage tape dimensions (`CASE: { w: 196, h: 130, t: 30 }`, `TAPE: { w: 187.5, h: 102.5, t: 25 }`), sleeve box extrusion with open insert side, dual cassette reels, magnetic tape packs, clear window, screws, and face sticker.
  - "Flipped Sideways": tapes lie horizontally (landscape 196mm wide by 130mm high), with the active center tape at $y = 0$ oriented completely horizontally (`rotZ = 0`) pointing right towards the content column.
  - Symmetrical arc curvature: top tapes ($y > 0$) tilt downwards along the arc; bottom tapes ($y < 0$) tilt upwards along the arc.
  - Scale calibrated to `TAPE_SCALE = 0.0070`, keeping tapes large, crisp, and prominent without clipping against the TV bezel or overlapping content.
  - **Homepage Spring Physics & Motion Engine**:
    - `springTo(currentOffset, vel, targetOffset, dt, 7.5)` for critically damped harmonic spring interpolation.
    - `settleSlot` slot snapping and `releaseSpeed` fling release.
    - Discrete 1-notch = 1-tape mouse wheel scrolling along the vertical axis ($\Delta Y$).
    - Vertical dragging with fluid momentum.
    - Movement banking/tilt: tapes lean dynamically into movement (`moveTiltZ` and `moveTiltX`).
    - Cursor look-at tracking: active center tape tracks the cursor across the entire window with smooth 3D tilt.
    - Cassette peek animation (`drive.out`): cassette tape peeks smoothly out of the sleeve to the right when active and resting.
    - **True Consistent Colors (Zero Glare)**: Directional lights and specular glare removed; tape artwork renders using unlit `MeshBasicMaterial` with neutral ambient lighting (`1.0`), ensuring 100% true, consistent original colors with zero bleaching or angle-dependent washout.
- **Right Column (58% Width) — Stacked Borderless Editorial Showcase**:
  - Positioned to the right of the tape deck (`left: 42%; right: var(--margin); top: calc(68px + var(--pad-y)); bottom: calc(56px + var(--pad-y));`).
  - **100% Borderless Style**: Strictly adheres to the requirement that layout enclosures in the wireframe represent structural positioning only — zero borders, zero background boxes, zero card containers.
  - **Top: Title Block & Exact Hover Bounds**:
    - `[TAPE 01]`, clickable project title linking directly to work page (`href="${p.workUrl}"`), and discipline metadata.
    - Styled with authentic vintage phosphor off-white (`#ece9e1`) and CRT red/cyan chromatic aberration shadows.
    - Strict pointer bounds (`line-height: 1.0`, `pointer-events: none` on badges/containers) ensuring hover activates only when cursor is directly over the title text.
  - **Upper Block: Interactive Hover-to-Expand Preview Image**:
    - Default collapsed state: cropped cinematic banner (`clamp(125px, 18vh, 160px)`).
    - On Hover: smoothly expands to full reveal (`clamp(210px, 29vh, 250px)`), recentering the photo and smoothly pushing down the description text below via flexbox animation.
  - **Lower Block: Description & Metadata**:
    - Metadata grid: 4 columns (`[CLIENT]`, `[YEAR]`, `[SERVICES]`, `[RESULTS]`) in monospace phosphor typography.
    - Story description: lead headline and summary paragraph.
    - Action CTA link: `Visit Work Page [←]` linking to corresponding work page.
- **Right-Aligned CRT Perspective Curvature & Taper**:
  - Replaces symmetric barrel distortion with authentic right-aligned CRT monitor geometry matching physical curved glass.
  - Left end (near tapes & monitor crest) is larger, taller, and straight ($dx=0, dy=0$).
  - As content extends to the right edge, it tapers smaller: top edge slopes downward, bottom edge slopes upward, and the right edge curves inward into perspective.
- **Interactive Navigation**:
  - Direct 3D raycast click on center tape immediately navigates to its work page; clicking side tapes smoothly rotates them to the center. Clickable title and photo frame also navigate to the work page.

---

## 6. Key File Index

| File Path | Description |
| :--- | :--- |
| [index.html](file:///c:/Projects/top/index.html) | Homepage pre-rendered SSR markup with serialized tape state. |
| [styles.css](file:///c:/Projects/top/styles.css) | Core CSS design system, typography tokens, CRT scanline rules, and captions. |
| [projects-data.js](file:///c:/Projects/top/projects-data.js) | Canonical data store for all project case studies, shots, sections, and metadata. |
| [app-router.js](file:///c:/Projects/top/app-router.js) | Client-side navigation dispatcher and view transition handler. |
| [_next/static/immutable/chunks/1gh2i6gkorm5q.js](file:///c:/Projects/top/_next/static/immutable/chunks/1gh2i6gkorm5q.js) | Three.js WebGL tape carousel, `BENT_CANVAS` CRT shader, and `drawWear` routine. |
| [_next/static/immutable/chunks/1gvz9m-n0qmop.js](file:///c:/Projects/top/_next/static/immutable/chunks/1gvz9m-n0qmop.js) | Next.js hydration bundle, tape click routing (`/${slug}`), and intro animations. |
| [certificates/my-projects-tapecover-clean.png](file:///c:/Projects/top/certificates/my-projects-tapecover-clean.png) | High-res custom tape sleeve artwork for Tape 01 ("My Projects"). |
| [scratch/test_home_updated.js](file:///c:/Projects/top/scratch/test_home_updated.js) | Edge headless CDP automation script for visual testing and regression screenshots. |
| [scratch/test_click_nav.js](file:///c:/Projects/top/scratch/test_click_nav.js) | Automated test for validating tape clickability and navigation targets. |

---

## 7. Development & Verification Workflow

```bash
# 1. Start the local server/ start the website
node server.js

# 2. Capture a fresh headless screenshot of the homepage
node scratch/test_home_updated.js

# 3. Capture a high-magnification crop of the caption & scanlines
node scratch/check_zoom.js

# 4. Verify tape navigation to future-page-1 / my-projects
node scratch/test_click_nav.js
```

> [!TIP]
> Always verify text changes under the `.vhs-crt-lines` canvas. If any text appears too crisp or modern, check its `z-index` relative to `.vhs-crt` (`z-index: 25`).
