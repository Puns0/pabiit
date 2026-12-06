/**
 * Profile 3D VHS Sleeve & Certificate Inspection Engine
 * Features:
 * - 3D CSS perspective box with dynamic tilt and 360-degree spin physics
 * - Procedural canvas wear rendering (analog film scratches, vignette, edge wear)
 * - Interactive tape cassette pull-out & push-in animation
 * - 3D waving ribbon certificate canvas inspection on hover ([data-cert])
 * - Audio synthesizers for tactile click feedback
 */

(() => {
  "use strict";

  // Procedural canvas wear generator
  function drawProceduralWear(canvas, seed = 2026) {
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

    // 1. Subtle warm aged tint
    ctx.fillStyle = "rgba(190, 160, 110, 0.08)";
    ctx.fillRect(0, 0, w, h);

    // 2. Corner vignetting & dark border patina
    const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.72);
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(12, 8, 4, 0.42)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);

    // 3. Worn cardboard edges & chipped corners
    const edgeColor = "rgba(238, 232, 218, 0.45)";
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 2.0;

    // Corner stress marks
    [[0, 0], [w, 0], [0, h], [w, h]].forEach(([cx, cy]) => {
      const radius = 35 + 40 * rand();
      const cornerGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      cornerGrad.addColorStop(0, "rgba(238, 232, 218, 0.55)");
      cornerGrad.addColorStop(0.5, "rgba(238, 232, 218, 0.15)");
      cornerGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = cornerGrad;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    });

    // 4. Subtle scratches and dust fibers
    ctx.strokeStyle = "rgba(255, 252, 244, 0.22)";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 28; i++) {
      const startX = rand() * w;
      const startY = rand() * h;
      const len = 15 + 80 * rand();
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

  // Sound Engine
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
        osc.frequency.setValueAtTime(1100, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, this.ctx.currentTime + 0.03);
        gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.03);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.03);
      } catch (e) {}
    }
    playEject() {
      try {
        this.init();
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(65, now + 0.22);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(now + 0.22);
      } catch (e) {}
    }
  }
  const audio = new RetroAudio();

  function initProfileSleeve() {
    const sleeve = document.querySelector(".vhs-sleeve");
    const spinContainer = document.querySelector(".sleeve-spin");
    const coverBtn = document.querySelector(".sleeve-cover");
    if (!sleeve || !spinContainer) return;

    // 1. Draw procedural wear on canvases
    const wearCanvases = document.querySelectorAll(".sleeve-wear");
    wearCanvases.forEach((c, idx) => drawProceduralWear(c, 20260 + idx * 501));

    // 2. Interactive Tape Ejection / Insertion
    if (coverBtn) {
      coverBtn.addEventListener("click", () => {
        const isOut = sleeve.getAttribute("data-out") === "true";
        sleeve.setAttribute("data-out", isOut ? "false" : "true");
        if (isOut) {
          audio.playClick();
        } else {
          audio.playEject();
        }
      });
    }

    // 3. 3D Perspective Tilt & Spin Physics
    let targetTiltX = 0;
    let targetTiltY = 0;
    let currentTiltX = 0;
    let currentTiltY = 0;
    let spinAngle = 0;
    let targetSpin = 0;
    let spinVelocity = 0;
    let isDragging = false;
    let startX = 0;
    let lastX = 0;

    window.addEventListener("pointermove", (e) => {
      const rect = sleeve.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const normX = (e.clientX - centerX) / (window.innerWidth / 2);
      const normY = (e.clientY - centerY) / (window.innerHeight / 2);

      targetTiltX = normX * 14;
      targetTiltY = -normY * 10;

      if (isDragging) {
        const dx = e.clientX - lastX;
        targetSpin += dx * 0.7;
        lastX = e.clientX;
      }
    });

    sleeve.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      isDragging = true;
      startX = e.clientX;
      lastX = e.clientX;
    });

    window.addEventListener("pointerup", () => {
      if (!isDragging) return;
      isDragging = false;
      // Snap to nearest 0 or 180 degrees
      const mod = ((targetSpin % 360) + 360) % 360;
      targetSpin = mod > 90 && mod < 270 ? Math.floor(targetSpin / 360) * 360 + 180 : Math.round(targetSpin / 360) * 360;
    });

    window.addEventListener("wheel", (e) => {
      if (!sleeve.matches(":hover")) return;
      targetSpin += (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * 0.45;
    }, { passive: true });

    // Physics Animation Loop
    const loop = () => {
      currentTiltX += (targetTiltX - currentTiltX) * 0.08;
      currentTiltY += (targetTiltY - currentTiltY) * 0.08;

      const spring = (targetSpin - spinAngle) * 0.12;
      spinVelocity += spring;
      spinVelocity *= 0.82;
      spinAngle += spinVelocity;

      spinContainer.style.transform = `rotateX(${currentTiltY.toFixed(2)}deg) rotateY(${(spinAngle + currentTiltX).toFixed(2)}deg)`;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // 4. Floating 3D Waving Ribbon Certificate Preview Canvas
  function initCertificatePreview() {
    const certCanvas = document.querySelector(".vhs-cert");
    if (!certCanvas) return;
    const ctx = certCanvas.getContext("2d");
    if (!ctx) return;

    const certMap = {
      "awwwards jury": "/certificates/awwwards-jury.webp",
      "awwwards honorable mention": "/certificates/awwwards-honors-remyshoots.webp",
      "cssda special kudos": "/certificates/cssda-special-kudos-remyshoots.webp",
      "cssda best ui design": "/certificates/cssda-best-ui-remyshoots.webp",
      "cssda best ux design": "/certificates/cssda-best-ux-remyshoots.webp",
      "cssda best innovation": "/certificates/cssda-best-innovation-remyshoots.webp"
    };

    const imageCache = new Map();
    Object.entries(certMap).forEach(([k, src]) => {
      const img = new Image();
      img.src = src;
      imageCache.set(k, img);
    });

    let currentCert = null;
    let targetX = 0, targetY = 0;
    let posX = 0, posY = 0;
    let isVisible = false;
    let wavePhase = 0;

    const certElements = document.querySelectorAll("[data-cert]");
    certElements.forEach((el) => {
      el.addEventListener("pointerenter", () => {
        const key = (el.getAttribute("data-cert") || "").trim().toLowerCase();
        const img = imageCache.get(key);
        if (img) {
          currentCert = img;
          isVisible = true;
          certCanvas.classList.add("is-in");
          audio.playClick();
        }
      });

      el.addEventListener("pointerleave", () => {
        isVisible = false;
        certCanvas.classList.remove("is-in");
        currentCert = null;
      });
    });

    window.addEventListener("pointermove", (e) => {
      targetX = e.clientX + 24;
      targetY = e.clientY - 120;
    });

    const renderCert = () => {
      if (isVisible && currentCert && currentCert.complete && currentCert.naturalWidth > 0) {
        wavePhase += 0.06;
        posX += (targetX - posX) * 0.18;
        posY += (targetY - posY) * 0.18;

        const w = 240;
        const h = Math.round(w * (currentCert.naturalHeight / currentCert.naturalWidth));

        if (certCanvas.width !== w + 30 || certCanvas.height !== h + 30) {
          certCanvas.width = w + 30;
          certCanvas.height = h + 30;
        }

        certCanvas.style.transform = `translate3d(${posX.toFixed(1)}px, ${posY.toFixed(1)}px, 0)`;
        ctx.clearRect(0, 0, certCanvas.width, certCanvas.height);

        // Render waving ribbon slices
        const slices = 40;
        const sliceW = w / slices;
        for (let i = 0; i < slices; i++) {
          const sx = (i / slices) * currentCert.naturalWidth;
          const sw = currentCert.naturalWidth / slices;
          const wave = Math.sin(wavePhase + i * 0.22) * 8;
          const shadow = Math.cos(wavePhase + i * 0.22) * 0.15;

          ctx.drawImage(currentCert, sx, 0, sw, currentCert.naturalHeight, 15 + i * sliceW, 15 + wave, sliceW + 0.5, h);

          // Additive shadow & highlight
          if (shadow > 0) {
            ctx.fillStyle = `rgba(255, 255, 255, ${shadow})`;
          } else {
            ctx.fillStyle = `rgba(0, 0, 0, ${-shadow * 1.5})`;
          }
          ctx.fillRect(15 + i * sliceW, 15 + wave, sliceW + 0.5, h);
        }
      } else {
        ctx.clearRect(0, 0, certCanvas.width, certCanvas.height);
      }
      requestAnimationFrame(renderCert);
    };
    requestAnimationFrame(renderCert);
  }

  window.addEventListener("DOMContentLoaded", () => {
    initProfileSleeve();
    initCertificatePreview();
  });
})();
