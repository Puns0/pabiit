# Project Context & Development Log: PABIT

## 1. Executive Summary & Mission
This codebase is a high-fidelity retro CRT / VHS styled portfolio website for **PABIT Operations**. It simulates an authentic physical CRT monitor terminal featuring custom scanline shaders, barrel distortion, tape deck carousel navigation, phosphor glow, audio/video playback, and an interactive 3D wireframe showcase globe for editorial work on the **News Watch** page (`/news-watch`).

This document serves as the exhaustive single source of truth for the project's technical architecture, recent feature developments, exact mathematical constraints, interaction physics, and roadmap for future iterations.

---

## 2. Global Architecture & Repository Map

### 2.1 File Structure & System Responsibilities
```
c:\Projects\top\
├── server.js                 # Standalone Node.js static & clean-URL rewrite server (port 3000)
├── index.html                # Home page: VHS carousel deck, CRT frame, TV glass overlays
├── app-router.js             # Client-side router handling instantaneous & animated page switches
├── styles.css                # Global CRT design tokens, scanline canvas, typography, responsive rules
├── projects-data.js          # Canonical database of portfolio projects, videos, images, metadata
├── project-view.js           # Modal & standalone detail view renderer for case studies
├── profile-sleeve.js         # Interactive VHS sleeve 3D tilt/hover physics on the Profile page
│
├── news-watch/               # News Watch editorial showcase route
│   └── index.html            # News Watch page markup, HUD overlays, CRT bezel, SVG icons
├── news-watch-globe.js       # Core 3D engine: Three.js globe wireframe, text ribbon, project cards
│
├── work/                     # Individual project pages and case studies
├── profile/                  # Bio, resume, profile VHS sleeve
├── certificates/             # Credentials, awards, and certifications
├── brand/                    # Brand assets, logos, TV glass textures, CRT masks
├── assets/vendor/three.min.js# Bundled Three.js WebGL library
└── scratch/                  # CDP automated test scripts, screenshots, and visual regression tools
```

