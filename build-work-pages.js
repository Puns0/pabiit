/**
 * Build Script: Generate Work/Tape Detail Pages
 * Produces proper HTML that uses the global styles.css class names
 * (.pj-intro, .pj-meta, .pj-detail, .pj-story, .pj-copy, .pj-pair, .pj-next, etc.)
 */

const fs = require('fs');
const path = require('path');
const { PROJECTS } = require('./projects-data.js');

const WORK_DIR = path.join(__dirname, 'work');

function buildPage(project) {
  const next = PROJECTS.find(p => p.slug === project.nextSlug);

  // Build shot figures - group pairs together
  const shotGroups = [];
  project.shots.forEach((shot, i) => {
    if (i > 0 && project.shots[i - 1].pair && shotGroups.at(-1)?.length === 1) {
      shotGroups.at(-1).push(i);
    } else {
      shotGroups.push([i]);
    }
  });

  // Build interleaved content (shots + copy sections)
  let trackContent = '';

  shotGroups.forEach((group, gi) => {
    // Insert copy sections that go BEFORE this shot group
    project.sections.forEach((sec, si) => {
      if (sec.at === group[0]) {
        const isLow = si % 2 === 1;
        trackContent += `
          <section class="pj-copy${isLow ? ' is-low' : ''}" aria-label="${sec.label}">
            <p class="pj-copy-label">[${sec.label}]</p>
            <div class="pj-copy-text">
              <h2 class="pj-copy-lead">${sec.lead}</h2>
              ${sec.body.map(b => `<p class="pj-copy-body">${b}</p>`).join('\n              ')}
            </div>
          </section>`;
      }
    });

    // Render shots
    if (group.length > 1) {
      // Paired shots - if vertical (e.g. phone screenshots), layout side-by-side (is-row)
      const isVertical = group.some(idx => project.shots[idx].height > project.shots[idx].width);
      trackContent += `
          <div class="pj-pair${isVertical ? ' is-row' : ''}">`;
      group.forEach(idx => {
        const shot = project.shots[idx];
        trackContent += `
            <figure class="pj-shot" style="aspect-ratio: ${shot.width} / ${shot.height}" data-caption="[Focus]" role="button" tabindex="0" aria-label="Zoom into ${shot.alt}">
              <img src="${shot.src}" alt="${shot.alt}" loading="${idx === 0 ? 'eager' : 'lazy'}" style="width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;" />
            </figure>`;
      });
      trackContent += `
          </div>`;
    } else {
      const idx = group[0];
      const shot = project.shots[idx];
      trackContent += `
          <figure class="pj-shot" style="aspect-ratio: ${shot.width} / ${shot.height}" data-caption="[Focus]" role="button" tabindex="0" aria-label="Zoom into ${shot.alt}">
            <img src="${shot.src}" alt="${shot.alt}" loading="${idx === 0 ? 'eager' : 'lazy'}" style="width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;" />
          </figure>`;
    }
  });

  // Insert remaining copy sections (at >= shots.length)
  project.sections.forEach((sec, si) => {
    if (sec.at >= project.shots.length) {
      const isLow = si % 2 === 1;
      trackContent += `
          <section class="pj-copy${isLow ? ' is-low' : ''}" aria-label="${sec.label}">
            <p class="pj-copy-label">[${sec.label}]</p>
            <div class="pj-copy-text">
              <h2 class="pj-copy-lead">${sec.lead}</h2>
              ${sec.body.map(b => `<p class="pj-copy-body">${b}</p>`).join('\n              ')}
            </div>
          </section>`;
    }
  });

  // Build services list
  const servicesDD = project.services.map(s => `<dd><span class="rv"><span class="rv-i rv-in">${s}</span></span></dd>`).join('');

  // Build results list
  const resultsDD = project.results.map(r => `<dd><span class="rv"><span class="rv-i rv-in">${r}</span></span></dd>`).join('');

  // Next project section
  let nextSection = '';
  if (next) {
    nextSection = `
          <!-- Next Project Cassette -->
          <section class="pj-next" aria-label="Next project">
            <p class="pj-next-info">
              <span class="pj-next-label">[Next tape]</span>
              ${next.title}
            </p>
            <a href="/work/${next.slug}" class="pj-next-tape" data-caption="[Play tape]" aria-label="Next: ${next.title}">
              <span class="pj-next-cassette" aria-hidden="true"></span>
              <span class="pj-next-sleeve">
                <img src="${next.sleeve}" alt="${next.title} sleeve" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;" />
                <canvas class="pj-next-wear" width="762" height="1150" aria-hidden="true"></canvas>
              </span>
            </a>
          </section>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${project.title} — PABIT</title>
  <meta name="description" content="${project.description}" />

  <link rel="stylesheet" href="/_next/static/immutable/chunks/24l721ux8dkx7.css" />
  <link rel="stylesheet" href="/styles.css" />
  <script>try{sessionStorage.setItem("navSeen","1")}catch(e){}window.addEventListener("click",function(e){var a=e.target.closest("a");if(!a)return;var href=a.getAttribute("href");if(!href||href.startsWith("#")||href.startsWith("mailto:")||href.startsWith("http")||href.startsWith("tel:")||a.target==="_blank"||a.hasAttribute("download"))return;try{sessionStorage.setItem("navSeen","1")}catch(err){}if(href===window.location.pathname){e.preventDefault();return;}e.stopPropagation();e.stopImmediatePropagation();},true);</script>
  <link rel="icon" href="/favicon.ico" sizes="48x48" type="image/x-icon" />
  <link rel="icon" href="/icon.svg" sizes="any" type="image/svg+xml" />
</head>

<body class="neuemontreal_705b3d90-module__U6r8ya__variable mono_1ff2e079-module__Y1-KXq__variable display_877b2927-module__pMBHAq__variable bit_76cc551e-module__fPAsiq__variable">
  <script>try{if(localStorage.getItem("bw")==="1")document.documentElement.classList.add("bw")}catch(e){}</script>

  <div class="tv">
    <main class="vhs pj">
      <!-- CRT Overlay -->
      <div class="vhs-crt" aria-hidden="true">
        <canvas class="vhs-crt-lines" aria-hidden="true"></canvas>
        <div class="grain" aria-hidden="true"><div class="grain-layer"></div></div>
        <div class="vhs-crt-roll"></div>
      </div>

      <!-- Retro Header -->
      <header class="vhs-head" data-tape-top="true" style="--source-ch:9;--first-ch:7">
        <a class="vhs-logo" href="/" aria-label="PABIT — home">
          <span class="vhs-logo-mark">
            <span class="vhs-logo-i is-in">
              <picture>
                <source media="(max-width: 700px)" srcSet="/brand/pabit-logo.svg" width="210" height="64"/>
                <img src="/brand/pabit-logo.svg" width="210" height="64" alt="PABIT — home"/>
              </picture>
            </span>
          </span>
          <img class="vhs-logo-rule" src="/brand/logo-rule.svg" width="210" height="1" alt=""/>
        </a>

        <span class="rv vhs-counter"><span class="rv-i rv-in"><span class="vhs-live-counter">00:00:00</span></span></span>
        <span class="rv vhs-home"><span class="rv-i rv-in"><a href="/">Home</a></span></span>

        <nav class="vhs-nav">
          <span class="rv"><span class="rv-i rv-in"><a href="/future-page-1">Projects</a></span></span>
          <span class="rv vhs-nav-about"><span class="rv-i rv-in"><a href="/profile">Profile</a></span></span>
          <span class="rv vhs-nav-gallery"><span class="rv-i rv-in"><a href="/news-watch">News Watch</a></span></span>
          <span class="rv"><span class="rv-i rv-in"><a href="mailto:hello@pabit.dev">Contact</a></span></span>
        </nav>
      </header>

      <!-- Main Project Discovery Reel -->
      <div class="pj-view" aria-label="${project.title} Case Study Discovery Track">
        <div class="pj-track">

          <!-- 1. Project Intro Section -->
          <section class="pj-intro" aria-label="${project.title}">
            <dl class="pj-meta">
              <div class="pj-detail">
                <dt><span class="rv"><span class="rv-i rv-in">[Client]</span></span></dt>
                <dd><span class="rv"><span class="rv-i rv-in">${project.client}</span></span></dd>
              </div>
              <div class="pj-detail">
                <dt><span class="rv"><span class="rv-i rv-in">[Year]</span></span></dt>
                <dd><span class="rv"><span class="rv-i rv-in">${project.year}</span></span></dd>
              </div>
              <div class="pj-detail">
                <dt><span class="rv"><span class="rv-i rv-in">[Services]</span></span></dt>
                ${servicesDD}
              </div>
              <div class="pj-detail">
                <dt><span class="rv"><span class="rv-i rv-in">[Results]</span></span></dt>
                ${resultsDD}
              </div>
            </dl>

            <div class="pj-story">
              <h1 class="pj-headline"><span class="rv"><span class="rv-i rv-in">${project.headline}</span></span></h1>
              <p class="pj-summary"><span class="rv"><span class="rv-i rv-in">${project.summary}</span></span></p>
              ${project.url && project.url.startsWith('http') ? `
              <span class="rv"><span class="rv-i rv-in">
                <a class="pj-live" href="${project.url}" target="_blank" rel="noopener noreferrer">
                  Visit Live Site[<span class="pj-live-arrow" aria-hidden="true">←</span>]
                </a>
              </span></span>` : (project.url ? `
              <span class="rv"><span class="rv-i rv-in">
                <a class="pj-live" href="${project.url}">
                  Return to Projects[<span class="pj-live-arrow" aria-hidden="true">←</span>]
                </a>
              </span></span>` : '')}
            </div>
          </section>

          <!-- 2. Gallery Shots & Copy Sections -->
          ${trackContent}

          <!-- 3. Next Project -->
          ${nextSection}

        </div>
      </div>

      <!-- Scroll Progress -->
      <div class="pj-progress" aria-hidden="true" style="--loaded: 0">
        <i class="vhs-loader-ticks"></i>
        <i class="vhs-loader-dashes"></i>
      </div>

      <!-- Lightbox Fullscreen Modal -->
      <div id="pjZoom" class="pj-zoom" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Fullscreen Preview" style="display:none;">
        <div class="pj-zoom-stage">
          <button type="button" class="pj-zoom-shot" data-caption="[Close]" aria-label="Close Preview">
            <img id="zoomImg" src="" alt="Fullscreen Shot" style="width:100%;height:100%;object-fit:contain;display:block;" />
            <video id="zoomVideo" src="" muted loop playsinline autoplay style="width:100%;height:100%;object-fit:contain;display:none;"></video>
          </button>
        </div>
        <button type="button" id="zoomClose" class="pj-zoom-close" aria-label="Close Fullscreen">CLOSE [X]</button>
        <button type="button" id="zoomPrev" class="pj-zoom-arrow is-prev" aria-label="Previous Image">
          <img src="/brand/arrow-next.svg" width="17" height="23" alt="" />
        </button>
        <button type="button" id="zoomNext" class="pj-zoom-arrow is-next" aria-label="Next Image">
          <img src="/brand/arrow-next.svg" width="17" height="23" alt="" />
        </button>
      </div>

      <!-- Retro Footer -->
      <footer class="vhs-foot" style="--source-ch:9;--first-ch:7">
        <span class="rv"><span class="rv-i rv-in"><span class="vhs-live-clock">00:00</span><span class="vhs-live-tz"> SAST</span></span></span>
        <span class="rv vhs-bw"><span class="rv-i rv-in"><button type="button" role="switch" aria-checked="false" class="vhs-bw-toggle">B&amp;W <span>[OFF]</span></button></span></span>
        <span class="rv vhs-source"><span class="rv-i rv-in"><span class="vhs-source-label">Source: PC</span></span></span>
        <span class="rv vhs-email"><span class="rv-i rv-in"><a href="mailto:hello@pabit.dev" aria-live="polite">Email</a></span></span>
      </footer>

    </main>

    <!-- CRT TV Glass Overlay -->
    <div class="tv-glass" aria-hidden="true"></div>
  </div>

  <script src="/projects-data.js" defer></script>
  <script src="/app-router.js" defer></script>
  <script src="/project-view.js" defer></script>
</body>
</html>`;
}

// Generate all pages
PROJECTS.forEach(project => {
  const dir = path.join(WORK_DIR, project.slug);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const html = buildPage(project);
  const outPath = path.join(dir, 'index.html');
  fs.writeFileSync(outPath, html, 'utf-8');
  console.log(`✓ Built: /work/${project.slug}/index.html`);
});

console.log(`\nDone! Generated ${PROJECTS.length} work pages.`);
