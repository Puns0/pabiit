# SPEC.md — "Static Memory (SRAM)" interactive web presentation

Course: Computer Organization (COA), 2nd-year CSE.
Format: a single static website that works as a presentation. Slides are full-screen sections with animations, scroll-driven scenes, hover highlights and interactive simulations.
This file is the single source of truth. Every build prompt refers to a section of this file. If a prompt and this file disagree, the prompt wins for that slide only.

---------------------------------------------------------------------

## 0. HOW TO USE THIS SPEC (for the AI agent)

Revision 2 (Section 10) overrides Section 8 where they conflict.

1. Build order: Prompt 0 builds the skeleton (empty slides, global styling, navigation). After that, each prompt fills in exactly ONE slide. Do not touch other slides unless a prompt says so.
2. Never invent facts. Every number, definition and claim on a slide must come from Section 2 (Facts Register) or from the slide's own spec. If something you want to show is not in the spec, leave it out or ask.
3. Keep styling consistent: use ONLY the design tokens and components from Section 4. Do not introduce new colors, fonts or shadow styles.
4. Simulations must be correct first, pretty second. Use the shared model in Section 6 so all sims agree with each other.
5. After finishing a slide, run its "Acceptance checklist" and fix failures before stopping.

---------------------------------------------------------------------

## 1. PRODUCT BRIEF

- Topic: Static Memory = SRAM (Static RAM).
- Audience: college classmates, mixed ability. Some know almost nothing about how computers work. Tone must be "nobody ever showed us this", never "you don't know this". No talking down.
- Goal 1: explain SRAM properly (cell, read/write, array, timing, SRAM vs DRAM, expansion, variants, applications, limitations).
- Goal 2: give the room a spark about how computers really work, through a subtle recurring thread called "Behind the screen" (six sticky-note callouts, Section 7). It is NOT a section.
- Presenter: one person, presenting live from a laptop on a projector. Possibly offline, so the site must work with no internet (Section 3).
- Scope control: do NOT go deep into cache mapping (direct/associative/set-associative). Do NOT go into transistor physics beyond what is in this spec. Keep it about SRAM.
- Length: 13 content sections plus a cover. Two sections are optional and can be hidden in "lite mode": s07 (Timing) and s10 (Variants).

---------------------------------------------------------------------

## 2. FACTS REGISTER (the only facts allowed on slides)

Numbers marked ≈ are typical, order-of-magnitude figures. On any slide that shows them, add the small mono caption "typical values, vary by hardware".

F1. A standard SRAM cell is the 6T cell: 6 MOSFETs. Four form two cross-coupled inverters (2 PMOS pull-ups + 2 NMOS pull-downs); two NMOS are access transistors that connect the cell to the bit lines, controlled by the word line.
F2. The two cross-coupled inverters form a bistable circuit with two stable states (Q=1/Q̄=0 or Q=0/Q̄=1). It stores 1 bit and keeps it as long as power is applied, with no refresh.
F3. SRAM is volatile: it loses its contents when power is removed. On power-up, the cell settles into an unpredictable state (not the old data). Flash (pen drives, SSDs, phone storage) is non-volatile.
F4. DRAM cell = 1 transistor + 1 capacitor (1T1C). The capacitor charge leaks, so DRAM must be refreshed periodically; the standard refresh interval for DDR DRAM is ≈ 64 ms. A DRAM read is destructive and the value must be restored. An SRAM read is non-destructive.
F5. Per bit, an SRAM cell is much larger than a DRAM cell (roughly an order of magnitude larger area), so SRAM is lower density and higher cost per bit, but faster.
F6. Read (classic 6T): bit lines BL and BL̄ are precharged high; the word line goes high; the side of the cell storing 0 pulls its bit line down slightly; a sense amplifier detects the small voltage difference (order of ≈100 mV) and amplifies it to a full logic level; the word line goes low.
F7. Write: write drivers force BL and BL̄ to opposite full levels; the word line goes high; the access transistor on the side to be pulled low must overpower the PMOS pull-up of that side; once the internal node crosses the other inverter's switching threshold, the latch flips and holds the new value. With WL low, the cell ignores the bit lines.
F8. Array: address decoder turns n address bits into 2ⁿ word lines; capacity = 2ⁿ words × m bits per word. Control pins: CS (chip select), R/W (or WE), data bus D0..D(m−1) (tri-state; high-impedance when the chip is not selected). Datasheets usually show CS and WE as active-low (CS̄, WE̅).
F9. Access time = time from a valid address until valid data appears at the output. Cycle time = minimum time between the start of one operation and the start of the next. Cycle time ≥ access time. In asynchronous SRAM they are essentially equal; DRAM's cycle time is notably longer than its access time because of precharge/restore. Max operations per second = 1 / cycle time (e.g. 10 ns cycle → 100 million operations per second).
F10. Memory expansion: word-size expansion = chips side by side sharing address, CS and R/W, each supplying part of the data bus. Capacity expansion = chips stacked, upper address bits go into a decoder that drives each chip's CS. Example: 4K×8 from 1K×4 needs (4K/1K) × (8/4) = 4 × 2 = 8 chips; 1K needs 10 address lines (A0–A9); 4K needs 12 (A0–A11); A10–A11 feed a 2-to-4 decoder. Address map: 000h–3FFh, 400h–7FFh, 800h–BFFh, C00h–FFFh.
F11. Variants: asynchronous SRAM (no clock; output follows address changes); synchronous SRAM (clocked; inputs registered; pipelined variants exist); burst SRAM (internal counter produces the next addresses after the first; a burst of 4 words is typical). 8T SRAM adds a separate read port (2 extra transistors), improving read stability at low voltage. nvSRAM pairs each SRAM cell with a non-volatile element so data can be saved when power is lost and restored at power-up.
F12. Where SRAM is used: CPU caches (L1, L2, L3); on-chip register file / fast on-chip storage; FPGA block RAM (and in most SRAM-based FPGAs, the configuration itself is stored in SRAM and must be reloaded at power-up); microcontroller on-chip RAM (example: ATmega328P on Arduino Uno = 2 KB SRAM, 32 KB flash, 1 KB EEPROM); buffers and lookup tables in network equipment such as routers and switches.
F13. Hierarchy (typical): registers (under 1 KB of architectural registers on a typical CPU, ≈0.3 ns), L1 cache (tens of KB per core, ≈1 ns), L2 (hundreds of KB to a few MB, ≈4 ns), L3 (several to tens of MB, ≈10–20 ns), DRAM main memory (GBs, ≈100 ns), SSD (hundreds of GB to TB, ≈100 µs), HDD (≈10 ms), network round trip across continents (≈150 ms). Caches are SRAM. Main memory is DRAM. Storage is flash (SSD/phone) or magnetic (HDD).
F14. "Speed in human time" scale: pretend 1 ns = 1 second. L1 ≈ 1 s; L2 ≈ 4 s; L3 ≈ 15 s; DRAM ≈ 100 s (≈ 1 min 40 s); SSD ≈ 10⁵ s ≈ 1.2 days; HDD ≈ 10⁷ s ≈ 116 days (≈ 4 months); cross-continent network ≈ 1.5×10⁸ s ≈ 4.8 years. (Computed from F13.)
F15. Cost of SRAM, worked example: 1 GB = 2³⁰ bytes = 8,589,934,592 bits. × 6 transistors = 51,539,607,552 ≈ 51.5 billion transistors, for the storage cells alone (not counting decoders, sense amps, wiring). For comparison: Apple A17 Pro (phone chip) ≈ 19 billion transistors total; NVIDIA H100 (data-centre GPU) ≈ 80 billion.
F16. Limitations: large cell area; standby leakage current (power burned even when idle); high cost per bit; soft errors (a particle strike, e.g. alpha particle or cosmic-ray neutron, can flip a stored bit). Mitigation: parity (detects any odd number of flipped bits) and ECC (SECDED: corrects 1-bit errors, detects 2-bit errors).
F17. When you open an app, the OS copies the parts of its code/data it needs from storage (flash) into RAM (DRAM). The CPU then pulls what it is using into cache (SRAM) and registers. A minimized app usually stays in RAM so it resumes fast. Swiping an app away usually ends its process and frees its RAM, so the next launch loads from storage again. (Behaviour varies slightly by OS and by memory pressure.)
F18. "RAM" in everyday speech means main memory = DRAM, which is the slower memory. The fast memory (SRAM) is hidden inside the CPU chip.
F19. On Windows 10/11, Task Manager → Performance → CPU shows the L1, L2 and L3 cache sizes of the CPU (real SRAM).
F20. Streaming video is a file stored on servers in data centres (often copied to servers nearer to viewers). The player downloads it in chunks and keeps a short buffer (seconds to tens of seconds) in memory. A buffer is a small fast memory between a slow source and a fast consumer, the same idea as a cache.
F21. The physical internet is mostly fibre-optic cable. Undersea cables carry the vast majority (commonly cited as over 95%) of intercontinental data. Light in fibre travels at about two-thirds of its speed in vacuum (≈200,000 km/s).
F22. ASCII: 'S' = 0x53, 'R' = 0x52, 'A' = 0x41, 'M' = 0x4D.
F23. Reference books (for the last slide): Hamacher, Vranesic, Zaky — Computer Organization and Embedded Systems; Patterson & Hennessy — Computer Organization and Design; M. Morris Mano — Computer System Architecture; Weste & Harris — CMOS VLSI Design.

---------------------------------------------------------------------

## 3. TECH STACK AND FILE STRUCTURE