### 2.2 Server & Runtime Environment
- **Server**: Node.js static server in [`server.js`](file:///c:/Projects/top/server.js).
- **Port**: `http://localhost:3000`.
- **Clean URL Resolution**: Automatically maps `/news-watch` $\to$ `/news-watch/index.html`, `/profile` $\to$ `/profile/index.html`, etc.
- **Process Management**: Runs in the background under task identifier `task-11`. Can be restarted at any time via:
  ```powershell
  node server.js
  ```

---

## 3. News Watch 3D Showcase Globe Deep Dive

The News Watch page (`/news-watch`) is built in [`news-watch-globe.js`](file:///c:/Projects/top/news-watch-globe.js) using Three.js and custom GLSL vertex/fragment shaders. It consists of three decoupled 3D layers rendered into a single WebGL canvas:

```
                          ┌───────────────────────────┐
                          │   Scene (PerspectiveCam)  │
                          └─────────────┬─────────────┘
                                        │
         ┌──────────────────────────────┼──────────────────────────────┐
         ▼                              ▼                              ▼
 ┌────────────────┐            ┌─────────────────┐            ┌──────────────────┐
 │ globeWireGroup │            │   ribbonGroup   │            │   screenGroup    │
 │ (Wireframe)    │            │  (Text Ribbon)  │            │ (Project Cards)  │
 ├────────────────┤            ├─────────────────┤            ├──────────────────┤
 │ • 12 Meridians │            │ • Dynamic 2D    │            │ • 58 Orbit Cards │
 │ • 7 Latitudes  │            │   Canvas Text   │            │ • Bent mesh      │
 │ • Polar Axis   │            │ • Shader wrap   │            │ • Raycasting     │
 │ • Zero Z-Roll  │            │ • Zero Z-Roll   │            │ • Free 3D Quat   │
 └────────────────┘            └─────────────────┘            └──────────────────┘
```

---

### 3.1 Component 1: Globe Wireframe (`globeWireGroup`)
- **Radius**: `globeRadius = 3.2` world units.
- **Longitude Meridians**: 12 circular line loops (`THREE.LineLoop`) spaced evenly around the polar axis every $15^\circ$ ($0^\circ, 15^\circ, 30^\circ, \dots, 165^\circ$).
- **Latitude Rings**: 7 circular line loops positioned at exact inclinations:
  $$\text{Latitudes} = [-60^\circ, -36^\circ, -12^\circ, +12^\circ, +36^\circ, +58^\circ, +75^\circ]$$
  - The equatorial band is bounded by the pair at $\mathbf{-12^\circ}$ and $\mathbf{+12^\circ}$.
- **Radar Intro & Sweep**:
  - Radial scanning lines expand outwards during intro seconds $[0.0, 2.2\text{s}]$.
  - Horizontal latitude rings drop into place using smooth cubic interpolation.
  - Polar flare sprites pulse subtly at the North and South poles.

---

### 3.2 Component 2: Equator Text Ribbon (`ribbonGroup`)

#### Dynamic Canvas Typography Generation
The text "NEWS WATCH" is drawn dynamically to an offscreen HTML5 canvas using the brand typeface `'display'` (136px) with condensed tracking:
- **Font**: `400 136px 'display', 'Times New Roman', Georgia, serif`
- **Letter Spacing**: `6px` via `ctx.letterSpacing = "6px"`
- **Horizontal Expansion**: `scaleX = 1.08`, `scaleY = 1.0` to stretch wide across the cylinder and eliminate vacant dead gaps.
- **Two Textures Generated**:
  1. `baseTex`: Crisp white lettering with sharp antialiasing.
  2. `glowTex`: Multi-pass feathered drop shadow (`shadowBlur = 36, 18, 9` with `rgba(255, 252, 245, 0.95)`).

#### Precise Latitude Sizing & 0.5 cm Physical Margin
The user required that the font size fit directly between the two equatorial latitude rings ($\pm 12^\circ$) with an exact **$0.5\text{ cm}$ gap/offset** on both top and bottom across varying viewports.

1. **Equatorial Latitude Delta in World Units**:
   $$\Delta Y_{\text{lat}} = 2 \cdot R_{\text{globe}} \cdot \sin(12^\circ) = 2 \cdot 3.2 \cdot 0.20791 = 1.3306\text{ units}$$
2. **Physical $0.5\text{ cm}$ to Screen Pixels**:
   Standard CSS physical conversion: $1\text{ in} = 2.54\text{ cm} = 96\text{ px}$.
   $$\text{halfCmInPx} = 0.5 \cdot \frac{96}{2.54} \approx 18.8976\text{ px}$$
3. **Screen Pixels to World Height Conversion**:
   $$\text{visibleHeight} = 2 \cdot Z_{\text{cam}} \cdot \tan\left(\frac{\text{vFOV}}{2}\right)$$
   $$\text{gapInWorld} = \text{halfCmInPx} \cdot \left(\frac{\text{visibleHeight}}{\text{containerHeight}}\right)$$
4. **Target Banner Dimensions**:
   $$\text{targetTextHeight} = \max\left(0.2, \Delta Y_{\text{lat}} - 2 \cdot \text{gapInWorld}\right) \approx 0.62\text{ units}$$
   $$\text{bannerHeight} = \frac{\text{targetTextHeight}}{\text{textShareY}}, \quad \text{bannerWidth} = \text{bannerHeight} \cdot \text{aspectRatio}$$

#### Cylindrical Shader Wrap & Dual-Face Luminescence
The text banner starts as a flat plane during the intro zoom ($t < 1.4\text{s}$) and curls into a cylinder of radius $R_{\text{ribbon}} = 1.08 \cdot R_{\text{globe}}$ using `ribbonVertexShader`:
```glsl
// Cylindrical bend vertex calculation
float theta = (position.x / bannerWidth) * (bannerWidth / uRadius);
vec3 bentPos = vec3(sin(theta) * uRadius, position.y, cos(theta) * uRadius - uRadius);
vec3 finalPos = mix(position, bentPos, uBend);
```

In `ribbonFragmentShader`, back-face culling is replaced with custom luminance rendering:
```glsl
// gl_FrontFacing separation
float side = gl_FrontFacing ? 1.0 : uBack;
float a = t.a * uOpacity * side;
if (a < 0.003) discard;
vec3 col = gl_FrontFacing ? uColor : (uColor * vec3(0.60, 0.60, 0.65));
gl_FragColor = vec4(col * t.rgb, a);
```
- **Front Side**: Full white brilliance (`uOpacity = 1.0`, glow bloom).
- **Far Side**: Muted soft grey luminescence (`uBack = 0.35` base, `0.28` glow).
- **Segment 1 (180° opposite)**: Fades in smoothly at $[3.4\text{s}, 4.2\text{s}]$ so both front and rear text rings are visible simultaneously.

---

### 3.3 Component 3: Project Screen Cards (`screenGroup`)
- **Count**: 58 cards distributed across the sphere using a Fibonacci / Golden Spiral spherical lattice.
- **Mesh Deformation**: Each card plane is bent to match the sphere's surface curvature.
- **Materials**: Canvas textures derived from [`projects-data.js`](file:///c:/Projects/top/projects-data.js).
- **Interactive Lightbox Modal (`pjZoom`)**:
  - Raycaster detects hover and click on any project card.
  - On click, card expands into a full-screen CRT showcase modal with genuine barrel curvature distortion and CRT scanlines.
  - Supports video playback and high-res imagery.
- **Rotation Freedom**: **Retains full free 3D quaternion rotation** (`screenGroup.quaternion.premultiply(...)`). Must **NEVER** be constrained to 2 axes.

---

## 4. Strict 2-Axis Motion Architecture

### 4.1 The Constraint Rule
The user explicitly specified:
> *"I want the globe and the text ribbon to be rotating in only those axes. The globe and text can either roll towards the screen or far, OR it can spin like earth left to right or right to left. It cannot tilt in any other way. Only images have full free movement."*

| Entity | Pitch (X-Axis) | Yaw (Y-Axis) | Roll (Z-Axis / Tilt) | 3D Quaternion Free Motion |
| :--- | :--- | :--- | :--- | :--- |
| **Globe Wireframe** (`globeWireGroup`) | **Enabled** (Rolls toward/away) | **Enabled** (Spins left/right) | **Strictly Locked ($0^\circ$)** | **Disabled** |
| **Text Ribbon** (`ribbonGroup`) | **Enabled** (Synchronized with globe) | **Enabled** (Spins along equator) | **Strictly Locked ($0^\circ$)** | **Disabled** |
| **Project Cards** (`screenGroup`) | **Enabled** | **Enabled** | **Enabled** | **Enabled (Full Free 3D)** |

### 4.2 Why Euler `'XYZ'` and Not Quaternion Premultiplication
Previously, rotating `globeWireGroup` via `quaternion.premultiply(qPitch).premultiply(qYaw)` caused **quaternion drift / gimbal steering wheel tilt**:
- As pitch changed, subsequent yaw rotations occurred around the rotated local axis rather than the world vertical axis.
- Over time, the equator banked diagonally, causing the text ribbon to tilt sideways like a steering wheel.

**The Solution**:
Enforce Euler rotation order `'XYZ'` and explicitly set $Z \equiv 0$:
```javascript
globeWireGroup.rotation.order = 'XYZ';
globeWireGroup.rotation.set(globePitch, globeYaw, 0);

ribbonGroup.rotation.order = 'XYZ';
ribbonGroup.rotation.set(ribbonPitch, ribbonYaw, 0);
```
- In `'XYZ'` order, rotation around $X$ (Pitch) is applied, then $Y$ (Yaw), then $Z$ (Roll).
- Setting $Z = 0$ guarantees that **no banking or diagonal tilt can ever occur mathematically**.
- The North and South poles remain permanently bound to the vertical centerline plane.

---

### 4.3 Perspective Alignment: The "Directly Behind and Above" Geometry
The user required:
> *"The text which goes behind should be directly behind the text in front. It should be behind and above such that I can still read the mirrored text in the back side."*

#### Why Pitch Cannot Be Zero
- If $\text{Pitch} = 0^\circ$, the front text and back text are at the exact same vertical plane ($Y = 0$). The front text completely blocks the back text.
- By maintaining a resting pitch angle of $\theta_0 = 0.14\text{ rad}$ ($\approx 8^\circ$):
  - Front text ($Z > 0$): $Y_{\text{front}} = -R \cdot \sin(0.14) \approx -0.45\text{ units}$.
  - Back text ($Z < 0$): $Y_{\text{back}} = +R \cdot \sin(0.14) \approx +0.45\text{ units}$.
  - Vertical offset: $\Delta Y = Y_{\text{back}} - Y_{\text{front}} \approx 0.70\text{ units}$.
- This places the rear text **directly behind and above** the front text. The user looking through the wireframe sees the mirrored `HCTAW SWEN` glowing clearly above the front text banner.

---

### 4.4 Drag & Interaction Direction Rules
1. **Horizontal Drag ($dX$)**:
   - **Globe Wireframe**: Turns in the **OPPOSITE** direction of the mouse (`globeYaw -= dYaw`).
   - **Text Ribbon**: Turns in the **OPPOSITE** direction (`ribbonYaw -= dYaw`).
   - **Project Cards**: Moves in the **SAME** direction as the mouse (`+dYaw`).
2. **Vertical Drag ($dY$)**:
   - **Globe Wireframe**: Follows the mouse in the **SAME** direction (`globePitch += dPitch`).
   - **Text Ribbon**: Follows the mouse in the **SAME** direction (`ribbonPitch = globePitch`).
   - **Project Cards**: Follows the mouse vertically in 3D.
3. **Idle Physics**:
   - Globe rotates from right to left (`-frameDYaw`).
   - Text ribbon rotates from right to left slightly faster ($1.35\times$: `ribbonYaw -= frameDYaw * 1.35`).
   - Cards orbit counter-clockwise from left to right (`+frameDYaw`).
   - Hovering over any card reduces rotational velocity to $25\%$ (`slowTarget = 0.25`).
   - After $4.5\text{s}$ of idle time, pitch smoothly auto-realigns to $0.14\text{ rad}$, and card poles re-orient upright.

---

## 5. Development History & Iteration Log

### Iteration 1: Font Sizing & 0.5 cm Equatorial Latitude Gap
- **Issue**: "NEWS WATCH" text was excessively large and tall, overflowing the equator and colliding with higher latitudes.
- **Solution**:
  - Implemented dynamic calculation deriving text height from the distance between $\pm 12^\circ$ latitudes minus $2 \times (0.5\text{ cm})$.
  - Scaled offscreen canvas to `136px 'display'` with `padY = 32px`, yielding a precise fit of $\approx 0.62$ world units.

### Iteration 2: Tracking Width & Far-Side Luminescence
- **Issue**: Text left large empty voids along the ribbon cylinder; text on the far side disappeared or looked flat.
- **Solution**:
  - Injected `letterSpacing = "6px"` and horizontal expanse `scaleX = 1.08`.
  - Added dual repeating segments ($180^\circ$ apart) with custom `gl_FrontFacing` shader logic delivering soft luminescence (`uBack = 0.35` base, `0.28` glow).

### Iteration 3: Inverted Horizontal & Direct Vertical Dragging
- **Issue**: Globe drag behavior needed inverted horizontal movement (mouse right $\to$ globe turns left) but normal vertical movement (mouse up $\to$ globe rolls up).
- **Solution**:
  - Decoupled `dragDYaw` and `dragDPitch` in the pointer move event.
  - Globe and ribbon apply `-dYaw` and `+dPitch`; project cards apply `+dYaw` and `+dPitch`.

### Iteration 4: Strict 2-Axis Motion & Zero Z-Roll
- **Issue**: Free 3D quaternion rotation caused the globe and ribbon to bank diagonally like a tilted steering wheel, violating the user's diagram.
- **Solution**:
  - Switched `globeWireGroup` and `ribbonGroup` to Euler `'XYZ'` rotation.
  - Set `rotation.set(pitch, yaw, 0)` every frame.
  - Verified mathematically and visually that roll around $Z$ remains identically zero.
  - Kept `screenGroup` on full 3D quaternions.

### Iteration 5: Work-Page Parity (Inertia Physics, Enhanced Curvature, CRT Curve Zoom)
- **Feature Parity**:
  1. **Critically Damped Inertia Physics**: Ported the exact exponential easing (`(1 - Math.exp(-easeRate * dt))` with `easeRate = isDragging ? 24 : 7.5`) and coasting momentum friction decay ($\tau = 0.35\text{s}$) from [`project-view.js`](file:///c:/Projects/top/project-view.js). The globe, ribbon, and orbit cards now glide with identical luxurious physical hand weight and coasting inertia during dragging and wheel scrolling.
  2. **Enhanced Spherical Curvature**: Increased the card wrap curvature ($R_{\text{curve}} = 0.45 \cdot R_{\text{orbit}}$, subdivs $32 \times 24$), curving project screens noticeably around the globe like authentic curved CRT glass monitors floating in orbit.
  3. **Smooth CRT Curve Lightbox Zoom**: Slower coupled exponential easing (`aim` at 22, `cur` at 7.0) covering the CRT TV borders, retaining the CRT barrel bend displacement map during closure, and progressively blending the underlying 3D mesh opacity so it smoothly rejoins the globe and merges back into the CRT effect without popping.

---

## 6. Verification Suite & Diagnostic Scripts

Automated Headless Edge Chrome DevTools Protocol (CDP) scripts are maintained in [`scratch/`](file:///c:/Projects/top/scratch):

```powershell
# 1. Capture intro text zoom (1.4s) and settled orbiting ribbon (7.0s)
node scratch/capture-text-size.js

# 2. Simulate vertical upward drag (verifying pitch roll towards screen)
node scratch/test-drag-vertical.js

# 3. Simulate horizontal left-to-right drag (verifying inverted yaw spin)
node scratch/test-drag-horizontal.js
```

### Visual Verification Points
- `scratch/nw_globe_spacing.png`: Confirms the $0.5\text{ cm}$ margin between text edges and $\pm 12^\circ$ latitudes, as well as the glowing `HCTAW SWEN` mirrored text positioned directly behind and above.
- `scratch/nw_dragged_vertical.png`: Confirms that dragging vertically rolls the globe up/down with zero lateral tilt.
- `scratch/nw_dragged_horizontal.png`: Confirms that dragging horizontally spins the globe left/right with the polar axis remaining perfectly vertical.

---

## 7. Roadmap & Recommendations for Further Development

### 1. Viewport & Mobile Touch Refinements
- **Touch Gestures**: Verify that two-finger pinch-to-zoom does not disrupt the fixed camera distance or corrupt the 2-axis Euler angles.
- **Mobile Latitude Gap**: On narrow mobile screens ($W < 480\text{px}$), verify that the $0.5\text{ cm}$ margin does not excessively shrink the text height below readable threshold ($< 12\text{px}$). A `Math.max(0.35, targetTextHeight)` clamp is currently in place.

### 2. Audio & CRT Sound Effects
- Connect audio cues to the tape deck and globe:
  - CRT flyback hum / power capacitor buzz on initial intro.
  - Tape cassette click on project card selection.
  - Subtle rotational inertia friction sound during rapid mouse drags.

### 3. Performance & GPU Throttling
- **Canvas DPR Capping**: `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))` is configured. Ensure that mobile devices cap at 1.5 to preserve 60 FPS under CRT barrel shaders.
- **Texture Garbage Collection**: Ensure that textures created in `generateNewsWatchTextures()` are properly disposed if the page is unmounted via `app-router.js`.

### 4. Backlog / Quick Adjustments Reference
- To tweak text horizontal width: Adjust `scaleX` (currently `1.08`) and `letterSpacing` (currently `"6px"`) in [`news-watch-globe.js#L322`](file:///c:/Projects/top/news-watch-globe.js#L322).
- To tweak vertical separation between front and rear text: Adjust resting pitch `0.14` in [`news-watch-globe.js#L1515`](file:///c:/Projects/top/news-watch-globe.js#L1515) and [`#L1602`](file:///c:/Projects/top/news-watch-globe.js#L1602).
- To tweak far-side glow intensity: Adjust `uBack` uniform (currently `0.35` for base and `0.28` for glow) in [`news-watch-globe.js#L1501`](file:///c:/Projects/top/news-watch-globe.js#L1501).

---

## 8. Iteration 5: Smooth Inertia Physics, Enhanced Curvature & Pick-Out Lightbox

### 8.1 Physical Inertia & Coasting
- **Exponential Easing**: Ported critically damped exponential smoothing `(1 - Math.exp(-easeRate * dt))` with `easeRate = 24` during active dragging (1:1 direct tracking) and `easeRate = 7.5` when coasting or wheel scrolling.
- **Momentum Decay**: Kinetic fling decays smoothly over $\tau = 0.35\text{s}$ (`momentum *= Math.exp(-dt / 0.35)`).

### 8.2 Enhanced Card Curvature
- Card spherical deformation radius was deepened from the orbit radius to `cardCurveRadius = orbitRadius * 0.45` with increased subdivision mesh resolution ($32 \times 24$ vertices).

### 8.3 "Picked-Out" Inspection & Zero-Duplicate Return Flight
- **Inspection Invisibility**: When clicked, `cardZoomOpacityMult` for the target card is set to `0`, making the 3D card on the globe completely invisible. The image feels physically lifted off the sphere to inspect in full-screen.
- **Return Transit**: During the closing animation, the modal shrinks along the CRT barrel curve (`setZoomBend(1 - s)`). The 3D card on the globe remains **100% invisible (`opacity = 0`, `visible = false`) throughout the return flight**, preventing any premature duplicate image on the globe.
- **Touchdown Landing**: Only when `finalizeClose()` executes upon settling do we reset `activeZoomIndex = -1`, cleanly revealing the card back in its exact position on the globe.

### 8.4 Continuous Orbit Rotation During Interaction
- **Persistent Baseline Spin**: The natural orbital rotation (`targetYaw += idleSpeed * dt`) remains active at all times when the full-screen modal is not open. Interacting (hovering, pointer down, dragging, holding, or wheel scrolling) does not freeze the rotation.
- **Additive Drag Dynamics**: Dragging is additive on top of the continuous spin. Moving with the rotation accelerates it ("moving it more"), dragging against it counteracts or reverses it ("resisting the rotation"), and simply holding down the cursor allows the globe to continue rotating naturally underneath.


