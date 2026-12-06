/**
 * Project Detail View Engine
 * Features:
 * - Authentic Curved CRT Barrel Bend Displacement Filter (useBend)
 * - Smooth horizontal discovery track (.pj-track) with drag, wheel, and spring inertia
 * - Fullscreen Lightbox Zoom modal (.pj-zoom) with keyboard navigation
 * - Scroll progress indicator (.pj-progress)
 * - Interactive Next Tape sleeve with procedural wear & ejection animation
 */

(() => {
  "use strict";

  // Procedural canvas wear on next tape sleeve
  function drawWear(canvas, seed = 20260) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    let s = seed;
    const rand = () => {
      s = (16807 * s) % 2147483647;
      return s / 2147483647;
    };

    ctx.fillStyle = "rgba(190, 160, 110, 0.08)";
    ctx.fillRect(0, 0, w, h);

    const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.72);
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(12, 8, 4, 0.38)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(255, 252, 244, 0.2)";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 28; i++) {
      const startX = rand() * w;
      const startY = rand() * h;
      const len = 15 + 75 * rand();
      const angle = rand() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(
        startX + Math.cos(angle) * len * 0.5 + (rand() - 0.5) * 12,
        startY + Math.sin(angle) * len * 0.5 + (rand() - 0.5) * 12,
        startX + Math.cos(angle) * len,
        startY + Math.sin(angle) * len
      );
      ctx.stroke();
    }
  }

  // Authentic CRT Barrel Bend SVG Displacement Filter with dynamic scale
  function createBendFilter(target, prefix = "crt-bend") {
    if (!target) return () => {};
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    if (isTouch) return () => {};

    const svgNS = "http://www.w3.org/2000/svg";
    const filterId = `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
    
    let defs = document.getElementById("crt-bend-defs");
    if (!defs) {
      const svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("width", "0");
      svg.setAttribute("height", "0");
      svg.style.position = "absolute";
      svg.style.pointerEvents = "none";

      defs = document.createElementNS(svgNS, "defs");
      defs.id = "crt-bend-defs";
      svg.appendChild(defs);
      document.body.appendChild(svg);
    }

    const filter = document.createElementNS(svgNS, "filter");
    filter.id = filterId;
    filter.setAttribute("x", "0");
    filter.setAttribute("y", "0");
    filter.setAttribute("width", "1");
    filter.setAttribute("height", "1");
    filter.setAttribute("primitiveUnits", "userSpaceOnUse");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    const feImage = document.createElementNS(svgNS, "feImage");
    feImage.setAttribute("preserveAspectRatio", "none");
    feImage.setAttribute("result", "map");

    const feDisp = document.createElementNS(svgNS, "feDisplacementMap");
    feDisp.setAttribute("in", "SourceGraphic");
    feDisp.setAttribute("in2", "map");
    feDisp.setAttribute("xChannelSelector", "R");
    feDisp.setAttribute("yChannelSelector", "G");

    filter.appendChild(feImage);
    filter.appendChild(feDisp);
    defs.appendChild(filter);

    let currentScale = 1;
    let baseScale = 0;
    let lastSize = "";

    const applyScale = () => {
      feDisp.setAttribute("scale", String(baseScale * currentScale));
      target.style.filter = currentScale > 0.001 ? `url(#${filterId})` : "";
    };

    const updateMap = () => {
      const w = target.offsetWidth;
      const h = target.offsetHeight;
      if (!w || !h || `${w}x${h}` === lastSize) return;
      lastSize = `${w}x${h}`;

      baseScale = 0.16 * Math.max(w, h);
      feImage.setAttribute("x", "0");
      feImage.setAttribute("y", "0");
      feImage.setAttribute("width", String(w));
      feImage.setAttribute("height", String(h));

      // 128x128 radial displacement map based on K = 0.16 CRT curvature
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const ctx = c.getContext("2d");
      const imgData = ctx.createImageData(128, 128);

      for (let y = 0; y < 128; y++) {
        const ny = (y + 0.5) / 128 * 2 - 1;
        for (let x = 0; x < 128; x++) {
          const nx = (x + 0.5) / 128 * 2 - 1;
          const dx = 0.16 * nx * ny * ny * (w / 2);
          const dy = 0.16 * ny * nx * nx * (h / 2);
          const idx = (128 * y + x) * 4;
          imgData.data[idx] = Math.round((0.5 + dx / baseScale) * 255);
          imgData.data[idx + 1] = Math.round((0.5 + dy / baseScale) * 255);
          imgData.data[idx + 2] = 128;
          imgData.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      feImage.setAttribute("href", c.toDataURL());
      applyScale();
    };

    updateMap();
    const ro = new ResizeObserver(updateMap);
    ro.observe(target);

    return (scale) => {
      currentScale = Math.max(0, Math.min(1, scale));
      applyScale();
    };
  }

  function initProjectView() {
    const view = document.querySelector(".pj-view");
    const track = document.querySelector(".pj-track");
    const progressBar = document.querySelector(".pj-progress");
    if (!view || !track) return;
    if (view.dataset.pjInitialized === "true") return;
    view.dataset.pjInitialized = "true";

    // Apply CRT Barrel Distortion displacement filter
    const setViewBend = createBendFilter(view, "crt-bend-view");
    setViewBend(1);

    // Draw wear on next tape canvas
    const nextWearCanvas = document.querySelector(".pj-next-wear");
    if (nextWearCanvas) drawWear(nextWearCanvas, 70331);

    // Track Items & Physics State
    let maxScroll = 0;
    let currentX = 0;
    let targetX = 0;
    let momentumV = 0; // Inertial fling velocity in px/sec
    let isDragging = false;
    let dragDist = 0;
    let pointerTracker = null;
    let lastTime = performance.now();
    let rAFId = null;

    // Cache shots for subtle parallax depth
    let shotItems = [];
    const cacheShots = () => {
      shotItems = [...track.querySelectorAll(".pj-shot")].map(el => ({
        el,
        left: el.offsetLeft + (el.parentElement === track ? 0 : el.parentElement.offsetLeft),
        at: currentX
      }));
    };

    const updateMaxScroll = () => {
      const isMobile = window.innerWidth <= 1024;
      if (isMobile) {
        maxScroll = Math.max(0, view.scrollHeight - view.clientHeight);
        track.style.transform = "";
        shotItems.forEach(s => { s.el.style.transform = ""; });
      } else {
        maxScroll = Math.max(0, track.scrollWidth - view.clientWidth);
        targetX = Math.max(0, Math.min(maxScroll, targetX));
        currentX = Math.max(0, Math.min(maxScroll, currentX));
        cacheShots();
      }
    };
    updateMaxScroll();
    window.addEventListener("resize", updateMaxScroll);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(updateMaxScroll);
      ro.observe(track);
      ro.observe(view);
    }

    // High-Precision Physics Animation Loop
    const loop = (time) => {
      const isMobile = window.innerWidth <= 1024;
      const dt = Math.min(0.1, Math.max(0.001, (time - lastTime) / 1000));
      lastTime = time;

      if (!isMobile) {
        // 1. Physical Inertial Coasting / Momentum Decay (from drag flings)
        if (momentumV) {
          targetX += momentumV * dt;
          targetX = Math.max(0, Math.min(maxScroll, targetX));
          // Friction decay (time constant tau = 0.35s)
          momentumV *= Math.exp(-dt / 0.35);
          // Zero out if velocity is negligible or when hitting bounds
          if (Math.abs(momentumV) < 8 || targetX <= 0 || targetX >= maxScroll) {
            momentumV = 0;
          }
        }

        // 2. Smooth Exponential Easing (Critically Damped — zero bounce, zero oscillation)
        // Snappy 1:1 feel during active pointer dragging (24), silky fluid glide when coasting/wheeling (7.5)
        const easeRate = isDragging ? 24 : 7.5;
        currentX += (targetX - currentX) * (1 - Math.exp(-easeRate * dt));

        // Precision settle without snapping
        if (Math.abs(targetX - currentX) < 0.25 && !momentumV) {
          currentX = targetX;
        }

        // Apply GPU accelerated transform
        track.style.transform = `translate3d(${-currentX.toFixed(2)}px, 0, 0)`;

        // Parallax depth lag on cards
        const clientW = view.clientWidth || 1200;
        const maxShift = 0.05 * clientW;
        for (const s of shotItems) {
          const lagSpeed = 3.5 + 2.0 * Math.min(1, Math.max(0, (s.left - currentX) / clientW));
          s.at += (currentX - s.at) * (1 - Math.exp(-lagSpeed * dt));
          if (Math.abs(currentX - s.at) < 0.8) {
            s.at = currentX;
          }
          const lag = maxShift * Math.tanh((currentX - s.at) * 0.2 / maxShift);
          s.el.style.transform = Math.abs(lag) >= 0.1 ? `translate3d(${lag.toFixed(1)}px, 0, 0)` : "";
        }

        // Scroll Progress Bar Update
        if (progressBar && maxScroll > 0) {
          const progress = Math.min(1, Math.max(0, currentX / maxScroll));
          progressBar.style.setProperty("--loaded", progress.toFixed(4));
        }
      }

      rAFId = requestAnimationFrame(loop);
    };
    rAFId = requestAnimationFrame(loop);

    // Pointer Drag Controls with Inertial Fling / Throw
    view.addEventListener("pointerdown", (e) => {
      if (window.innerWidth <= 1024) return;
      if (e.target.closest("button, a, .pj-zoom, .pj-next-tape")) return;
      if (e.button > 0) return; // Only left mouse button

      isDragging = true;
      momentumV = 0; // Interrupt any ongoing momentum
      dragDist = 0;
      view.classList.add("is-dragging");

      pointerTracker = {
        startX: e.clientX,
        lastX: e.clientX,
        lastTime: performance.now(),
        v: 0
      };
    });

    window.addEventListener("pointermove", (e) => {
      if (!isDragging || !pointerTracker) return;

      const now = performance.now();
      const dx = pointerTracker.lastX - e.clientX; // drag left -> reel moves right
      const dtMove = Math.max(8, now - pointerTracker.lastTime);

      dragDist += Math.abs(dx);

      // Instantaneous velocity in px/sec
      const instV = (dx / dtMove) * 1000;
      // Exponential rolling average for smooth velocity estimate
      pointerTracker.v = 0.65 * pointerTracker.v + 0.35 * instV;

      pointerTracker.lastX = e.clientX;
      pointerTracker.lastTime = now;

      targetX += dx;
      targetX = Math.max(0, Math.min(maxScroll, targetX));
    });

    const onPointerUp = () => {
      if (!isDragging) return;
      isDragging = false;
      view.classList.remove("is-dragging");

      if (pointerTracker) {
        const timeSinceMove = performance.now() - pointerTracker.lastTime;
        // If released within 85ms and has significant fling velocity, launch inertia
        if (timeSinceMove < 85 && Math.abs(pointerTracker.v) > 40) {
          momentumV = Math.max(-3500, Math.min(3500, pointerTracker.v));
        }
        pointerTracker = null;
      }
      setTimeout(() => { dragDist = 0; }, 80);
    };

    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    // Suppress clicks on items if user was performing a drag gesture
    view.addEventListener("click", (e) => {
      const isActionLink = e.target.closest("a, button");
      if (isActionLink) {
        // Direct clicks on links (such as .pj-live) should always navigate
        dragDist = 0;
        return;
      }
      if (dragDist > 6) {
        e.preventDefault();
        e.stopPropagation();
      }
      dragDist = 0;
    }, true);

    // Mouse Wheel and Trackpad Scrolling
    window.addEventListener("wheel", (e) => {
      if (document.querySelector(".pj-zoom.is-open")) return;
      if (window.innerWidth <= 1024) return;

      e.preventDefault();
      momentumV = 0; // Wheel interrupts pointer momentum

      let rawDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.deltaMode === 1) {
        // Line delta (e.g. Firefox)
        rawDelta *= 24;
      } else if (e.deltaMode === 2) {
        // Page delta
        rawDelta *= (view.clientWidth || window.innerWidth);
      }

      // Smooth step
      const scrollStep = rawDelta * 1.15;
      targetX = Math.max(0, Math.min(maxScroll, targetX + scrollStep));
    }, { passive: false });

    // Keyboard Arrow & Navigation Keys
    window.addEventListener("keydown", (e) => {
      if (document.querySelector(".pj-zoom.is-open")) return;
      if (window.innerWidth <= 1024) return;

      const step = 220;
      const pageStep = (view.clientWidth || 1000) * 0.75;

      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        momentumV = 0;
        targetX = Math.min(maxScroll, targetX + step);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        momentumV = 0;
        targetX = Math.max(0, targetX - step);
      } else if (e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        momentumV = 0;
        targetX = Math.min(maxScroll, targetX + pageStep);
      } else if (e.key === "PageUp") {
        e.preventDefault();
        momentumV = 0;
        targetX = Math.max(0, targetX - pageStep);
      } else if (e.key === "Home") {
        e.preventDefault();
        momentumV = 0;
        targetX = 0;
      } else if (e.key === "End") {
        e.preventDefault();
        momentumV = 0;
        targetX = maxScroll;
      }
    });

    // Mobile Vertical Scroll Progress
    view.addEventListener("scroll", () => {
      if (window.innerWidth <= 1024 && progressBar && maxScroll > 0) {
        const progress = Math.min(1, Math.max(0, view.scrollTop / maxScroll));
        progressBar.style.setProperty("--loaded", progress.toFixed(4));
      }
    }, { passive: true });

    // Fullscreen Fluid Lightbox Zoom System
    const zoomModal = document.getElementById("pjZoom");
    const zoomStage = zoomModal ? zoomModal.querySelector(".pj-zoom-stage") : null;
    const zoomShotBtn = zoomModal ? zoomModal.querySelector(".pj-zoom-shot") : null;
    const zoomImg = document.getElementById("zoomImg");
    const zoomVideo = document.getElementById("zoomVideo");
    const zoomClose = document.getElementById("zoomClose");
    const zoomPrev = document.getElementById("zoomPrev");
    const zoomNext = document.getElementById("zoomNext");
    const setZoomBend = zoomStage ? createBendFilter(zoomStage, "crt-bend-zoom") : () => {};
    setZoomBend(0);

    // Discover Project Shots & Media Elements
    const slug = window.location.pathname.replace(/^\/work\/?/, "").replace(/\/$/, "");
    const currentProject = window.PROJECTS_DATA?.[slug] ||
      Object.values(window.PROJECTS_DATA || {}).find(p => p.slug === slug);

    const shotFigures = [...track.querySelectorAll(".pj-shot")];
    const shotList = shotFigures.map((fig, idx) => {
      const img = fig.querySelector("img");
      const video = fig.querySelector("video");
      const isVideo = Boolean(video);
      const media = video || img;
      const projShot = currentProject?.shots?.[idx];

      let aspect = 16 / 9;
      if (projShot?.width && projShot?.height) {
        aspect = projShot.width / projShot.height;
      } else {
        const arMatch = fig.style.aspectRatio?.match(/([\d.]+)\s*\/\s*([\d.]+)/);
        if (arMatch) {
          aspect = parseFloat(arMatch[1]) / parseFloat(arMatch[2]);
        } else if (img && img.naturalWidth && img.naturalHeight) {
          aspect = img.naturalWidth / img.naturalHeight;
        }
      }

      return {
        fig,
        media,
        kind: isVideo ? "video" : "image",
        src: media?.getAttribute("src") || projShot?.src || "",
        alt: img?.alt || projShot?.alt || `Shot ${idx + 1}`,
        width: projShot?.width || (aspect * 1000),
        height: projShot?.height || 1000,
        aspect: aspect || 1
      };
    });

    shotFigures.forEach((fig, idx) => {
      const img = fig.querySelector("img");
      if (img && !img.complete) {
        img.addEventListener("load", () => {
          if (shotList[idx] && img.naturalWidth && img.naturalHeight) {
            shotList[idx].aspect = img.naturalWidth / img.naturalHeight;
            shotList[idx].width = img.naturalWidth;
            shotList[idx].height = img.naturalHeight;
          }
        });
      }
    });

    function calculateZoomTarget(slide) {
      if (!zoomModal) return null;
      const rZoom = zoomModal.getBoundingClientRect();
      const w = rZoom.width;
      const h = rZoom.height;
      if (!w || !h) return null;

      const aspect = (slide && slide.width && slide.height) ? (slide.width / slide.height) : 16 / 9;
      let targetW, targetH;
      if (aspect > w / h) {
        targetW = w;
        targetH = w / aspect;
      } else {
        targetH = h;
        targetW = h * aspect;
      }

      return {
        l: rZoom.left + (w - targetW) / 2,
        t: rZoom.top + (h - targetH) / 2,
        w: targetW,
        h: targetH,
        ox: rZoom.left,
        oy: rZoom.top
      };
    }

    let activeZoomIdx = 0;
    let isClosing = false;
    let animState = null;

    function renderZoomFrame() {
      if (!zoomShotBtn || !animState) return;
      const { cur, zoom, page } = animState;
      const scale = cur.w / zoom.w;

      zoomShotBtn.style.transformOrigin = `${zoom.l - zoom.ox}px ${zoom.t - zoom.oy}px`;
      const isIdentity = Math.abs(cur.l - zoom.l) < 0.05 &&
                         Math.abs(cur.t - zoom.t) < 0.05 &&
                         Math.abs(scale - 1) < 0.0001;

      zoomShotBtn.style.transform = isIdentity ? "" : `translate3d(${(cur.l - zoom.l).toFixed(2)}px, ${(cur.t - zoom.t).toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;

      const span = zoom.w - page.w;
      const s = span ? Math.min(1, Math.max(0, (cur.w - page.w) / span)) : 1;

      // CRT barrel curve carries on smoothly until it opens, and then flattens;
      // On close, the curve carries on and smoothly returns to its original place on the page.
      setZoomBend(1 - s);
      zoomModal.style.setProperty("--zp", s.toFixed(4));
    }

    function stepZoomAnim(time) {
      if (!animState) return;
      const dt = Math.max(0.001, Math.min(0.1, (time - animState.last) / 1000));
      animState.last = time;

      // Coupled exponential easing (aim tracks to at 22, cur tracks aim smoothly at 7.5)
      const aimRate = 1 - Math.exp(-22 * dt);
      const curRate = 1 - Math.exp(-7.5 * dt);

      const { aim, cur, to } = animState;
      for (const k of ["l", "t", "w", "h"]) {
        aim[k] += (to[k] - aim[k]) * aimRate;
        cur[k] += (aim[k] - cur[k]) * curRate;
      }

      const diff = Math.max(
        Math.abs(to.l - cur.l),
        Math.abs(to.t - cur.t),
        Math.abs(to.w - cur.w),
        Math.abs(to.h - cur.h)
      );

      if (diff < 0.25) {
        Object.assign(cur, to);
        Object.assign(aim, to);
      }

      renderZoomFrame();

      if (diff < 0.25) {
        const doneCb = animState.done;
        animState.done = null;
        animState.raf = 0;
        if (doneCb) doneCb();
      } else {
        animState.raf = requestAnimationFrame(stepZoomAnim);
      }
    }

    function startZoomAnim() {
      if (!animState) return;
      if (animState.raf) cancelAnimationFrame(animState.raf);
      animState.last = performance.now();
      animState.raf = requestAnimationFrame(stepZoomAnim);
    }

    function openZoom(index, clickedEl) {
      if (!zoomModal || shotList.length === 0 || isClosing) return;
      activeZoomIdx = (index + shotList.length) % shotList.length;
      const slide = shotList[activeZoomIdx];
      if (!slide) return;

      if (slide.kind === "video") {
        if (zoomImg) zoomImg.style.display = "none";
        if (zoomVideo) {
          zoomVideo.style.display = "block";
          zoomVideo.src = slide.src;
          zoomVideo.play().catch(() => {});
        }
      } else {
        if (zoomVideo) {
          zoomVideo.pause();
          zoomVideo.style.display = "none";
        }
        if (zoomImg) {
          zoomImg.style.display = "block";
          zoomImg.src = slide.src;
          zoomImg.alt = slide.alt;
        }
      }

      zoomModal.style.display = "block";
      zoomModal.classList.remove("is-closing");
      zoomModal.classList.add("is-open", "is-grown");
      zoomModal.setAttribute("aria-hidden", "false");

      const zoomTarget = calculateZoomTarget(slide);
      if (!zoomTarget) return;

      const sourceEl = clickedEl || slide.fig;
      const rFrom = sourceEl ? sourceEl.getBoundingClientRect() : null;

      if (!rFrom || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setZoomBend(0);
        zoomModal.style.setProperty("--zp", "1");
        if (zoomShotBtn) zoomShotBtn.style.transform = "";
        return;
      }

      const from = {
        l: rFrom.left,
        t: rFrom.top,
        w: rFrom.width,
        h: rFrom.height
      };

      animState = {
        cur: { ...from },
        aim: { ...from },
        to: { l: zoomTarget.l, t: zoomTarget.t, w: zoomTarget.w, h: zoomTarget.h },
        page: from,
        zoom: zoomTarget,
        raf: 0,
        last: performance.now(),
        done: () => {
          if (zoomShotBtn) zoomShotBtn.style.transform = "";
          setZoomBend(0);
          zoomModal.style.setProperty("--zp", "1");
        }
      };

      renderZoomFrame();
      startZoomAnim();
    }

    function closeZoom() {
      if (!zoomModal || isClosing || !zoomModal.classList.contains("is-open")) return;
      isClosing = true;
      zoomModal.classList.add("is-closing");

      const slide = shotList[activeZoomIdx];
      const currentFig = slide?.fig;
      const rTo = currentFig ? currentFig.getBoundingClientRect() : null;
      const zoomTarget = calculateZoomTarget(slide);

      if (!rTo || !zoomTarget || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finalizeClose();
        return;
      }

      const to = {
        l: rTo.left,
        t: rTo.top,
        w: rTo.width,
        h: rTo.height
      };

      const cur = animState ? animState.cur : { l: zoomTarget.l, t: zoomTarget.t, w: zoomTarget.w, h: zoomTarget.h };
      const aim = animState ? animState.aim : { ...cur };

      animState = {
        cur: cur,
        aim: aim,
        to: to,
        page: to,
        zoom: zoomTarget,
        raf: animState?.raf || 0,
        last: performance.now(),
        done: finalizeClose
      };

      startZoomAnim();
    }

    function finalizeClose() {
      isClosing = false;
      if (animState?.raf) cancelAnimationFrame(animState.raf);
      animState = null;
      if (zoomModal) {
        zoomModal.classList.remove("is-open", "is-grown", "is-closing");
        zoomModal.style.display = "none";
        zoomModal.setAttribute("aria-hidden", "true");
        zoomModal.style.removeProperty("--zp");
      }
      if (zoomShotBtn) zoomShotBtn.style.transform = "";
      if (zoomVideo) zoomVideo.pause();
      setZoomBend(0);
    }

    function changeSlide(newIdx) {
      if (shotList.length === 0 || !zoomModal.classList.contains("is-open") || isClosing) return;
      activeZoomIdx = (newIdx + shotList.length) % shotList.length;
      const slide = shotList[activeZoomIdx];
      if (!slide) return;

      if (slide.fig && window.innerWidth > 1024) {
        const figLeft = slide.fig.offsetLeft;
        const figWidth = slide.fig.offsetWidth;
        const viewWidth = view.clientWidth;
        targetX = Math.max(0, Math.min(maxScroll, figLeft - (viewWidth - figWidth) / 2));
      }

      if (slide.kind === "video") {
        if (zoomImg) zoomImg.style.display = "none";
        if (zoomVideo) {
          zoomVideo.style.display = "block";
          zoomVideo.src = slide.src;
          zoomVideo.play().catch(() => {});
        }
      } else {
        if (zoomVideo) {
          zoomVideo.pause();
          zoomVideo.style.display = "none";
        }
        if (zoomImg) {
          zoomImg.style.display = "block";
          zoomImg.src = slide.src;
          zoomImg.alt = slide.alt;
        }
      }

      const newTarget = calculateZoomTarget(slide);
      if (newTarget && animState) {
        animState.zoom = newTarget;
        animState.to = { l: newTarget.l, t: newTarget.t, w: newTarget.w, h: newTarget.h };
        startZoomAnim();
      } else if (zoomShotBtn) {
        zoomShotBtn.style.transform = "";
      }
    }

    if (zoomClose) zoomClose.addEventListener("click", closeZoom);
    if (zoomShotBtn) zoomShotBtn.addEventListener("click", closeZoom);
    if (zoomPrev) zoomPrev.addEventListener("click", (e) => { e.stopPropagation(); changeSlide(activeZoomIdx - 1); });
    if (zoomNext) zoomNext.addEventListener("click", (e) => { e.stopPropagation(); changeSlide(activeZoomIdx + 1); });

    zoomModal.addEventListener("click", (e) => {
      if (e.target === zoomModal || e.target === zoomStage) {
        closeZoom();
      }
    });

    window.addEventListener("keydown", (e) => {
      if (zoomModal && zoomModal.classList.contains("is-open")) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeZoom();
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          changeSlide(activeZoomIdx - 1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          changeSlide(activeZoomIdx + 1);
        }
      }
    });

    window.addEventListener("resize", () => {
      if (zoomModal && zoomModal.classList.contains("is-open") && !isClosing) {
        const slide = shotList[activeZoomIdx];
        if (slide) {
          const newTarget = calculateZoomTarget(slide);
          if (newTarget && animState) {
            animState.zoom = newTarget;
            animState.to = { l: newTarget.l, t: newTarget.t, w: newTarget.w, h: newTarget.h };
            animState.cur = { l: newTarget.l, t: newTarget.t, w: newTarget.w, h: newTarget.h };
            animState.aim = { ...animState.cur };
          }
          renderZoomFrame();
        }
      }
    });

    // Handle clicks on shots and figures across the page
    shotList.forEach((item, idx) => {
      item.fig.addEventListener("click", (e) => {
        if (dragDist > 6) return;
        openZoom(idx, item.fig);
      });
      item.fig.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openZoom(idx, item.fig);
        }
      });
    });

    view.addEventListener("click", (e) => {
      if (dragDist > 6) return;
      const shotEl = e.target.closest(".pj-shot");
      if (shotEl) {
        const idx = shotList.findIndex(s => s.fig === shotEl);
        if (idx !== -1) {
          openZoom(idx, shotEl);
          return;
        }
      }
      const imgEl = e.target.closest("img, video");
      if (imgEl && !imgEl.closest(".pj-zoom, .pj-next-tape, .vhs-logo, .vhs-head, .vhs-foot")) {
        const parentShot = imgEl.closest(".pj-shot");
        const idx = parentShot ? shotList.findIndex(s => s.fig === parentShot) : -1;
        if (idx !== -1) {
          openZoom(idx, imgEl);
        }
      }
    });

    // Next Tape Hover Ejection
    const nextTape = document.querySelector(".pj-next-tape");
    if (nextTape) {
      nextTape.addEventListener("pointerenter", () => nextTape.classList.add("is-out"));
      nextTape.addEventListener("pointerleave", () => nextTape.classList.remove("is-out"));
    }
    window.initProjectView = initProjectView;
  }

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", initProjectView);
  } else {
    initProjectView();
  }
})();