- Plain HTML + CSS + vanilla JavaScript (ES modules). Inline SVG for all diagrams. No React/Vue/build step. Optional: GSAP + ScrollTrigger vendored locally in /vendor (no CDN).
- MUST run offline: no CDN links, no web-font links. Download and self-host fonts as .woff2 in /assets/fonts.
- Open by double-clicking index.html OR via a local static server. (If ES modules fail on file://, put everything in classic scripts instead. Prefer classic scripts to avoid the problem.)
- Structure:

```
/index.html                 all 15 <section class="slide" id="s00".."s14"> (cover + 13 content sections + closing)
/css/tokens.css             design tokens (Section 4)
/css/base.css               reset, typography, layout, slide frame
/css/components.css         sticky note, cards, buttons, switches, tables, tooltips
/css/slides/sXX.css         one file per slide (only slide-specific rules)
/js/core.js                 navigation, hash routing, progress, keyboard, lite mode, reduced motion
/js/sram-model.js           shared SRAM model (Section 6)
/js/sticky.js               "Behind the screen" component (Section 7)
/js/slides/sXX.js           one file per slide, exposes init() and destroy()
/assets/fonts, /assets/svg
/SPEC.md
```

- Each slide module exposes `init(sectionEl)` called the first time the slide becomes active, and `pause()` / `resume()` called when it leaves / re-enters the viewport, so no animation or timer keeps running off-screen.

---------------------------------------------------------------------

## 4. DESIGN SYSTEM ("Datasheet / printed manual")

Look: a printed hardware datasheet or technical manual. Warm paper, black ink, one loud accent (vermilion), one muted green, thin rules, monospace labels. Light theme only. Absolutely NO dark mode, NO navy, NO purple gradients, NO glassmorphism, NO neon glow.

### 4.1 Color tokens (tokens.css)
```
--paper:       #F2EBDC;   /* page background */
--paper-2:     #E9E0CC;   /* panels, table zebra */
--paper-3:     #DDD2B8;   /* pressed / disabled */
--ink:         #1C1A16;   /* text, lines, outlines */
--ink-soft:    #5B5648;   /* secondary text */
--rule:        #1C1A16;   /* 1.5px rules */
--rule-faint:  #1C1A1633; /* gridlines */
--vermilion:   #E23D1B;   /* primary accent: highlight, active signal, "1"/HIGH */
--vermilion-2: #F6C9BC;   /* tint of accent for fills */
--green:       #4F7A52;   /* secondary accent: OK, stored, "0"/LOW-safe, success */
--green-2:     #CFE0CB;
--sticky:      #F4D45B;   /* sticky-note yellow, used ONLY by "Behind the screen" */
--sticky-edge: #D9B93C;
```
Signal convention used in EVERY diagram: HIGH / logic 1 = vermilion; LOW / logic 0 = ink outline on paper (no fill); unknown/undefined = hatched paper-3 with "?"; active path/current = animated vermilion dashes; stored/safe/success = green.
Accent usage rule: vermilion is for ONE focal thing per view. Green is for confirmation only.

### 4.2 Typography (self-hosted)
- Display / headings: "IBM Plex Sans Condensed", 700, uppercase for section titles, tight tracking.
- Body: "IBM Plex Sans", 400/500.
- Labels, numbers, code, pin names, tables: "IBM Plex Mono", 400/500.
- Sticky notes ONLY: "Caveat" (handwriting), 600.
- Projector sizes (at a 1920×1080 design viewport, scale with clamp()/vw): slide title 72–96 px; sub-heading 36 px; body ≥ 26 px; mono labels ≥ 18 px; never below 16 px anywhere.

### 4.3 Layout, rules, surfaces
- Slide frame: 100vw × 100vh, padding 5vh 6vw. Content grid is 12 columns.
- Slide header strip (identical on every slide, mono, 18 px): left `SEC 03 / 13`, centre section name in caps, right `COA · STATIC MEMORY`. A 1.5px ink rule under it. Cover has no header.
- Slide footer strip: left tiny "datasheet" part code like `SRAM-03`, right slide progress dots. 1px faint rule above.
- Cards/panels: `--paper-2` fill, 1.5px ink border, 0 radius or max 4px radius, hard offset shadow `6px 6px 0 var(--ink)` ONLY on interactive/hero elements (not on everything).
- Buttons: mono caps label, 1.5px ink border, paper fill; hover = vermilion fill + paper text, active = translate(2px,2px) and shadow removed; focus = 3px vermilion outline offset 3px.
- Toggle switches (used in sims): rectangular slide switch drawn like a DIP switch: ink body, paper knob, label above, state text ("0"/"1" or "ON"/"OFF") below in mono.
- Tables: header row ink background with paper text, mono; zebra rows with paper-2; 1px ink rules between rows.
- Tooltips on hover: small paper card, ink border, mono 16–18 px, appears within 100 ms, anchored to the element, never covers the thing it describes.
- Figure captions: mono 16 px, prefixed `FIG 3.2 —`.
- Decorative details allowed (use sparingly): registration crosses at slide corners, a faint dot-grid on the paper, pin-1 dot marker on chip drawings, tick-mark rulers along one edge.

### 4.4 Motion
- Easing: `cubic-bezier(.2,.7,.2,1)` for entrances; linear for current-flow dashes.
- Durations: entrance 450–700 ms; hover 120 ms; stage-to-stage in sims 300–400 ms.
- Scroll animations: elements fade/slide up 24 px with 80 ms stagger when their slide becomes ≥40% visible. Replays when re-entered only if the slide has `data-replay`.
- Current flow: SVG `stroke-dasharray: 6 8` with animated `stroke-dashoffset`.
- `prefers-reduced-motion`: disable parallax and flowing dashes, keep state changes instant. Provide a global "Reduce motion" toggle in the Help overlay.
- Never autoplay anything with sound. Nothing may flash faster than 3 times per second.

### 4.5 Shared components (build once in Prompt 0, reuse everywhere)
1. `.slide` frame with header/footer strips.
2. `.sticky` note (Section 7).
3. `.panel`, `.btn`, `.switch`, `.tag` (mono pill), `.table-ds`, `.tooltip`, `.callout-rule` (a vermilion left bar with a bold lead-in line).
4. `.fig` wrapper for SVG figures with caption.
5. `.stepper` (numbered stage chips ← → used in s04, s05, s09).
6. `.legend` (shows the signal color convention; reusable).
7. `.hint` ("press →", "hover me", "click a cell") as a tiny mono label with a blinking underscore cursor (blink ≤ 1 Hz).

---------------------------------------------------------------------

## 5. GLOBAL BEHAVIOUR

- Slides: 15 slides, `#s00` to `#s14` (cover + 13 content sections + closing slide), stacked vertically, each ≥ 100vh. Scroll-snap `y proximity` (not mandatory, so tall scenes are not trapped). Slides with a pinned scroll scene (s02) use a taller wrapper with `position: sticky` inner stage.
- Navigation: ↓ / → / PageDown / Space = next slide; ↑ / ← / PageUp / Shift+Space = previous; Home / End; number entry (type `6` then Enter) jumps to that section. Clicking a progress dot jumps. URL hash updates (`#s06`) and deep links work. Inside an active sim, arrow keys must NOT navigate if a control has focus (use Esc to blur, then arrows navigate).
- Overview: press `G` for a grid overview of all slides (small paper cards with title + number). Click to jump.
- Lite mode: press `L` to hide the optional slides s07 and s10 (they are tagged `data-optional`). Section counter then renumbers ("SEC 07 / 11"). A tiny mono badge "LITE" shows in the footer.
- Sticky reveal key: `N` reveals/hides the answer of the sticky note on the current slide.
- Help overlay: press `?` — lists all shortcuts, shows the signal-color legend, and has the Reduce-motion toggle.
- Fullscreen: `F`.
- Presenter aid: pressing `S` toggles a floating "speaker cue" card in a corner showing the 3–5 speaker bullets for the current slide (data from each slide's spec "Speaker cues"). Hidden by default; not visible in screenshots unless toggled.
- Progress: footer dots, plus a thin vermilion progress line at the very top of the page.
- Window resize: all SVG sims must scale with viewBox; no fixed pixel layouts; usable from 1280×720 up to 2560×1440. Mobile is not required but nothing should break at 768 px wide.
- Accessibility: all interactive elements are real buttons/inputs or have role + tabindex + Enter/Space handlers; visible focus ring; color is never the only signal (also use text such as "1"/"0" and pattern/hatch); aria-live on sim output readouts.
- Performance: no layout thrash in animation loops, use transforms/opacity and SVG attribute changes; sims idle at 0% CPU when paused or off-screen.
- Error handling: if a sim cannot start, show a small paper panel "Sim unavailable — see static figure" with a prerendered fallback SVG. Never leave a blank area.

---------------------------------------------------------------------

## 6. SHARED SRAM MODEL (js/sram-model.js)

Pure logic, no DOM. Used by s03, s04, s05, s06, s09 so everything agrees.

```
class Cell6T {
  q: 0|1|null            // null = unknown (after power-up or before first write)
  read(wl, blPrecharged) -> {q, qb, blDelta, blbDelta}   // non-destructive
  write(wl, bl, blb, drive)  -> {ok:boolean, reason:string}
}
```
Rules:
- wl=0 → cell isolated; write returns ok=false, reason "Word line is low: access transistors are off". q unchanged.
- wl=1 and bl !== blb (complementary) and drive >= 0.5 → q = bl; ok=true.
- wl=1 and bl !== blb and drive < 0.5 → ok=false, reason "Access transistor too weak: it cannot overpower the pull-up on the node it is pulling low". q unchanged. (drive is a normalised 0..1 strength; threshold 0.5 is a teaching simplification and must be labelled "simplified model" in the UI.)
- wl=1 and bl === blb → ok=false, reason "Bit lines not complementary: not a valid write".
- Read: if wl=1 the cell side holding 0 makes its bit line drop slightly. Returns qb = !q. Reading never changes q.
- Power cycle: `powerOff()` sets all q = null; `powerOn()` sets each q to a pseudo-random 0/1 stored as "powered-up, unknown" (UI shows "?" hatched until a write, because the real value is unpredictable and not the old data).

```
class SramArray {
  constructor(addrBits, wordBits)        // capacity = 2^addrBits × wordBits
  decode(addr) -> wordLineIndex          // one-hot
  access({addr, data, cs, rw}) -> {selectedRow, dataOut|'Z', wrote:boolean}
  rows: Cell6T[][]
  fold2D(rowBits, colBits)               // view helper for the 2-D arrangement in s06
}
```
Rules: cs=0 → no word line asserted, output = 'Z' (high impedance), no write. cs=1 & rw='R' → dataOut = word at addr. cs=1 & rw='W' → writes `data` into the word at addr (all cells in that row with drive=1).

```
class Decoder { constructor(n); outputs(addr)->bool[2^n]; enable }
function buildExpansion({targetWords, targetBits, chipWords, chipBits}) -> {chips, rows, cols, addrLinesChip, addrLinesTarget, decoderInputs, addressMap[]}
```
`buildExpansion` for 4096×8 from 1024×4 must return: 8 chips, 2 columns × 4 rows, 10 chip address lines, 12 total, decoder inputs [A11, A10], map [{chipRow:0, start:0x000, end:0x3FF}, {1, 0x400, 0x7FF}, {2, 0x800, 0xBFF}, {3, 0xC00, 0xFFF}].

---------------------------------------------------------------------

## 7. "BEHIND THE SCREEN" THREAD (sticky notes)

Concept: a recurring yellow sticky-note callout in the margin of six slides. It teaches one everyday computer fact that connects to the slide's SRAM topic. Not a section; it must never take more than ≈20 seconds.

### 7.1 Component behaviour (.sticky, js/sticky.js)
- Look: `--sticky` background, slight rotation (−2° to +2°, different per note), a translucent "tape" strip on top, soft paper shadow `3px 4px 0 rgba(0,0,0,.18)`, font Caveat 600 at ≈ 34–40 px for the question and ≈ 30–34 px for the answer. A mono label sits on the tape: `BEHIND THE SCREEN · 03/06`.
- Placement: pinned to the right or left margin of its slide (never covering a sim). On narrow screens it moves under the main content.
- Two states. State A (question): shows only the question and a small "reveal ↵" hint. State B (answer): the note flips (rotateX ≈ 90° swap, 350 ms) or peels to show the answer text and, if specified, a small SVG/animation. Reveal triggers: click, Enter/Space when focused, or `N`. `N` again returns to the question.
- Entrance: when the slide is ≥50% visible the note drops in with a small bounce (respect reduced motion).
- Every note also stores: `id`, `slide`, `question`, `answer`, `liveTask` (optional text such as "Ask the room to try this now").
- Tone: curious and inclusive ("Ever wondered…", "Nobody shows you this…").

### 7.2 Kitchen analogy (introduced in note 1, used again where useful)
Chef = CPU. Chef's hands = registers. Cutting board right in front of the chef = SRAM cache. Kitchen pantry = RAM (DRAM). Supermarket / warehouse = storage (SSD, or a server in a data centre). Always the same icons and the same colours across the deck (simple flat SVG icons drawn in ink + one accent; no clip-art).

### 7.3 The six notes (exact copy)

N1 — slide s01 — "Where is Instagram right now?"
Q: "You tap Instagram. Where is the app… right now?"
A: "Before you tapped it, it was sitting in your phone's storage, saved like a file. Tapping copies the parts it needs into RAM. The CPU then keeps the pieces it is using this second in an even faster memory called cache. Storage → RAM → cache → CPU. Think of a kitchen: supermarket → pantry → cutting board → chef's hands."
Animation: four-step path lights up with a moving dot. Kitchen icons appear under each step.

N2 — slide s02 — "Why minimizing is instant"
Q: "Why does a minimized app come back instantly, but a swiped-away app takes a moment to start?"
A: "A minimized app usually stays in RAM, so it is right there in the pantry. Swiping it away usually ends it and frees that RAM, so the next launch has to fetch it from storage again. That is also why too many Chrome tabs slow a laptop: each tab holds a chunk of RAM, and when RAM is full the system has to shuffle things around."
liveTask: "Try it now: minimize an app and restore it, then close it and reopen it."
(Accuracy note shown in small mono under the answer: "The RAM here is DRAM. The faster memory, SRAM, hides inside the CPU." — F18.)

N3 — slide s03 — "Why unsaved work disappears"
Q: "Why does unsaved work vanish when the power cuts, but your photos don't?"
A: "Work in progress lives in RAM, and RAM forgets without power. Photos are saved in flash storage, which remembers with no power. SRAM is the same: it holds data steadily while powered, but it is not permanent."
Animation: tiny two-box graphic (RAM chip ↔ flash chip) with a power plug that is pulled.

N4 — slide s08 — "Why isn't all RAM made of SRAM?"
Q: "SRAM is faster. So why isn't all your RAM SRAM?"
A: "Because of the transistor bill. 1 GB is about 8.6 billion bits. At 6 transistors per bit that is about 51.5 billion transistors, just for the storage cells. A flagship phone chip has about 19 billion in total."
Animation: number counter 8,589,934,592 × 6 = 51,539,607,552 with a horizontal bar chart comparing with A17 Pro ≈ 19 B and H100 ≈ 80 B (F15).

N5 — slide s11 — "Your device, opened up"
Q: "Open up a laptop. Where is each kind of memory?"
A: "The tappable diagram on this slide answers it: SRAM inside the CPU (cache), DRAM sticks (RAM), and flash storage (SSD)."
(This note IS the lead-in to the tappable device diagram.)

N6 — slide s11 — "Where is a video stored?"
Q: "You watch a video on mobile data. Where is the video actually stored?"
A: "On a server in a data centre, as a file. Data travels to you through fibre-optic cables, and over 95% of intercontinental traffic goes through undersea fibre. Your phone only keeps a few seconds of it in a buffer: a small fast memory between a slow source and a fast screen. That is exactly the cache idea."
Animation: server → fibre line (animated dashes) → phone with a small buffer bar that fills and drains.

---------------------------------------------------------------------

## 8. SLIDE SPECIFICATIONS

Convention for every slide spec: Purpose · Layout · On-screen content · Visuals and animation · Interactions · Facts used · Speaker cues · Edge cases · Acceptance checklist.

=====================================================================
### s00 — COVER
=====================================================================
Purpose: set the datasheet look, introduce the title, prime curiosity.

Layout: full-bleed paper with a faint dot-grid. Left 7 columns: title block. Right 5 columns: a 16×16 "bit matrix" graphic. Registration crosses in the four corners. No header strip; the footer strip is visible.

On-screen content:
- Tiny mono tag top-left: `DATASHEET · REV 1.0`
- Huge title: `STATIC MEMORY` (Plex Sans Condensed 700, ≈ 140 px, ink) with the word `STATIC` in ink and `MEMORY` outlined in ink (no fill) for contrast.
- Subtitle (Plex Sans 36 px): "SRAM — the memory that holds on."
- Meta block (mono 20 px, left-aligned, ruled lines between): `COURSE  Computer Organization` / `YEAR  2nd Year, CSE` / `PRESENTED BY  [YOUR NAME]` / `ROLL NO.  [ROLL NO]` / `GUIDE  [FACULTY NAME]` (placeholders must be easy to edit in one config object at the top of s00.js).
- Fake spec box (mono), titled `KEY FEATURES`, with 4 lines that are all TRUE (F1–F3): `• 6 transistors per bit` · `• Holds data with no refresh` · `• Loses data when power is removed` · `• Fastest memory on a chip`. 
- Hint at bottom: `scroll or press →` with blinking cursor.

Visuals and animation:
- The 16×16 bit matrix is drawn as small squares. On load, squares flicker randomly between filled-vermilion (1) and empty (0) for ≈ 900 ms, then settle into a pixel-font shape spelling `SRAM` (use a 4-letter, 5×5 pixel font centred; each letter 5 wide gives 4×5 + 3 gaps = 23 columns, so make the matrix 24 columns × 7 rows instead of 16×16; rows 1–5 are used for the letters, rows 0 and 6 as blank margin). After settling, 3 random cells per second softly pulse to suggest "memory holding".
- Title letters rise in with 40 ms stagger. Registration crosses fade in.
Interactions: hover a cell → tooltip showing `bit [row,col] = 1`. Click a cell → toggles it (cosmetic only). Pressing `R` re-runs the flicker/settle animation.
Facts used: F1, F2, F3. 
Speaker cues: "Today: one kind of memory, SRAM." / "Everything you see here will be interactive." / "Little yellow notes appear along the way: stuff nobody shows you about your own computer."
Edge cases: if the grid animation is disabled by reduced-motion, show the settled SRAM state immediately.
Acceptance checklist: title readable from the back of a room; matrix spells SRAM clearly; all 4 feature lines are true; placeholder names editable from one object.

=====================================================================
### s01 — HOOK: "WHERE IS INSTAGRAM RIGHT NOW?"  (section 1/13)
=====================================================================
Purpose: hook the audience and introduce the kitchen analogy and the idea that memory comes in layers.

Layout: left 5 columns = outlined phone drawing with an Instagram-like generic app tile (DO NOT use the real Instagram logo; draw a neutral rounded square with a camera-lens-like circle in ink, labelled "an app"). Right 7 columns = the "journey" diagram, horizontal on wide screens: four stations connected by rails. Sticky N1 pinned top-right margin.

On-screen content:
- Title: `WHERE IS IT, RIGHT NOW?`
- Sub-line: "Every app you have ever opened made a journey inside your device."
- Four stations (left → right), each a square tile with mono label and kitchen icon beneath:
  1. `STORAGE` (flash) — kitchen: Supermarket
  2. `RAM` (DRAM) — kitchen: Pantry
  3. `CACHE` (SRAM) — kitchen: Cutting board
  4. `CPU` — kitchen: Chef
- Under the journey, a one-line mono caption: `Slower, bigger, cheaper per byte  ◄────►  Faster, smaller, costlier per byte`
- Sticky N1 (Section 7.3).

Visuals and animation:
- On load: only the phone and the title are visible. After 1 s the sticky note drops in with the question.
- When the sticky is revealed (or when the presenter presses →/clicks "Follow the app"), a vermilion dot starts at STORAGE and travels along the rail through RAM and CACHE to CPU, pausing 600 ms at each station while the station tile fills with paper-2 and its kitchen icon pops in; a label appears above each stop:
  - Storage: "The app sits here, saved like a file."
  - RAM: "Tapping it copies what it needs here."
  - Cache: "What the CPU is using right now gets copied here."
  - CPU: "Chef cooks."
- A second row appears under the tiles: the kitchen analogy as four simple icons with captions "Supermarket · Pantry · Cutting board · Chef".
- The phone's screen content "wakes up" when the dot reaches the CPU.
Interactions: hover a station → tooltip with a typical size (F13): Storage "hundreds of GB", RAM "a few GB to tens of GB", Cache "KBs to tens of MB", CPU "does the work" and a typical speed. Click "Replay journey". Click a station to move the dot there directly.
Facts used: F13, F17, F18.
Speaker cues: Ask the question first, wait 3 seconds, reveal. Say: "Nobody ever shows you this, and it explains everything about memory." Mention that today's focus is the CACHE station, which is SRAM.
Edge cases: if the sticky is not revealed, "Follow the app" button also starts the dot journey; both paths must be able to run independently.
Acceptance checklist: no real Instagram branding; journey order exactly Storage → RAM → Cache → CPU; kitchen mapping consistent with Section 7.2; replay works repeatedly.

=====================================================================
### s02 — MEMORY HIERARCHY  (section 2/13)
=====================================================================
Purpose: show that memory is layered by speed, size and cost, and where SRAM sits. Make the speed gap felt using human time.

Layout: this slide is TALL (≈ 300vh) with a pinned stage and three scroll scenes.
Scene A — Pyramid. Scene B — Human-time ladder. Scene C — "Try it live" + Sticky N2.

Scene A — Pyramid (first 100vh):
- Title: `THE MEMORY HIERARCHY`.
- A 4-tier pyramid (SVG), from top to bottom: `REGISTERS`, `CACHE (SRAM) L1·L2·L3`, `MAIN MEMORY (DRAM)`, `STORAGE (SSD / HDD)`. The SRAM tier is outlined with a vermilion border and a tag "THIS TALK". Left of the pyramid an arrow labelled `FASTER · SMALLER · COSTLIER PER BYTE` pointing up; right side an arrow labelled `SLOWER · BIGGER · CHEAPER PER BYTE` pointing down.
- Tiers build upward from the base as you scroll (storage first, registers last).
- Hover a tier → right-side detail card with three mono rows, from F13: `SPEED`, `SIZE`, `RELATIVE COST / BYTE` plus one line "made of": Registers — under 1 KB architectural, ≈0.3 ns, highest cost/byte, "flip-flop/latch cells"; Cache — L1 tens of KB ≈1 ns, L2 hundreds of KB–few MB ≈4 ns, L3 several–tens of MB ≈10–20 ns, "SRAM"; DRAM — GBs ≈100 ns, "1T1C DRAM cells"; Storage — hundreds of GB–TB, SSD ≈100 µs, HDD ≈10 ms, "flash or magnetic". Caption on card: "typical values, vary by hardware". Relative cost shown as a 1–4 block bar, not dollar values.
- Kitchen icons appear next to each tier (hands, cutting board, pantry, supermarket) after 1.5 s.

Scene B — Speed in human time (pinned, driven by scroll progress):
- Caption: `Pretend 1 nanosecond is 1 second.` A vertical timeline with a log-scale feel; as the user scrolls, a clock counter ticks up and rows are revealed one at a time with big text:
  - `L1 cache — 1 second`
  - `L2 cache — 4 seconds`
  - `L3 cache — 15 seconds`
  - `RAM (DRAM) — about 1 min 40 s`
  - `SSD — about 1.2 days`
  - `HDD — about 4 months`
  - `A server across the world — about 5 years`
- Each row has a bar whose width is on a log scale (state "log scale" in a mono caption) and a kitchen icon: cutting board for cache, "walk to the pantry" for RAM, "go to the shop" for SSD/HDD, and "fly to another country" for the network.
- End line (large): "That gap is why SRAM exists."
Scene C — Try it live:
- A mono card `TRY IT: Windows → Task Manager → Performance → CPU` with an illustrated mock of the Task Manager CPU panel highlighting the lines "L1 cache", "L2 cache", "L3 cache". Text: "That is real SRAM, inside your own CPU." (F19). A small note: "On macOS/Linux, use System Information / lscpu" — keep this as a single mono line.
- Sticky N2 appears in the margin during this scene (Section 7.3) with its live task.
Interactions: hover tier cards (Scene A); scroll scrubs Scene B (support also pressing ↓ to step one row at a time); `Reveal` on the sticky.
Facts used: F13, F14, F17, F18, F19.
Speaker cues: Explain cost/speed trade-off in one sentence ("you cannot have fast, large and cheap at once"). In Scene B pause at the SSD row: "a full day". At the network row: "five years". Then do the live minimize/restore demo for N2.
Edge cases: all Scene B values must be computed from the F13 numbers in JS (not hand-typed) so they stay consistent; show the formula on hover ("100 ns × 1,000,000,000 = 100 s"). If scroll-pinning breaks on small heights, fall back to stacked, non-pinned layout.
Acceptance checklist: scale values match F14; pyramid tooltips match F13; SRAM tier is clearly emphasised; Task Manager mock is visibly an illustration, not a real screenshot of someone's PC; sticky N2 works with the `N` key.

=====================================================================
### s03 — WHAT "STATIC" MEANS  (section 3/13)
=====================================================================
Purpose: define static (no refresh), volatility, and clear up "static ≠ permanent". Includes the Power-Cut Switch sim.

Layout: left 5 columns = definition cards stacked. Right 7 columns = the Power-Cut sim. Sticky N3 in the bottom-left margin.

On-screen content:
- Title: `"STATIC" MEANS NO REFRESH`.
- Definition card 1: "Static = it keeps its data steadily while power is on. Nothing needs to rewrite it." (F2)
- Definition card 2: "Volatile = it forgets when power is removed." (F3)
- Definition card 3 (tag `COMING UP`): "Its cousin DRAM does need constant refreshing. See section 8."
- A mini legend (signal colors).

Power-Cut sim (hero of this slide):
- Two chips side-by-side as simple chip drawings with pin-1 dots: left `SRAM`, right `FLASH (SSD / pen drive)`. Each shows an 8-cell strip (one byte) in front of the chip: SRAM strip = 8 cells; flash strip = 8 cells. Preload both with the same byte, e.g. 0x41 = `01000001` (ASCII 'A', F22), shown with the character `A` under the strip.
- A large physical-looking toggle: `POWER` (ON/OFF) with a red-lit LED (vermilion) when ON. Under it a second button: `WRITE NEW BYTE` which opens a tiny 8-bit input (click cells to toggle) and writes it to both chips while power is ON.
- Behaviour:
  - Power ON: LED lit, supply rail animates (vermilion dashes). SRAM and flash both show their byte and the decoded character.
  - Power OFF: LED dims. SRAM cells fade to hatched `?` over 600 ms and the decoded character becomes `?`. Flash cells remain unchanged.
  - Power back ON: SRAM cells appear as RANDOM bits (not the old bits), each marked with a tiny `?` badge reading "unpredictable at power-up" (F3). Flash still shows the original byte with a green check "still here".
  - `WRITE NEW BYTE` works only while ON; if OFF, it shakes and shows "No power, no write".
- A counter shows "time without refresh: ∞ (SRAM needs none)" while power is on — a small inline line, not a timer sim (the decay race is in s08).
Sticky N3: shown as the lead-in; revealing it triggers the sim's "power pull" animation (plug icon).

Facts used: F2, F3, F22.
Speaker cues: Flip the switch live. Say: "SRAM does not forget while powered, and it forgets the instant power is gone. Static is not permanent." Link N3: "Your unsaved document lives in RAM."
Edge cases: Rapid toggling must not break state; randomisation uses a fresh random byte on every power-up; reduced-motion shows instant state changes.
Acceptance checklist: after OFF→ON the SRAM byte differs from the old byte (with 1/256 chance it may match, so ALSO always show the "?" badge); flash never changes; copy never says SRAM is "permanent".

=====================================================================
### s04 — FROM LATCH TO 6T CELL  (section 4/13)
=====================================================================
Purpose: show the cell is a natural extension of gates the class already knows; then let them play with a 6T cell.

Layout: top = 4-step stepper (`1 SR LATCH → 2 D LATCH → 3 TWO INVERTERS → 4 6T CELL`). Main = a large SVG figure that morphs between stages. Bottom/right = "6T PLAYGROUND" panel that unlocks at stage 4 (also reachable by a button "Skip to playground").

Stage 1 — SR latch (NOR):
- Figure: two cross-coupled NOR gates with inputs S and R and outputs Q and Q̄. Switches S and R on the left (click to toggle). Live truth table beside it: S=0,R=0 → hold; S=1,R=0 → Q=1; S=0,R=1 → Q=0; S=1,R=1 → invalid (both outputs 0, and releasing both causes an unpredictable result). Highlight the active row. Caption: "Feedback = memory. The output feeds back to hold itself."
Stage 2 — Gated D latch:
- Figure: SR latch plus gating (two AND gates) and an inverter to make S = D·EN, R = D̄·EN. Switches D and EN. Behaviour: EN=1 → Q follows D; EN=0 → Q holds. Caption: "EN is the 'write' switch."
Stage 3 — Two cross-coupled inverters:
- Figure morph: drop the gating and reduce the latch to just two inverters in a loop. Show two stable states with an animated "which one am I in?" marker. Show a mini voltage-transfer sketch? NO: keep it simple. Show a ball-in-two-valleys analogy as a small SVG (bistable). Caption: "Two stable states = one bit. No clock, no refresh." (F2)
Stage 4 — 6T cell:
- Figure morph: each inverter is expanded into its two transistors (P1+N1, P2+N2), then two NMOS access transistors A1, A2 appear, connected to bit lines BL and BL̄ and gated by the word line WL. Labels: `P1 P2 (PMOS pull-up)`, `N1 N2 (NMOS pull-down)`, `A1 A2 (NMOS access)`, `Q`, `Q̄`, `WL`, `BL`, `BL̄`. A toggle `Show transistors / Show gates` switches between inverter symbols and transistor-level drawing. Hover any transistor → tooltip with its role. A counter "6 transistors = 1 bit" lights the six devices one by one.
- Caption: "Naming of transistors varies between textbooks."

6T PLAYGROUND (uses Cell6T from Section 6):
- Controls: switches `WL` (0/1), `BL` (0/1), `BL̄` (0/1), and a slider `WRITE DRIVE STRENGTH` (0–100%, labelled "simplified model"). A button `PULSE` applies the inputs for 800 ms. A mode hint line: "Try these: (a) WL=1, BL=0, BL̄=1 → write 0. (b) WL=0 and try again. (c) WL=1 with drive at 20%."
- Display: the 6T figure with live Q and Q̄ values, current-flow dashes where relevant, and a message strip below showing `ok` or the reason text from the model (e.g. "Word line is low: access transistors are off").
- Also a `READ` button: sets WL=1 with bit lines floating; shows a small differential arrow on BL/BL̄ and the message "Read does not change the stored value." (F4/F6).
- Challenge row (3 mini tasks with green check on completion): `Write a 1`, `Try writing with WL off (it should fail)`, `Try a weak write (it should fail)`.
Facts used: F1, F2, F6, F7.
Speaker cues: "You already know the SR latch from digital logic. A memory cell is that idea made smaller." Demonstrate the failed write with WL=0, then the weak write.
Edge cases: SR latch invalid state must be shown as a warning tag, not an error crash; stepper must allow going backward; playground state persists when navigating back and forth.
Acceptance checklist: stage 4 shows exactly 6 transistors (P1, P2, N1, N2, A1, A2); WL=0 never changes Q; weak write fails below 50%; non-complementary bit lines are rejected; all four stages animate between each other smoothly.

=====================================================================
### s05 — READ AND WRITE OPERATIONS  (section 5/13)
=====================================================================
Purpose: show step-by-step what happens inside the cell and bit lines in a read and in a write, with synchronised waveforms.

Layout: left 6 columns = animated cell + bit-line column (one 6T cell in a column with precharge transistors on top, a sense amplifier and write driver at the bottom). Right 6 columns = waveform panel with traces stacked: `WL`, `BL`, `BL̄`, `SENSE EN`, `DOUT`. Bottom = stepper and scrubber.

Controls: toggle `READ / WRITE`; toggle `STORED BIT 0 / 1` (for read) or `NEW BIT 0 / 1` (for write); buttons `◄ STEP`, `STEP ►`, `PLAY`, a scrubber bar (0–100%). Each step has a vermilion caption line.

READ steps (stored Q = 1 example; must work for Q = 0 too):
1. IDLE — WL low, bit lines floating. Caption: "The cell is isolated."
2. PRECHARGE — precharge transistors pull BL and BL̄ to high (VDD). Waveform: both traces rise to HIGH. Caption: "Both bit lines start at the same high level."
3. WL HIGH — WL trace rises; access transistors turn on; current-flow dashes appear from the bit line on the side storing 0 down through the cell to ground. Caption: "The word line connects the cell to the bit lines."
4. SPLIT — the bit line on the 0-side droops slightly while the other stays high. Waveform shows a small gap labelled `≈100 mV (illustrative)`. Caption: "Only a small difference appears. The cell is tiny and the bit line is long."
5. SENSE — SENSE EN rises; the sense amplifier amplifies the gap to a full logic level; DOUT goes to full HIGH (or LOW). Caption: "The sense amplifier makes the small difference big."
6. DONE — WL falls; precharge starts again. Caption: "The cell kept its value. Reading does not destroy it." (F4)
WRITE steps (writing 0 over a stored 1 example; must work for all 4 combos):
1. IDLE.
2. DRIVE — write driver forces BL=0 and BL̄=1 at full strength. Waveform shows BL going LOW. Caption: "The write driver forces the bit lines to the new value."
3. WL HIGH — access transistors turn on; the side at Q (storing 1) is pulled down through A1 against P1 pulling up. Show a small "tug of war" icon: A1 vs P1 labelled `access transistor wins`. 
4. FLIP — Q drops, crosses the other inverter's threshold, Q̄ rises; both internal node traces animate (extra mini-waveform `Q`, `Q̄`). Caption: "Once Q is low enough, the other inverter flips and the latch locks in the new value." (F7)
5. WL LOW — cell isolated again, new value held with no refresh. Caption: "Written. It now holds by itself."
Waveform rules: traces are drawn with SVG paths that progressively extend as steps advance; the scrubber moves a vertical cursor; clicking on the waveform jumps to that moment. All waveforms are labelled "illustrative, not to scale".
Facts used: F4, F6, F7.
Speaker cues: Read is "gentle", write is a "tug of war". Emphasise precharge → split → sense.
Edge cases: switching mode resets to step 1; PLAY auto-advances at 1.2 s per step; the scrubber and step buttons stay in sync.
Acceptance checklist: read leaves Q unchanged in every case; write result equals the chosen new bit; waveforms and cell animation are in sync; the "tug of war" explanation is present.

=====================================================================
### s06 — ARRAY ORGANISATION + HERO SIM "MINI SRAM CHIP"  (section 6/13)  ★ CENTREPIECE
=====================================================================
Purpose: show how many cells become a memory chip: decoder, rows, columns, CS, R/W, data bus, and capacity = 2ⁿ × m. This is the most important slide. Spend the most polish here.

Layout: full-slide chip diagram (SVG) occupying ≈ 8 columns. Right 4 columns = control panel and readouts. Below the chip: a thin strip "Add an address line" mini-sim.

The chip (16 × 4 default: n = 4 address bits, m = 4 data bits, capacity 2⁴ × 4 = 64 bits):
- Left side: 4 address switches `A3 A2 A1 A0` (DIP-style). Under them: a binary and hex readout of the current address, e.g. `0110b = 6h`.
- A 4-to-16 decoder block drawn as a tall rectangle with 16 output lines (labelled `WL0`…`WL15`), one lit at a time (vermilion).
- A 16 × 4 grid of 6T cells (each cell a small square showing its bit: filled vermilion = 1, empty = 0). Row labels show the address in hex. The currently selected row has a vermilion outline and a faint vermilion fill.
- Bottom of the grid: 4 bit-line pairs and 4 sense-amp/write-driver blocks.
- Right of the chip: 4 output pins `D3 D2 D1 D0`, each a tri-state buffer symbol. When CS is off or R/W = W, outputs show `Z` (high impedance) in a hatched pin.
- Control panel: switch `CS` (chip select; hint line: "datasheets show it active-low as CS̄"), switch `R/W` (READ / WRITE), 4 data-in switches `DI3 DI2 DI1 DI0`, and a big button `PULSE` (performs the access). A readout card shows: `SELECTED WORD LINE`, `OPERATION`, `DATA ON BUS`, `CAPACITY: 2⁴ × 4 = 64 bits`.
- Preloaded contents so the memory shows something meaningful: words 0..7 hold the ASCII of "SRAM" as nibbles (0x53 0x52 0x41 0x4D → words 0–7 = 5,3,5,2,4,1,4,D); words 8–15 = 0. A readout beneath the grid: `ASCII view (words 0–7, nibble pairs): S R A M`. When the user edits words 0–7, this ASCII view updates live (pairs of nibbles → one character; show `·` for non-printable).
Behaviour (use SramArray from Section 6):
- Changing any address switch immediately moves the decoder highlight and row selection (no PULSE needed for selection).
- READ + CS=1 → data of the selected row appears on D3..D0 immediately and the row's bit values flow (dashes) down to the output pins.
- WRITE + CS=1 + PULSE → data-in switches' values are written into the selected row with a brief green flash; the grid and ASCII view update.
- CS=0 → no word line is lit, the decoder block is greyed and labelled `DISABLED`, outputs show `Z`, PULSE does nothing and shakes.
- Hover linking: hovering an address bit highlights the decoder inputs it feeds and shows a tooltip like "A3 selects between words 0–7 and 8–15"; hovering a decoder output highlights the whole row; hovering any cell shows its address and bit position `word 5h, bit 2`; hovering a data pin highlights its column.
- Keyboard: `Tab` moves between switches, Space toggles, Enter = PULSE.

Second view toggle `FOLD INTO 2-D` (for real-chip organisation):
- The same 64 bits are rearranged as 8 rows × 8 columns. Address bits split: A3 A2 A1 → row decoder (3-to-8), A0 → column multiplexer that picks one of two 4-bit groups in the selected row. Animation: cells slide into the 8×8 shape; the single decoder splits into row decoder + column mux. Highlight: "Real chips are roughly square, so the lines stay short and fast. Same address, same data, different layout."
- The 2-D mode has the same behaviour (reads and writes must give identical results to the 1-D view).
Mini-sim "Add an address line" (below chip):
- A stepper `n = 2…6` with buttons `+ line` and `− line`. Shows a stack of squares, doubling each time (4, 8, 16, 32, 64 words) with the formula `2ⁿ words × 4 bits = …` and size readout; at n = 10 show `1024 words = 1K`, n = 20 `1M` as typed text examples (do not render those grids). Text line: "Every extra address line doubles the capacity."
Facts used: F8, F22, and the model in Section 6.
Speaker cues: "Walk through: set address 0110, decoder lights one word line, that row is connected to the bit lines, data appears." Then do a write, then CS off to show tri-state, then fold to 2-D. Close with the "add a line doubles it" strip.
Edge cases: writing while CS=0 must not change contents; switching between 1-D and 2-D keeps contents; reset button `RESET MEMORY` restores the "SRAM" preload.
Acceptance checklist: for any address exactly one WL is lit (when CS=1); reads match grid contents; writes persist after changing the address and coming back; 2-D view yields identical outputs; capacity formula readout is always correct; ASCII view updates; hover highlights work.

=====================================================================
### s07 — TIMING: ACCESS TIME VS CYCLE TIME  (section 7/13)  [OPTIONAL: data-optional]
=====================================================================
Purpose: define access time and cycle time and show a read and a write timing diagram.

Layout: left 5 columns = definitions; right 7 columns = interactive timing diagram.

On-screen content:
- Definition card A — `ACCESS TIME (tAA)`: "Time from a valid address to valid data at the output." (F9)
- Definition card B — `CYCLE TIME (tRC / tWC)`: "Minimum time between the start of one operation and the start of the next." (F9)
- Relationship line: `cycle time ≥ access time`. Note: "In SRAM they are almost the same. In DRAM the cycle is longer because of precharge/restore."
- Formula card with a slider (1–50 ns) `CYCLE TIME` and a live output: `Max operations per second = 1 / cycle time` e.g. 10 ns → 100 million per second. Make the unit formatting correct (ns → M ops/s).
Diagram:
- READ timing: signals `ADDRESS`, `CS`, `R/W`, `DATA OUT`. Address changes from invalid (cross-hatch) to valid; after tAA, DATA OUT goes from high-Z (hatched) to valid. A bracket labelled `tAA` spans the gap and another labelled `tRC` spans the whole cycle. Hovering a bracket highlights its definition card.
- WRITE timing: `ADDRESS`, `CS`, `R/W`, `DATA IN`. Show address valid, R/W pulse low for `tWP` (write pulse width), data valid for `tSD` (setup) before the end of the write pulse and held for `tHD` (hold) after it. Brackets for `tWC`. Caption: "Names of timing parameters vary between datasheets."
- A toggle `READ / WRITE`; a draggable handle on tAA that lengthens the access time and visibly pushes the DATA OUT valid edge later; if tAA exceeds tRC the diagram shows a red warning "Data would not be ready in time".
Facts used: F9.
Speaker cues: Keep to 60 seconds. "Access time = how long you wait for the answer. Cycle time = how soon you can ask again."
Acceptance checklist: tAA ≤ tRC enforced or warned; max-ops number is mathematically correct; slide is hidden in lite mode and the counter renumbers.

=====================================================================
### s08 — SRAM VS DRAM  (section 8/13)
=====================================================================
Purpose: compare the two memories and make "static" felt through a decay race. Includes sticky N4.

Layout: top = comparison table (left 7 columns) + cell drawings (right 5 columns). Bottom = "DECAY RACE" sim (full width). Sticky N4 pinned at the right edge near the cost row.

Comparison table (mono, hover a row to highlight the matching part of the cell drawing):
| | SRAM | DRAM |
| Cell | 6 transistors (6T) | 1 transistor + 1 capacitor (1T1C) |
| Holds data by | feedback loop (latch) | charge on a capacitor |
| Refresh | not needed | needed, about every 64 ms |
| Read | non-destructive | destructive, must be restored |
| Speed | faster | slower |
| Area per bit | larger | smaller |
| Cost per bit | higher | lower |
| Typical use | cache | main memory (RAM) |
All values come from F4, F5, F13, F12 and the statement in F18. Rows can be revealed one by one on scroll.
Cell drawings: a simplified 6T cell on the left and a 1T1C cell on the right at the same scale to show the size difference visually (stated as "not to exact scale").

DECAY RACE sim:
- Two lanes: `SRAM CELL` and `DRAM CELL`, each shows a stored `1`. SRAM lane: a latch figure with a steady vermilion node. DRAM lane: a capacitor drawn as a water tank with a visible level (vermilion fill) and a small leak. A shared clock/time bar at the bottom runs `0 → 64 ms` (time-scaled, labelled `time is sped up`; DRAM capacitor drains from 100% toward the sense threshold line at 50% over about 64 simulated ms).
- Controls: `START RACE`, `REFRESH` automatic switch (ON/OFF, default ON) and `PAUSE REFRESH` manual button, `RESET`, speed slider (1×/2×/4× of the demo).
- Behaviour:
  - Race with refresh ON: the DRAM level drains, a `REFRESH` pulse (pump icon, mono label `REFRESH`) refills it each cycle; show a refresh counter. SRAM line stays constant. Label: "DRAM keeps rewriting itself. SRAM just holds."
  - Race with refresh OFF: DRAM level drops below the 50% line; the stored bit visibly flips from `1` to `0` with a red `DATA LOST` tag. SRAM still shows `1`.
  - A power toggle is NOT needed here (done in s03).
- Below the sim, a tiny live "energy note": "Refresh costs power and time. SRAM has no refresh, but it leaks a little constantly (see limitations)." (F16)
Sticky N4 (cost): reveals the counter animation:
- Count-up lines: `1 GB = 8,589,934,592 bits`, then `× 6 transistors per bit`, then `= 51,539,607,552 ≈ 51.5 billion transistors`.
- A 3-bar chart (horizontal, same axis): `1 GB of SRAM cells (storage cells only) ≈ 51.5 B`, `Apple A17 Pro (whole chip) ≈ 19 B`, `NVIDIA H100 (whole chip) ≈ 80 B`. Caption: "Cells only, not counting decoders and sense amps." (F15)
Facts used: F4, F5, F12, F13, F15, F16, F18.
Speaker cues: Run the race with refresh ON, then turn refresh OFF and watch DRAM lose the bit. Then reveal N4: "Why not make all RAM SRAM? The bill."
Edge cases: the DRAM threshold line is the sense threshold (simplified: 50%); mark "simplified".
Acceptance checklist: table facts match F-registers; race shows both outcomes; the 51,539,607,552 number is computed in code from 2³⁰×8×6 and matches; the bars are to scale.

=====================================================================
### s09 — MEMORY EXPANSION BUILDER  (section 9/13)
=====================================================================
Purpose: teach word-size expansion and capacity expansion (exam-relevant) by letting the user build a bigger memory from small chips and see the chip-select decoder and address map generated.

Layout: left = chip tray + task card; centre = build canvas; right = live "inspector" (address map table and probe tool). Top = level selector `LEVEL 1 · LEVEL 2 · LEVEL 3`.

Levels (each shows target and chip type):
- Level 1 — Word-size expansion: target `1K × 8`, chip `1K × 4`. Needs 2 chips side by side.
- Level 2 — Capacity expansion: target `2K × 4`, chip `1K × 4`. Needs 2 chips stacked; A10 selects (via a 1-to-2 decoder: CS and inverted CS lines).
- Level 3 — Combined: target `4K × 8`, chip `1K × 4`. Needs 8 chips (2 columns × 4 rows), 12 address lines, a 2-to-4 decoder.
Build flow (a 4-step stepper):
1. PLACE CHIPS — drag chips from the tray into labelled slots on the canvas (slots are ghost outlines; too many/few chips shows a hint "You need N chips: (target words ÷ chip words) × (target bits ÷ chip bits)" computed live). Provide a `HINT` button that reveals the formula, and a `SOLVE` button for the presenter that auto-places chips.
2. WIRE LOW ADDRESS LINES — click `A0–A9`, then click `all chips`: draws a bus to every chip's address pins. Incorrect wiring (e.g. connecting A10 to chips directly) gives a clear message.
3. WIRE HIGH ADDRESS LINES TO DECODER (Levels 2 and 3) — drag `A10`, `A11` onto the decoder inputs. The decoder outputs `Y0..Y3` are then connected to each chip row's CS. For Level 1 this step is skipped (CS tied to the global CS).
4. WIRE DATA LINES — for word-size expansion: left chip column gets `D0–D3`, right column gets `D4–D7`. For capacity expansion all rows share the same data lines.
After all steps pass validation: confetti is NOT allowed; instead a green stamp `VERIFIED` appears and the inspector fills with:
- Auto-generated address map table, e.g. for Level 3:
  | Address range | A11 A10 | Decoder output | Chip row |
  | 000h–3FFh | 0 0 | Y0 | row 0 (2 chips) |
  | 400h–7FFh | 0 1 | Y1 | row 1 |
  | 800h–BFFh | 1 0 | Y2 | row 2 |
  | C00h–FFFh | 1 1 | Y3 | row 3 |
- Chip count and arithmetic: `(4K/1K) × (8/4) = 4 × 2 = 8 chips`; address lines `10 on each chip, 12 in total`.
- Probe tool: a hex address input (or 12 switches). Reads show which decoder output is active, which chip row's CS is lit, and the two chips of that row driving D0–D3 and D4–D7 of the data bus; data values are shown as hex (use the preloaded pattern: each chip returns the low byte of its address XOR a chip-row constant — keep it clearly labelled "demo data").
Facts used: F8, F10 and `buildExpansion` from Section 6.
Speaker cues: Do Level 3 live. Say: "Lower address lines go to every chip. Upper address lines go to the decoder. The decoder chooses which row of chips wakes up."
Edge cases: an Undo button for each step; levels reset independently; the builder works with keyboard (click-to-select + click-to-place) as well as drag.
Acceptance checklist: chip counts and address map are correct for all three levels; invalid wiring is rejected with a specific message; probe results match the generated map; the generated table can be copied (button `COPY TABLE` as plain text).

=====================================================================
### s10 — VARIANTS  (section 10/13)  [OPTIONAL: data-optional]
=====================================================================
Purpose: one-slide tour of SRAM variants.

Layout: a row of 5 cards with a shared mini-timing strip below.
Cards (each 3 lines, mono tag on top):
1. `ASYNCHRONOUS SRAM` — "No clock. Data follows the address after the access time." (F11)
2. `SYNCHRONOUS SRAM` — "Clocked. Inputs are registered on the clock edge; pipelined versions exist."
3. `BURST SRAM` — "Give one address; an internal counter supplies the next ones. A burst of 4 words is typical."
4. `8T SRAM` — "Adds a separate read port (2 more transistors) for better read stability at low voltage." (one line mention)
5. `nvSRAM` — "SRAM plus a non-volatile element per cell: data can be saved when power is lost and restored at power-up." (one line mention)
Mini-timing strip: a toggle `ASYNC / SYNC / BURST` that animates a 3-signal timing picture: ASYNC shows address changes and data following after tAA with no clock; SYNC shows a clock with data appearing at a clock edge; BURST shows one address then four consecutive data words on four clock edges. Hover a card highlights the matching mode in the strip (cards 4 and 5 highlight nothing).
Facts used: F11.
Speaker cues: 45 seconds. Do not go into cache mapping.
Acceptance checklist: no extra claims beyond F11; the burst example shows exactly 4 words; slide hidden in lite mode.

=====================================================================
### s11 — APPLICATIONS: YOUR DEVICE, OPENED UP  (section 11/13)
=====================================================================
Purpose: show where SRAM actually lives. Includes stickies N5 and N6.

Layout: left 7 columns = tappable laptop-internals diagram (flat SVG, drawn from scratch, not a photo). Right 5 columns = detail panel. Bottom = video-buffer scene (N6). Sticky N5 above the diagram; N6 near the bottom scene.

Tappable diagram (hotspots; hover/click):
1. `CPU die` → detail: "Cache (L1, L2, L3) is SRAM. The register file is fast on-chip storage close to the execution units." Show the sizes line from F13 (typical).
2. `RAM stick` → detail: "This is DRAM (the 'RAM' everyone talks about). Slower than cache. GBs." (F18)
3. `SSD` → detail: "Flash storage. Keeps data with no power. Slowest of the three."
4. `Router / network` (small icon off the laptop) → detail: "Routers and switches use fast memory for packet buffers and lookup tables." (F12)
5. `FPGA` (small card icon) → detail: "Block RAM inside FPGAs is SRAM. In SRAM-based FPGAs the configuration is also kept in SRAM and must be reloaded at power-up." (F12)
6. `Microcontroller` (small chip icon) → detail: "Tiny chips like the ATmega328P on an Arduino Uno have 2 KB of SRAM, 32 KB of flash." (F12)
Each hotspot zooms (scale 1.1) and its detail card slides in; the SRAM-containing hotspots (1, 4, 5, 6) get a small vermilion `SRAM` tag; hotspots 2 and 3 get a green tag `NOT SRAM` for contrast.
A toggle `Show kitchen` overlays the kitchen icons (Section 7.2) on the diagram to tie back to s01.

Video-buffer scene (N6):
- Left: server rack icon labelled `SERVER IN A DATA CENTRE`. Middle: a fibre line (animated dashes, labelled `fibre-optic cable`). Right: phone with a progress bar split into `PLAYED | BUFFERED (a few seconds) | NOT DOWNLOADED`. Animation: buffered area grows ahead of the playhead; when network speed is slider-reduced the buffer drains and a spinner appears at 0 buffer. Slider label `NETWORK SPEED`. Caption: "A buffer is a small fast memory between a slow source and a fast consumer: the cache idea again." (F20)
- Reveal the line on the sticky only: undersea fibre carries the vast majority of intercontinental traffic (F21).
Facts used: F12, F13, F18, F20, F21.
Speaker cues: Tap the CPU first: "the SRAM is here." Then RAM and SSD to contrast. Close with the video buffer.
Edge cases: both stickies independent; the slider must never produce negative buffer; the diagram must be generic (no brand logos).
Acceptance checklist: every hotspot text matches the facts; NOT SRAM/SRAM tags are right; the buffer animation responds to the slider.

=====================================================================
### s12 — LIMITATIONS  (section 12/13)
=====================================================================
Purpose: show the drawbacks of SRAM honestly, with four tiny visual explainers.

Layout: 2 × 2 grid of cards, each card has a title, a 1-line explanation and a mini interactive.
Card 1 — `AREA`: show a 6T cell footprint square next to a 1T1C footprint square (the 6T one visibly much larger, "roughly an order of magnitude larger area per bit", not-to-scale label). Hover to see "more transistors → more area" (F5, F16).
Card 2 — `LEAKAGE`: a transistor symbol that drips tiny vermilion dots even when "idle"; a slider `NUMBER OF CELLS` (1K → 1G, log scale) multiplies the drips and a text readout "standby power grows with number of cells" (do not show specific wattage). (F16)
Card 3 — `COST`: a mini replay of the 51.5-billion bar from s08 (static image) with a link `see section 8` (jumps to #s08). (F15)
Card 4 — `SOFT ERRORS`: an 8-bit byte + 1 parity bit. Click `STRIKE` to simulate a particle hit that flips a random stored bit (the strike animation: small particle line hits the cell). The parity checker shows `ERROR DETECTED` when an odd number of bits differ, or `NOT DETECTED` if you flip two bits (button `STRIKE TWICE`) — to show parity's limit. A toggle `ECC ON` switches to a SECDED explanation: 1-bit error is corrected (cell flips back with a green flash), 2-bit error is detected but not corrected. Keep ECC as a black-box labelled "SECDED (corrects 1, detects 2)", not an implementation. (F16)
Facts used: F5, F15, F16.
Speaker cues: "Fast, but you pay in space, power, money and reliability." Do the parity demo quickly.
Acceptance checklist: parity logic is correct (even parity, parity bit computed live); ECC behaviour matches SECDED description; no invented numbers.

=====================================================================
### s13 — CONCLUSION  (section 13/13)
=====================================================================
Purpose: CONCLUSION: one short sentence per topic covered; no questions, no references.

Layout: Left ~9 columns = 12 numbered rows (`01`..`12`), vertically centred in the stage (two columns of 6 rows `01–06` | `07–12` below 1500 px wide, or 1/2 columns above 1500 px while keeping sentence text at `--text-body` without scrolling). Right ~3 columns (hidden below 1100 px) = static decorative 24×7 pixel-matrix motif from `s00` spelling `SRAM` in vermilion on paper.

Content:
- Title: `CONCLUSION` (no sticky note, no `.explain` panel, no questions card, no references, no thank-you line, no summary table).
- Twelve rows (`01`..`12`), each with mono number chip, mono topic label, and one short body-font sentence (`HIERARCHY`, `STATIC`, `THE CELL`, `READ`, `WRITE`, `ARRAY`, `TIMING` [OPTIONAL], `SRAM VS DRAM`, `EXPANSION`, `VARIANTS` [OPTIONAL], `APPLICATIONS`, `LIMITS`).
- Each row is interactive (`tabindex="0"`, `role="link"`); hover or focus fills its number chip in vermilion and shows `jump to section N` (click / Enter / Space jumps via `goTo`; rows 07 and 10 still display in lite mode and skip to the nearest visible slide).
Facts used: all earlier.
Acceptance checklist: every row maps to a facts register item; exact 12 sentences with no questions, references, thank-you, table, or `.explain`; jump navigation works in normal and lite modes.

=====================================================================
### s14 — THANK YOU  (closing slide, not numbered as a section)
=====================================================================
Purpose: closing slide for the deck.

s14 — THANK YOU (closing slide, not numbered as a section): big centred 'THANK YOU'; tiny centred bottom credit 'A Presentation by PABIT Cloud Services'; no header strip; included in dots, grid overview and hash routing.

---------------------------------------------------------------------

## 9. QA CHECKLIST (run after the final slide, and after any prompt)

- No dark backgrounds anywhere; no navy; palette = Section 4.1 only.
- Same header/footer, fonts, spacing and component styles on every slide.
- Works offline (disconnect network and reload).
- All shortcuts work: arrows, G, L, N, S, ?, F.
- Lite mode hides s07 and s10 and renumbers.
- No console errors; no memory growth after 5 minutes of navigating.
- Every number on a slide can be traced to Section 2.
- Every sim returns correct results for at least 5 random test cases (write a tiny self-test in `/js/selftest.js`, run with `?test=1`, logs PASS/FAIL).
- Readable at 1280×720 and 1920×1080; font sizes ≥ 16 px.
- Reduced-motion mode removes flowing/ambient motion.
- Placeholders ([YOUR NAME] etc.) are only in s00 config.


---------------------------------------------------------------------

### 10. REVISION 2: LEANER SIMS, MORE TEXT (overrides Section 8 where they conflict)

10.1 Principles
- Each slide has at most ONE interactive element that matters. Everything else is a static figure, a tab/step toggle between prerendered figures, or text.
- No drag-and-drop, no sliders unless listed below, no scrubbers, no validation engines.
- Every slide from s01 to s12 carries a text block (10.2). Text uses only facts from Section 2.

10.2 Text component: .explain (build once in components.css)
- A panel (.panel style, no hard shadow) with a mono tag "IN PLAIN WORDS" and 2 to 4 short sentences of body text (max about 60 words, body font, at least 26px at the 1920x1080 design size).
- Optional second element: ".terms", a compact list of up to 3 key terms, each as a mono term plus a one-line meaning.
- Placement: in a reserved grid area of .slide-body (side column or under the figure). It must never overlap figures and must pass the fit checker. If space is tight, shrink the figure, never the text below the size floor.
- Key T toggles all .explain panels hidden/shown (default shown), for a clean presenter view. Add T to the Help overlay. Entrance uses data-reveal.

10.3 Per-slide scope changes
- s01: unchanged (journey stays). Add .explain.
- s02: unchanged (scenes A, B, C stay). Add .explain to Scene A only, plus a one-line mono caption under each Scene B row group if space allows.
- s03: keep the Power-Cut sim but SIMPLIFIED: POWER switch only, with the preloaded byte 0x41 on SRAM and flash. REMOVE "WRITE NEW BYTE" and the 8-bit editor. Keep the "?" random power-up behaviour and the flash green check.
- s04: keep the 4-step stepper, but stages 1 to 3 are STATIC figures (no S/R/D/EN switches, no live truth table; show the truth table as a static table). Stage 4 keeps the "show transistors / show gates" toggle and hover tooltips on the six transistors. PLAYGROUND reduced to: switches WL, BL, BL-bar, a two-option toggle WRITE DRIVE = STRONG / WEAK (replaces the slider; "simplified model" label stays), PULSE, READ, and the message strip using Cell6T. REMOVE the challenge row.
- s05: keep the READ/WRITE toggle, stored/new bit toggle, STEP back/forward and PLAY. REMOVE the scrubber and click-on-waveform. Waveforms are drawn per step (static per step, no progressive path animation required).
- s06: keep the 16x4 chip sim core: address switches, CS, R/W, data-in, PULSE, decoder highlight, tri-state outputs, RESET MEMORY, readout card, and the basic hover highlights (address bits, decoder rows, cells). REMOVE the animated "FOLD INTO 2-D" (replace with a static side-by-side figure of 1-D vs 8x8 layout plus text) and REMOVE the "Add an address line" mini-sim (replace with a static doubling table: n = 2..6 with words and "2^n words x 4 bits"; plus text lines for n = 10 is 1K and n = 20 is 1M). Keep the ASCII view as a read-only label updated on writes.
- s07: static timing diagrams with a READ / WRITE tab toggle. REMOVE the draggable tAA handle and the slider. Replace the slider with a small table of derived examples: cycle time 5 ns, 10 ns, 20 ns giving 200 million, 100 million, 50 million operations per second (computed in JS as 1 / cycle time).
- s08: keep the comparison table, static cell drawings and the N4 cost counter and bar chart. SIMPLIFY the decay race: ONE button START RACE and ONE switch REFRESH ON/OFF, plus RESET. REMOVE the speed slider and PAUSE REFRESH.
- s09: REPLACE the drag-and-drop builder with a GUIDED DIAGRAM. LEVEL 1/2/3 tabs; each level shows one prerendered SVG of the finished wiring, revealed in 3 to 4 steps with NEXT/BACK (chips, low address lines, decoder + chip selects, data lines). Show the address map table and chip-count arithmetic from F10 with each level. Keep ONE small interaction: a hex address input that highlights the active decoder output, chip row and data lines. REMOVE tray, slots, drag, HINT, SOLVE, Undo, validation and COPY TABLE. buildExpansion() in sram-model.js still generates the numbers.
- s10: static cards. The ASYNC / SYNC / BURST strip becomes three tabs showing three prerendered timing pictures (no animation). Cards 4 and 5 stay one-line mentions.
- s11: keep the tappable device diagram and the "Show kitchen" toggle. Video-buffer scene becomes STATIC (server, animated fibre dashes, phone with a fixed played/buffered/not-downloaded bar). REMOVE the network-speed slider.
- s12: Area, Leakage and Cost cards are STATIC illustrations with text (no leakage slider). Keep ONE interactive: the Soft Errors card (STRIKE, STRIKE TWICE, ECC toggle).
- s00 and s13: unchanged.

10.4 Copy for the .explain panels (use as written; do not add facts)
- s01: "Your device keeps data in layers. Big, cheap storage holds everything; small, fast memories hold only what is needed right now. The layer right next to the CPU is cache, and cache is made of SRAM." Terms: Storage = flash, keeps data without power. RAM = main memory (DRAM). Cache = SRAM next to the CPU.
- s02: "Faster memory costs more per byte and takes more space, so a computer uses a little of the fast kind and a lot of the slow kind. Cache sits between the CPU and RAM so the CPU rarely has to wait. When people say RAM they mean DRAM; the faster SRAM is hidden inside the CPU chip." Terms: Registers = tiny storage inside the CPU. L1/L2/L3 = levels of cache. Volatile = loses data without power.
- s03: "Static means the cell holds its value as long as power is on, with nothing rewriting it. Volatile means the value is lost when power is removed. On power-up a cell settles into an unpredictable state, not the old data. Flash is non-volatile, which is why saved files survive." Terms: Static = no refresh needed. Volatile = forgets without power. Non-volatile = remembers without power.
- s04: "A latch uses feedback to remember one bit. Two inverters wired in a loop have two stable states, so they store one bit with no refresh. The 6T cell is that loop (4 transistors) plus 2 access transistors that connect it to the bit lines, switched by the word line." Terms: Bistable = two stable states. Word line (WL) = switches the access transistors. Bit lines (BL, BL-bar) = carry data in and out.
- s05: "To read, both bit lines are precharged high, then the word line turns on the access transistors. The side storing 0 pulls its bit line down slightly, and a sense amplifier turns that small difference (about 100 mV) into a full logic level. Reading does not change the stored bit. To write, drivers force the bit lines to opposite levels and the access transistor must overpower the pull-up on that side; once the node crosses the other inverter's threshold, the latch flips and holds." Terms: Precharge = set both bit lines high first. Sense amplifier = amplifies the small difference. Write driver = forces the bit lines.
- s06: "Address bits go into a decoder, which turns n bits into 2^n word lines; one is high at a time. Capacity is 2^n words x m bits. CS enables the chip, R/W chooses read or write, and the data pins are tri-state: high impedance when the chip is not selected. Datasheets often show CS and WE as active-low." Terms: Decoder = n bits to 2^n lines. Tri-state = can output 0, 1 or high impedance (Z). Active-low = asserted when 0.
- s07: "Access time is how long you wait for data after the address is valid. Cycle time is the minimum gap between the start of one operation and the start of the next, so cycle time is at least the access time. In asynchronous SRAM they are essentially equal; in DRAM the cycle is longer because of precharge and restore. Operations per second = 1 / cycle time." Terms: Access time. Cycle time. Names of timing parameters vary between datasheets.
- s08: "SRAM holds a bit in a 6-transistor feedback loop and reads without disturbing it. DRAM holds a bit as charge on a capacitor (1 transistor + 1 capacitor); charge leaks, so DRAM is refreshed about every 64 ms, and a read is destructive so the value must be restored. SRAM's larger cell means lower density and higher cost per bit, but it is faster." Terms: Refresh = periodically rewriting the charge. 1T1C = one transistor, one capacitor. Density = bits per area.
- s09: "To build a bigger memory from small chips, there are two moves. Word-size expansion puts chips side by side sharing address, CS and R/W, each supplying part of the data bus. Capacity expansion stacks chips; the upper address bits go into a decoder that drives each chip's CS. Example: 4K x 8 from 1K x 4 needs (4K/1K) x (8/4) = 4 x 2 = 8 chips." Terms: Low address lines go to every chip. High address lines go to the decoder. Decoder output = chip select.
- s10: "Asynchronous SRAM has no clock and its output follows address changes. Synchronous SRAM is clocked and registers its inputs; pipelined versions exist. Burst SRAM has an internal counter that supplies the next addresses after the first; a burst of 4 words is typical." Terms: 8T adds a separate read port for read stability at low voltage. nvSRAM pairs each cell with a non-volatile element.
- s11: "SRAM is everywhere you do not see it: CPU caches, on-chip fast storage, FPGA block RAM, microcontroller RAM, and buffers and lookup tables in routers and switches. The DRAM sticks and the SSD in the same laptop are not SRAM. A video buffer is the same idea as a cache: a small fast memory between a slow source and a fast consumer." Terms: FPGA = reconfigurable chip. Buffer = small fast holding area. Example: ATmega328P has 2 KB SRAM, 32 KB flash.
- s12: "SRAM pays for its speed. Each cell is large, so density is low. Cells leak a little current even when idle. The cost per bit is high. And a particle strike can flip a stored bit (a soft error). Parity detects any odd number of flipped bits; ECC (SECDED) corrects 1-bit errors and detects 2-bit errors." Terms: Soft error = a transient bit flip. Parity = one extra bit to detect odd errors. SECDED = single-error correct, double-error detect.
