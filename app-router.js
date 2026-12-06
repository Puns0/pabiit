/**
 * PABIT Universal Client-Side Router & CRT Runtime
 * Handles:
 * - Instant seamless transitions between Home, Profile, News Watch, and Project Work pages
 * - History API (pushState / popstate) navigation without 404 or full page reloads
 * - CRT scanlines, grain, roll bar, real-time clock, VHS timecode counter
 * - B&W phosphor monitor mode toggle
 * - Custom cursor caption follower
 * - Audio synthesizers (blip, click, eject)
 */

(() => {
  "use strict";

  // Audio Synthesizer
  class RetroAudio {
    constructor() {
      this.ctx = null;
    }
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    }
    playClick() {
      try {
        this.init();
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(1200, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(350, this.ctx.currentTime + 0.03);
        gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.03);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.03);
      } catch (e) {}
    }
  }
  const sound = new RetroAudio();

  // CRT Curved Scanlines Canvas
  function initCrtLines() {
    const canvas = document.querySelector(".vhs-crt-lines");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const render = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const K = 0.14;
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";

      const step = 3;
      const extra = Math.ceil(h * K);
      for (let y = -extra; y < h + extra; y += step) {
        ctx.beginPath();
        for (let x = 0; x <= w + 12; x += 12) {
          const normX = (x - cx) / cx;
          const curveY = cy + (y - cy) / (1 + K * normX * normX);
          if (x === 0) ctx.moveTo(x, curveY);
          else ctx.lineTo(x, curveY);
        }
        for (let x = 12 * Math.ceil((w + 12) / 12); x >= 0; x -= 12) {
          const normX = (x - cx) / cx;
          const curveY = cy + (y - cy) / (1 + K * normX * normX) + 1;
          ctx.lineTo(x, curveY);
        }
        ctx.fill();
      }
    };

    render();
    window.addEventListener("resize", render, { passive: true });
  }

  // Clocks and Live Timers
  function initClocks() {
    const footClocks = document.querySelectorAll(".vhs-live-clock");
    const footTzs = document.querySelectorAll(".vhs-live-tz");
    const counters = document.querySelectorAll(".vhs-live-counter");

    const updateRealTime = () => {
      const now = new Date();
      const h = String(now.getHours()).padStart(2, "0");
      const m = String(now.getMinutes()).padStart(2, "0");
      footClocks.forEach(el => el.textContent = `${h}:${m}`);
      footTzs.forEach(el => el.textContent = " SAST");
    };
    updateRealTime();
    setInterval(updateRealTime, 10000);

    const startTime = Date.now();
    const updateCounter = () => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const h = String(Math.floor(elapsed / 3600)).padStart(2, "0");
      const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
      const s = String(elapsed % 60).padStart(2, "0");
      counters.forEach(el => el.textContent = `${h}:${m}:${s}`);
    };
    setInterval(updateCounter, 1000);
  }

  // B&W Toggle
  function initBwToggle() {
    const toggles = document.querySelectorAll(".vhs-bw-toggle");
    const setBw = (active) => {
      document.documentElement.classList.toggle("bw", active);
      toggles.forEach(btn => {
        btn.setAttribute("aria-checked", active ? "true" : "false");
        const span = btn.querySelector("span");
        if (span) {
          const targetText = active ? "[ON]" : "[OFF]";
          if (span.textContent.trim() !== targetText) {
            span.textContent = targetText;
          }
        }
      });
      try {
        localStorage.setItem("bw", active ? "1" : "0");
      } catch (e) {}
    };

    const initial = localStorage.getItem("bw") === "1";
    if (initial) {
      setBw(true);
    }

    toggles.forEach(btn => {
      btn.addEventListener("click", () => {
        sound.playClick();
        const next = !document.documentElement.classList.contains("bw");
        setBw(next);
      });
    });
  }

  // Device Detector
  function detectDevice() {
    const ua = navigator.userAgent;
    if (/iPhone/i.test(ua)) return "iPhone";
    if (/iPad/i.test(ua)) return "iPad";
    if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? "Android Phone" : "Android Tablet";
    if (/Macintosh/i.test(ua)) {
      const w = Math.max(screen.width, screen.height);
      const h = Math.min(screen.width, screen.height);
      if (w >= 1728 && h >= 1117) return "MacBook 16″";
      if (w >= 1512 && h >= 982) return "MacBook 14″";
      if (w >= 1440) return "MacBook Air";
      return "Mac Display";
    }
    if (/Windows/i.test(ua)) return "PC / Windows";
    if (/Linux/i.test(ua)) return "Linux";
    return "CRT Monitor";
  }

  function initDeviceLabel() {
    const labels = document.querySelectorAll(".vhs-source-label");
    const deviceName = detectDevice();
    labels.forEach(l => l.textContent = `Source: ${deviceName}`);
  }

  // Contact Email Copy Feedback
  function initEmailLinks() {
    const links = document.querySelectorAll("a[href^='mailto:']");
    links.forEach(a => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        sound.playClick();
        const email = a.getAttribute("href").replace("mailto:", "") || "hello@pabit.dev";
        if (navigator.clipboard) {
          navigator.clipboard.writeText(email).then(() => {
            const original = a.textContent;
            a.textContent = "Copied!";
            setTimeout(() => a.textContent = original, 1600);
          }).catch(() => {});
        }
      });
    });
  }

  // ===== Native CRT View Transition Page Router =====
  function navigateTo(href) {
    if (!href || href === window.location.pathname) return;
    const a = document.createElement("a");
    a.href = href;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  window.navigateTo = navigateTo;
  window.navigateWithGlitch = navigateTo;

  // Intercept internal link clicks in capture phase to prevent Next.js client hijack
  function initRouter() {
    window.addEventListener("click", (e) => {
      const link = e.target.closest("a");
      if (!link) return;

      const href = link.getAttribute("href");
      if (!href) return;

      // Ignore external, mailto, tel, hash, or blank targets
      if (
        href.startsWith("mailto:") ||
        href.startsWith("http://") ||
        href.startsWith("https://") ||
        href.startsWith("#") ||
        href.startsWith("tel:") ||
        link.target === "_blank" ||
        link.hasAttribute("download")
      ) {
        return;
      }

      // Don't intercept if already on the exact same page
      if (href === window.location.pathname) {
        e.preventDefault();
        return;
      }

      // Record navigation state so returning to Home uses instant view-transition
      try { sessionStorage.setItem("navSeen", "1"); } catch(err) {}

      // Prevent Next.js from hijacking with RSC, allowing browser to execute cross-document view transition
      e.stopPropagation();
      e.stopImmediatePropagation();
    }, true);
  }

  // Ensure document.title always matches PABIT branding
  function initTitleSanitizer() {
    const sanitize = () => {
      if (!document.title) return;
      let t = document.title;
      t = t.replace(/\bArc\b/gi, "PABIT");
      t = t.replace(/©|&copy;|&#169;|&#x27;26|'26/g, "");
      t = t.replace(/\s*—\s*$/, "").replace(/\s+/g, " ").trim();
      if (document.title !== t) {
        document.title = t;
      }
    };
    sanitize();
    const titleEl = document.querySelector("title");
    if (titleEl) {
      const observer = new MutationObserver(sanitize);
      observer.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    initTitleSanitizer();
    initCrtLines();
    initClocks();
    initBwToggle();
    initDeviceLabel();
    initEmailLinks();
    initRouter();
  });
})();
