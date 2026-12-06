/**
 * PABIT Presentations Arc Deck Engine — Sideways Tape Deck & Stacked Editorial Layout
 *
 * Clones the exact layout, 3D VHS cassette physics, and borderless editorial showcase
 * of projects-arc-deck.js for the 4 archived interactive presentations.
 */

(() => {
  "use strict";

  // Audio Synthesizer for tactile feedback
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
    playTick() {
      try {
        this.init();
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(800, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.02);
        gain.gain.setValueAtTime(0.03, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.02);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.02);
      } catch (e) {}
    }
    playClick() {
      try {
        this.init();
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(1200, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(350, this.ctx.currentTime + 0.04);
        gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.04);
      } catch (e) {}
    }
  }
  const sound = new RetroAudio();

  // Exact Homepage drawWear Routine
  function drawWear(ctx, w, h, seed = 20260) {
    let s = seed;
    const rand = () => {
      s = (16807 * s) % 2147483647;
      return s / 2147483647;
    };
    const l = (alpha) => `rgba(238, 232, 218, ${alpha})`;

    ctx.save();

    for (const [t, n, o, a] of [
      [0, 4, w, 4],
      [0, h - 4, w, h - 4],
      [4, 0, 4, h],
      [w - 4, 0, w - 4, h]
    ]) {
      ctx.strokeStyle = l(0.45);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let r = 0; r < 20; r++) {
        if (rand() < 0.35) continue;
        const r1 = r / 20;
        const r2 = (r + 0.5 + 0.5 * rand()) / 20;
        const j = () => (rand() - 0.5) * 2;
        ctx.moveTo(t + (o - t) * r1 + j(), n + (a - n) * r1 + j());
        ctx.lineTo(t + (o - t) * r2 + j(), n + (a - n) * r2 + j());
      }
      ctx.stroke();
    }

    for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
      const r = 30 + 40 * rand();
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, l(0.65));
      grad.addColorStop(0.4, l(0.20));
      grad.addColorStop(1, l(0));
      ctx.fillStyle = grad;
      ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    }

    for (let t = 0; t < 16; t++) {
      const sx = rand() * w;
      const sy = rand() * h;
      const angle = rand() * Math.PI;
      const len = 20 + 120 * rand();
      ctx.strokeStyle = `rgba(255, 252, 244, ${0.08 + 0.18 * rand()})`;
      ctx.lineWidth = 0.5 + rand();
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        sx + Math.cos(angle) * len * 0.5 + (rand() - 0.5) * 12,
        sy + Math.sin(angle) * len * 0.5 + (rand() - 0.5) * 12,
        sx + Math.cos(angle) * len,
        sy + Math.sin(angle) * len
      );
      ctx.stroke();
    }

    ctx.restore();
  }

  // Exact Homepage Physics Math
  function springTo(x, v, target, dt, k = 7.5) {
    const diff = x - target;
    const decay = Math.exp(-k * dt);
    const springVel = v + k * diff;
    return {
      x: target + (diff + springVel * dt) * decay,
      v: (v - springVel * k * dt) * decay
    };
  }

  function settleSlot(pos, from, spacing = 1.0, n = 0.12) {
    const slot = Math.round(pos / spacing) * spacing;
    const delta = pos - from;
    return Math.abs(slot - from) < spacing / 2 && Math.abs(delta) > spacing * n
      ? from + Math.sign(delta) * spacing
      : slot;
  }

  function releaseSpeed(dragV, dt, maxV = 4500) {
    return Math.max(-maxV, Math.min(maxV, dragV * Math.exp(-Math.max(0, dt - 40) / 45)));
  }

  // Authentic VHS Tape Case Dimensions
  const CASE = { w: 196, h: 130, t: 30, wall: 1.2 };
  const TAPE = {
    w: 187.5,
    h: 102.5,
    t: 25,
    hubR: 13,
    flangeR: 37.2,
    rollerR: 3.6,
    reels: [
      { x: -53.5, y: -4.5 },
      { x: 53.5, y: -4.5 }
    ]
  };
  const CARD = { x: 0, y: -4.9, w: 79.6, h: 47.4, r: 2.2 };
  const PEEK = 24.0;
  const TAPE_SCALE = 0.0078;

  // Presentations Showcase Data Registry — 3 from pabiit repo + 1 from copre
  const PRESENTATIONS_DECK = [
    {
      id: "robotics-ai-drones",
      tapeNum: "TAPE 01",
      title: "Robotics & AI-Powered Drones",
      discipline: "Autonomous Systems • Edge AI • 2026",
      client: "SJB Institute of Technology",
      year: "2026",
      services: "GSAP Motion • Interactive Swarms & Sensors • Web Deck",
      results: "Team 12 Seminar • Industrial, Medical & Defense Robotics",
      cover: "/assets/shots/presentations/robotics-preview.png",
      focusY: 0.25,
      workUrl: "/presentations/robotics-and-ai-drones/robotics-and-ai-drones.html",
      hasImage: true,
      image: "/assets/shots/presentations/robotics-preview.png",
      imageAlt: "Robotics & AI-Powered Drones Interactive Presentation",
      lead: "Exploring how embodied intelligence powers autonomous manipulators, aerial swarms, and defense platforms.",
      summary: "An interactive scroll-driven presentation charting the evolution from classical industrial robotics to neural perception and GPS-denied UAVs. Walks through semantic mapping overlays, agricultural and disaster-response swarms, clinical surgical platforms, and counter-drone defense architectures.",
      brief: "PRESENTATION REEL 01 FROM THE ARCHIVE: TRACING REAL-TIME SLAM, EMBODIED VISION, AND COORDINATED AUTONOMOUS DRONE SWARMS ACROSS INDUSTRIAL, MEDICAL, AND DEFENSE DOMAINS.",
      liveUrl: "",
      accent: "#ff6b35"
    },
    {
      id: "indoor-navigation",
      tapeNum: "TAPE 02",
      title: "Indoor Navigation",
      discipline: "Spatial Computing • Graph Routing • 2026",
      client: "SJB Institute of Technology",
      year: "2026",
      services: "16-Slide PBL Deck • Topology Editor • A* Pathfinding",
      results: "PBL Showcase • Multi-Floor Campus Routing • QR Positioning",
      cover: "/assets/shots/indoor-nav/poster-indoor-navigation.png",
      focusY: 0.5,
      workUrl: "/presentations/indoor-navigation/presentation.html",
      hasImage: true,
      image: "/assets/shots/indoor-nav/presentation_title.png",
      imageAlt: "Indoor Navigation Presentation Deck",
      lead: "Project Based Learning presentation on zero-beacon campus indoor wayfinding.",
      summary: "A 16-slide interactive deck detailing how complex multi-story campus facilities are mapped into traversable spatial graphs. Covers the visual map editor, A* shortest-path routing across stairwells and corridors, QR-anchored entry discovery, and live event navigation.",
      brief: "PRESENTATION REEL 02 FROM THE ARCHIVE: ZERO-HARDWARE INDOOR WAYFINDING BUILT ON INTERACTIVE FLOOR GRAPHS, A* SEARCH, AND BROWSER-NATIVE QR POSITIONING.",
      liveUrl: "",
      accent: "#00ccff"
    },
    {
      id: "spanning-tree-computer-networks",
      tapeNum: "TAPE 03",
      title: "Spanning Tree & Computer Networks",
      discipline: "Discrete Math • Graph Theory • 2026",
      client: "SJB Institute of Technology (CSE - C)",
      year: "2026",
      services: "Kruskal & Prim Steppers • Broadcast Storm Sim • STP Lab",
      results: "Discrete Mathematics • 16 Interactive Slides • IEEE 802.1D",
      cover: "/assets/shots/presentations/spanning-trees-preview.png",
      focusY: 0.35,
      workUrl: "/presentations/spanning-tree-computer-networks/index.html",
      hasImage: true,
      image: "/assets/shots/presentations/spanning-trees-preview.png",
      imageAlt: "Computer Network Design Using Spanning Trees Presentation",
      lead: "Computer Network Design Using Spanning Trees: eliminating broadcast storms with minimum spanning trees.",
      summary: "An interactive Discrete Mathematics and Graph Theory presentation demonstrating why naive redundant Ethernet links trigger broadcast storms. Includes step-by-step Kruskal's and Prim's MST visualizers, IEEE 802.1D Spanning Tree Protocol root-bridge elections, and live link-failover demos.",
      brief: "PRESENTATION REEL 03 FROM THE ARCHIVE: MODELLING SWITCHED ETHERNET TOPOLOGIES AS WEIGHTED GRAPHS TO PROVE LOOP-FREE CONNECTIVITY VIA SPANNING TREES.",
      liveUrl: "",
      accent: "#e84825"
    },
    {
      id: "static-memory-sram",
      tapeNum: "TAPE 04",
      title: "Static Memory (SRAM)",
      discipline: "Computer Organization • VLSI Memory • 2026",
      client: "COA • 2nd-Year CSE",
      year: "2026",
      services: "14 Interactive Slides • 6T Cell, Array & Expansion Sims",
      results: "Live 16x4 Array Decoder • Read/Write Waveforms • SRAM vs DRAM",
      cover: "/assets/shots/presentations/sram-preview.png",
      focusY: 0.35,
      workUrl: "/presentations/copre/index.html",
      hasImage: true,
      image: "/assets/shots/presentations/sram-preview.png",
      imageAlt: "Static Memory (SRAM) Interactive COA Presentation",
      lead: "From a single 6-transistor bistable latch up to memory arrays, timing, and chip expansion.",
      summary: "An interactive Computer Organization & Architecture presentation explaining Static RAM from the ground up. Features live 6T MOSFET cross-coupled inverter state controls, read/write sense-amplifier timing waveforms, an interactive 16x4 array with 4-to-16 decoder, SRAM vs DRAM refresh comparison, and 4Kx8 multi-chip expansion.",
      brief: "PRESENTATION REEL 04 FROM COPRE ARCHIVE: EXPLORING WHY CPU CACHES USE 6T BISTABLE LATCHES, NON-DESTRUCTIVE READS, AND ADDRESS-DECODED ARRAYS.",
      liveUrl: "",
      accent: "#34d399"
    }
  ];

  // Authentic CRT Barrel Bend SVG Displacement Filter
  function createBendFilter(target, prefix = "crt-projects-bend") {
    if (!target) return () => {};
    if (window.innerWidth <= 768 || window.matchMedia("(pointer: coarse)").matches) return () => {};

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
    filter.setAttribute("x", "-8%");
    filter.setAttribute("y", "-8%");
    filter.setAttribute("width", "116%");
    filter.setAttribute("height", "116%");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    const feImage = document.createElementNS(svgNS, "feImage");
    feImage.setAttribute("result", "map");
    feImage.setAttribute("preserveAspectRatio", "none");

    const feDisp = document.createElementNS(svgNS, "feDisplacementMap");
    feDisp.setAttribute("in", "SourceGraphic");
    feDisp.setAttribute("in2", "map");
    feDisp.setAttribute("xChannelSelector", "R");
    feDisp.setAttribute("yChannelSelector", "G");

    filter.appendChild(feImage);
    filter.appendChild(feDisp);
    defs.appendChild(filter);

    let lastSize = "";
    const updateMap = () => {
      const w = target.offsetWidth || 1;
      const h = target.offsetHeight || 1;
      const key = `${w}x${h}`;
      if (key === lastSize) return;
      lastSize = key;

      const baseScale = 0.16 * Math.max(w, h);
      feImage.setAttribute("x", "0");
      feImage.setAttribute("y", "0");
      feImage.setAttribute("width", String(w));
      feImage.setAttribute("height", String(h));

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
      feDisp.setAttribute("scale", String(baseScale));
      target.style.filter = `url(#${filterId})`;
    };

    updateMap();
    const ro = new ResizeObserver(updateMap);
    ro.observe(target);

    return () => {
      ro.disconnect();
      filter.remove();
      target.style.filter = "";
    };
  }

  function wrapLines(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function drawProceduralCover(ctx, project, idx) {
    ctx.fillStyle = "#121212";
    ctx.fillRect(0, 0, 1024, 679);

    ctx.fillStyle = project.accent || "#ff3b3b";
    ctx.fillRect(0, 0, 1024, 24);

    ctx.fillStyle = "#ece9e1";
    ctx.font = "bold 28px monospace";
    ctx.fillText("PABIT HOME VIDEO • ARCHIVE", 64, 78);

    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.font = "16px monospace";
    ctx.fillText("INTERACTIVE PRESENTATION DECK • VHS", 64, 108);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(64, 128);
    ctx.lineTo(960, 128);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 62px Georgia, serif";
    const lines = wrapLines(ctx, project.title, 890).slice(0, 3);
    let y = 225;
    for (const line of lines) {
      ctx.fillText(line, 64, y);
      y += 74;
    }

    ctx.fillStyle = project.accent || "#ff3b3b";
    ctx.font = "bold 24px monospace";
    ctx.fillText(project.tapeNum, 64, y + 18);

    ctx.fillStyle = "rgba(236, 233, 225, 0.78)";
    ctx.font = "19px monospace";
    ctx.fillText(project.discipline.toUpperCase(), 64, y + 54);

    ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
    ctx.font = "14px monospace";
    ctx.fillText(`INSTITUTION: ${project.client} • YEAR: ${project.year}`, 64, 610);
    ctx.fillText("PAL / SECAM • NTSC COLOR • SP SPEED", 64, 636);

    drawWear(ctx, 1024, 679, 4001 + 7919 * idx);
  }

  // Cover Texture Generator (Canvas 1024 x 679)
  function createCoverTexture(project, idx) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 679;
    const ctx = canvas.getContext("2d");

    drawProceduralCover(ctx, project, idx);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;

    if (project.cover) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        ctx.fillStyle = "#0c0b0a";
        ctx.fillRect(0, 0, 1024, 679);

        if (!project.cover.includes("poster-")) {
          // Fit slide screenshot cleanly in upper artwork window (0..505) without edge clipping
          const areaW = 1024;
          const areaH = 487; // between 18px accent strip and 505px label bar
          const scale = Math.min(areaW / img.width, areaH / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          const dx = (areaW - dw) / 2;
          const dy = 18 + (areaH - dh) / 2;

          ctx.save();
          ctx.drawImage(img, dx, dy, dw, dh);
          ctx.restore();

          ctx.fillStyle = "rgba(12, 11, 10, 0.92)";
          ctx.fillRect(0, 505, 1024, 174);
          ctx.fillStyle = project.accent || "#ff3b3b";
          ctx.fillRect(0, 0, 1024, 18);
          ctx.fillRect(0, 505, 1024, 5);

          ctx.fillStyle = project.accent || "#ff3b3b";
          ctx.font = "bold 20px monospace";
          ctx.fillText(`${project.tapeNum} • PRESENTATION`, 44, 548);

          ctx.fillStyle = "#ece9e1";
          ctx.font = "bold 40px Georgia, serif";
          ctx.fillText(project.title, 44, 602);

          ctx.fillStyle = "rgba(236, 233, 225, 0.68)";
          ctx.font = "16px monospace";
          ctx.fillText(project.discipline.toUpperCase(), 44, 642);
        } else {
          const scale = Math.max(1024 / img.width, 679 / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          const dx = (1024 - dw) / 2;
          const focusY = project.focusY !== undefined ? project.focusY : 0.14;
          const dy = Math.min(0, Math.max(679 - dh, (679 - dh) * focusY));

          ctx.save();
          ctx.drawImage(img, dx, dy, dw, dh);
          ctx.restore();
        }

        drawWear(ctx, 1024, 679, 4001 + 7919 * idx);
        texture.needsUpdate = true;
      };
      img.onerror = () => {
        drawProceduralCover(ctx, project, idx);
        texture.needsUpdate = true;
      };
      img.src = project.cover;
    }

    return texture;
  }

  // Back Sleeve Texture Generator (700 x 464)
  function createBackTexture(project, idx) {
    const canvas = document.createElement("canvas");
    canvas.width = 700;
    canvas.height = 464;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#11100f";
    ctx.fillRect(0, 0, 700, 464);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
    ctx.lineWidth = 1;
    ctx.strokeRect(20, 20, 660, 424);

    ctx.fillStyle = "#ece9e1";
    ctx.font = "bold 20px monospace";
    ctx.fillText(`${project.tapeNum} • PRESENTATION ARCHIVE`, 44, 56);

    ctx.fillStyle = "rgba(236, 233, 225, 0.6)";
    ctx.font = "12px monospace";
    ctx.fillText("PABIT DIGITAL ARCHIVE • ALL RIGHTS RESERVED", 44, 80);

    ctx.fillStyle = "#ffffff";
    ctx.font = "13px monospace";
    ctx.fillText(`TITLE: ${project.title}`, 44, 130);
    ctx.fillText(`INSTITUTION: ${project.client}`, 44, 154);
    ctx.fillText(`YEAR: ${project.year}`, 44, 178);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(44, 380, 180, 44);
    ctx.fillStyle = "#000000";
    let bx = 50;
    while (bx < 214) {
      const bw = (bx % 3 === 0) ? 2 : 1;
      ctx.fillRect(bx, 384, bw, 36);
      bx += bw + ((bx % 5 === 0) ? 3 : 1);
    }

    drawWear(ctx, 700, 464, 777 + idx);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }

  function openPresentation(url) {
    if (!url) return;
    if (window.navigateTo) {
      window.navigateTo(url);
    } else {
      window.location.href = url;
    }
  }

  // Main Arc Deck Initializer
  function initPresentationsDeck() {
    const container = document.getElementById("projectsDeckContainer");
    const showcaseStage = document.getElementById("pjShowcaseStage");
    const showcaseInner = document.querySelector(".pj-showcase-inner");
    if (!container || !window.THREE) return;

    createBendFilter(showcaseStage, "crt-projects-bend");

    if (showcaseInner) {
      showcaseInner.addEventListener("mouseleave", () => {
        const upperBlock = document.getElementById("pjShowcaseUpper");
        if (upperBlock && upperBlock.classList.contains("has-image")) {
          upperBlock.style.height = "";
          upperBlock.classList.remove("is-expanded");
        }
        showcaseInner.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(14, 1.0, 0.1, 100);
    camera.position.set(0, 0, 10);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.0);
    scene.add(ambientLight);

    const sleeveFrontGeo = new THREE.PlaneGeometry(CASE.w, CASE.h);
    sleeveFrontGeo.translate(0, 0, CASE.t / 2 + 0.1);

    const sleeveBackGeo = new THREE.PlaneGeometry(CASE.w, CASE.h);
    sleeveBackGeo.rotateY(Math.PI);
    sleeveBackGeo.translate(0, 0, -CASE.t / 2 - 0.1);

    const wallThick = CASE.wall;
    const wallDepth = CASE.t - 2 * wallThick;

    const leftWallGeo = new THREE.BoxGeometry(wallThick, CASE.h, wallDepth);
    leftWallGeo.translate(-CASE.w / 2 + wallThick / 2, 0, 0);

    const topWallGeo = new THREE.BoxGeometry(CASE.w - 2 * wallThick, wallThick, wallDepth);
    topWallGeo.translate(0, CASE.h / 2 - wallThick / 2, 0);

    const bottomWallGeo = new THREE.BoxGeometry(CASE.w - 2 * wallThick, wallThick, wallDepth);
    bottomWallGeo.translate(0, -CASE.h / 2 + wallThick / 2, 0);

    const cassetteBodyGeo = new THREE.BoxGeometry(TAPE.w, TAPE.h, TAPE.t - 1.0);
    const cassetteBodyMat = new THREE.MeshBasicMaterial({ color: 0x141414 });

    const tapePackGeo = new THREE.CylinderGeometry(28, 28, TAPE.t - 0.8, 32);
    tapePackGeo.rotateX(Math.PI / 2);
    const tapePackMat = new THREE.MeshBasicMaterial({ color: 0x141414 });

    const tapeMeshList = [];
    const tapeGroupList = [];
    const cassetteGroupList = [];
    const tapeMaterialList = [];
    const driveStates = [];

    PRESENTATIONS_DECK.forEach((p, idx) => {
      const coverTex = createCoverTexture(p, idx);
      const backTex = createBackTexture(p, idx);

      const coverMat = new THREE.MeshBasicMaterial({
        map: coverTex,
        transparent: true,
        opacity: 1.0,
        depthWrite: true
      });

      const backMat = new THREE.MeshBasicMaterial({
        map: backTex,
        transparent: true,
        opacity: 1.0,
        depthWrite: true
      });

      const edgeMat = new THREE.MeshBasicMaterial({
        color: 0x141414,
        transparent: true,
        opacity: 1.0,
        depthWrite: true
      });

      tapeMaterialList.push([coverMat, backMat, edgeMat]);

      const sleeveMesh = new THREE.Group();
      sleeveMesh.add(new THREE.Mesh(sleeveFrontGeo, coverMat));
      sleeveMesh.add(new THREE.Mesh(sleeveBackGeo, backMat));
      sleeveMesh.add(new THREE.Mesh(leftWallGeo, edgeMat));
      sleeveMesh.add(new THREE.Mesh(topWallGeo, edgeMat));
      sleeveMesh.add(new THREE.Mesh(bottomWallGeo, edgeMat));

      const cassetteGroup = new THREE.Group();
      cassetteGroup.add(new THREE.Mesh(cassetteBodyGeo, cassetteBodyMat));
      TAPE.reels.forEach((pos) => {
        const packMesh = new THREE.Mesh(tapePackGeo, tapePackMat);
        packMesh.position.set(pos.x, pos.y, 0);
        cassetteGroup.add(packMesh);
      });

      sleeveMesh.renderOrder = 2;
      cassetteGroup.renderOrder = 1;
      const modelGroup = new THREE.Group();
      modelGroup.add(cassetteGroup);
      modelGroup.add(sleeveMesh);
      modelGroup.scale.setScalar(TAPE_SCALE);

      modelGroup.userData = { index: idx, project: p };

      const posGroup = new THREE.Group();
      posGroup.add(modelGroup);
      scene.add(posGroup);

      tapeMeshList.push(modelGroup);
      tapeGroupList.push(posGroup);
      cassetteGroupList.push(cassetteGroup);
      driveStates.push({ out: 0, lit: 0 });
    });

    const ARC_RADIUS = 3.35;
    const SPACING_ANGLE = 0.24;
    const X_ACTIVE = -0.16;
    const TOTAL_TAPES = PRESENTATIONS_DECK.length;

    let targetOffset = 0;
    let currentOffset = 0;
    let prevOffset = 0;
    let chaseVelocity = 0;
    let velocity = 0;
    let squash = 0;
    let activeIndex = 0;
    let isDragging = false;
    let startPointerY = 0;
    let startOffset = 0;
    let dragDist = 0;
    let dragVelocityY = 0;
    let lastPointerY = 0;
    let lastPointerTime = performance.now();

    const cursorTracker = document.getElementById("pjCursorTracker");
    const cursorLabel = document.getElementById("pjCursorLabel");
    let currentCursorText = "";
    let isCursorVisible = false;

    function updateCursor(text, visible) {
      if (!cursorTracker || !cursorLabel) return;
      if (text && text !== currentCursorText) {
        currentCursorText = text;
        cursorLabel.textContent = text;
      }
      if (visible !== isCursorVisible) {
        isCursorVisible = visible;
        cursorTracker.classList.toggle("is-visible", visible);
      }
    }

    const mouse = { x: 0, y: 0 };
    const tilt = { x: 0, y: 0 };

    window.addEventListener("pointermove", (e) => {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

      if (cursorTracker) {
        cursorTracker.style.transform = `translate3d(${e.clientX + 16}px, ${e.clientY + 12}px, 0)`;
      }

      const target = e.target;
      if (isDragging) {
        updateCursor("", false);
      } else if (container && (container.contains(target) || target === container)) {
        updateCursor("[PLAY TAPE]", true);
      } else if (
        target && target.closest &&
        target.closest(".pj-deck-photo-frame, .pj-shot, #pjShowcaseUpper.has-image")
      ) {
        updateCursor("[OPEN PRESENTATION]", true);
      } else {
        updateCursor("", false);
      }

      if (isDragging) {
        if (TOTAL_TAPES <= 1) return;
        const now = performance.now();
        const dt = Math.max(8, now - lastPointerTime) / 1000;
        const dy = e.clientY - lastPointerY;
        dragDist += Math.abs(dy);
        dragVelocityY += (dy / dt - dragVelocityY) * 0.35;
        lastPointerY = e.clientY;
        lastPointerTime = now;

        targetOffset = currentOffset - dy * 0.0038;
        currentOffset = targetOffset;
      }
    });

    window.addEventListener("pointerleave", () => {
      updateCursor("", false);
    });

    container.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      isDragging = true;
      startPointerY = e.clientY;
      lastPointerY = e.clientY;
      lastPointerTime = performance.now();
      startOffset = currentOffset;
      dragDist = 0;
      dragVelocityY = 0;
      container.style.cursor = "grabbing";
    });

    container.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      isDragging = true;
      startPointerY = e.touches[0].clientY;
      lastPointerY = e.touches[0].clientY;
      lastPointerTime = performance.now();
      startOffset = currentOffset;
      dragDist = 0;
      dragVelocityY = 0;
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (!isDragging || e.touches.length !== 1 || TOTAL_TAPES <= 1) return;
      const now = performance.now();
      const dt = Math.max(8, now - lastPointerTime) / 1000;
      const dy = e.touches[0].clientY - lastPointerY;
      dragDist += Math.abs(dy);
      dragVelocityY += (dy / dt - dragVelocityY) * 0.35;
      lastPointerY = e.touches[0].clientY;
      lastPointerTime = now;

      targetOffset = currentOffset - dy * 0.0038;
      currentOffset = targetOffset;
    }, { passive: true });

    window.addEventListener("touchend", () => {
      if (!isDragging) return;
      isDragging = false;
      if (TOTAL_TAPES <= 1) {
        targetOffset = 0;
        currentOffset = 0;
        return;
      }
      if (dragDist < 6 && performance.now() - lastPointerTime < 400) {
        return;
      }
      const fling = releaseSpeed(dragVelocityY, performance.now() - lastPointerTime, 3500);
      targetOffset = settleSlot(currentOffset - fling * 0.0006, startOffset, 1.0, 0.12);
    });

    window.addEventListener("pointerup", () => {
      if (!isDragging) return;
      isDragging = false;
      container.style.cursor = "grab";

      if (TOTAL_TAPES <= 1) {
        targetOffset = 0;
        currentOffset = 0;
        return;
      }

      if (dragDist < 6 && performance.now() - lastPointerTime < 400) {
        return;
      }

      const fling = releaseSpeed(dragVelocityY, performance.now() - lastPointerTime, 3500);
      targetOffset = settleSlot(currentOffset - fling * 0.0006, startOffset, 1.0, 0.12);
    });

    let wheelFrom = 0;
    let wheelIdleTimer = null;

    container.addEventListener("wheel", (e) => {
      if (TOTAL_TAPES <= 1) return;
      e.preventDefault();
      const dominant = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (!wheelIdleTimer) wheelFrom = targetOffset;
      targetOffset += dominant * 0.003;

      clearTimeout(wheelIdleTimer);
      wheelIdleTimer = setTimeout(() => {
        wheelIdleTimer = null;
        targetOffset = settleSlot(targetOffset, wheelFrom, 1.0, 0.12);
      }, 140);
    }, { passive: false });

    window.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        if (TOTAL_TAPES <= 1) return;
        e.preventDefault();
        sound.playTick();
        targetOffset = Math.round(targetOffset) - 1;
      } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        if (TOTAL_TAPES <= 1) return;
        e.preventDefault();
        sound.playTick();
        targetOffset = Math.round(targetOffset) + 1;
      } else if (e.key === "Enter") {
        const curIdx = ((Math.round(currentOffset) % TOTAL_TAPES) + TOTAL_TAPES) % TOTAL_TAPES;
        const curPres = PRESENTATIONS_DECK[curIdx];
        if (curPres) {
          sound.playClick();
          openPresentation(curPres.workUrl);
        }
      }
    });

    const raycaster = new THREE.Raycaster();
    const rayMouse = new THREE.Vector2();

    container.addEventListener("click", (e) => {
      if (dragDist > 8) return;

      const rect = container.getBoundingClientRect();
      rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(rayMouse, camera);
      const intersects = raycaster.intersectObjects(scene.children, true);
      if (intersects.length > 0) {
        let hitGroup = null;
        for (const hit of intersects) {
          let cur = hit.object;
          while (cur && cur !== scene) {
            if (cur.userData && cur.userData.project) {
              hitGroup = cur;
              break;
            }
            cur = cur.parent;
          }
          if (hitGroup) break;
        }

        if (hitGroup) {
          const hitIdx = hitGroup.userData.index;
          const p = hitGroup.userData.project;

          let diff = (hitIdx - currentOffset) % TOTAL_TAPES;
          if (diff > TOTAL_TAPES / 2) diff -= TOTAL_TAPES;
          if (diff < -TOTAL_TAPES / 2) diff += TOTAL_TAPES;

          if (Math.abs(diff) < 0.45 || TOTAL_TAPES <= 1) {
            sound.playClick();
            openPresentation(p.workUrl);
          } else {
            sound.playTick();
            targetOffset = Math.round(targetOffset + diff);
          }
        }
      }
    });

    const isMobileScreen = () => window.innerWidth <= 768;

    function onResize() {
      const mobile = isMobileScreen();
      const rw = container.clientWidth || (mobile ? window.innerWidth : (window.innerWidth * 0.42));
      const rh = container.clientHeight || (mobile ? (window.innerHeight * 0.65) : window.innerHeight);
      if (rw <= 0 || rh <= 0) return;
      camera.aspect = rw / rh;

      if (mobile) {
        const targetDist = (1.80 / Math.max(0.35, camera.aspect)) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
        camera.position.set(0, 0, THREE.MathUtils.clamp(targetDist, 10.5, 16.0));
      } else {
        camera.position.set(0, 0, 10);
      }

      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);

      const upperBlock = document.getElementById("pjShowcaseUpper");
      if (upperBlock && upperBlock.classList.contains("is-expanded")) {
        const img = upperBlock.querySelector(".pj-deck-photo");
        if (img && img.naturalWidth && img.naturalHeight) {
          const ar = img.naturalWidth / img.naturalHeight;
          upperBlock.style.height = `${Math.round(upperBlock.clientWidth / ar)}px`;
        }
      }
    }
    window.addEventListener("resize", onResize, { passive: true });
    onResize();

    function updatePresentationHUD(p) {
      if (!p) return;

      if (showcaseInner) {
        showcaseInner.scrollTop = 0;
      }

      const titleLink = document.getElementById("pjTitleLink");
      const titleEl = document.getElementById("pjActiveTitle");
      const discEl = document.getElementById("pjActiveDiscipline");
      const badgeEl = document.getElementById("pjActiveBadge");
      const upperBlock = document.getElementById("pjShowcaseUpper");
      const lowerBlock = document.getElementById("pjShowcaseLower");

      if (titleLink) titleLink.href = p.workUrl;
      if (titleEl) titleEl.textContent = p.title;
      if (discEl) discEl.textContent = p.discipline;
      if (badgeEl) badgeEl.textContent = `[${p.tapeNum}]`;

      const mobileDesc = document.getElementById("pjMobileDesc");
      if (mobileDesc) {
        mobileDesc.textContent = p.lead || p.description || "";
      }

      if (upperBlock) {
        upperBlock.style.height = "";
        if (p.hasImage && p.image) {
          upperBlock.classList.add("has-image");
          upperBlock.classList.remove("is-expanded");
          upperBlock.innerHTML = `
            <figure class="pj-shot pj-deck-photo-frame" role="button" tabindex="0" aria-label="Open ${p.title} Presentation">
              <img src="${p.image}" alt="${p.imageAlt || p.title}" class="pj-deck-photo" loading="eager" />
            </figure>
          `;
          const photoFrame = upperBlock.querySelector(".pj-deck-photo-frame");
          const img = upperBlock.querySelector(".pj-deck-photo");

          const getFullHeight = () => {
            if (img && img.naturalWidth && img.naturalHeight) {
              const ar = img.naturalWidth / img.naturalHeight;
              return Math.round(upperBlock.clientWidth / ar);
            }
            return 380;
          };

          const expandPhoto = () => {
            const fullH = getFullHeight();
            upperBlock.style.height = `${fullH}px`;
            upperBlock.classList.add("is-expanded");
          };

          const collapsePhoto = (force = false) => {
            if (!force && showcaseInner && showcaseInner.scrollTop > 10) return;
            upperBlock.style.height = "";
            upperBlock.classList.remove("is-expanded");
          };

          if (photoFrame) {
            photoFrame.addEventListener("mouseenter", expandPhoto);
            photoFrame.addEventListener("mouseleave", (e) => {
              const related = e.relatedTarget;
              const lower = document.getElementById("pjShowcaseLower");
              if (lower && (lower.contains(related) || lower === related)) {
                return;
              }
              collapsePhoto(false);
            });
            photoFrame.addEventListener("click", () => {
              sound.playClick();
              openPresentation(p.workUrl);
            });
            photoFrame.addEventListener("keydown", (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                sound.playClick();
                openPresentation(p.workUrl);
              }
            });
          }
        } else {
          upperBlock.classList.remove("has-image", "is-expanded");
          upperBlock.innerHTML = `
            <div class="pj-deck-copy">
              <span class="pj-copy-label">${p.leftLabel || "[THE DECK]"}</span>
              <h2 class="pj-copy-lead">${p.lead || ""}</h2>
              <p class="pj-copy-body">${p.brief || p.leftDesc || ""}</p>
            </div>
          `;
        }
      }

      if (lowerBlock) {
        lowerBlock.innerHTML = `
          <div class="pj-deck-intro">
            <dl class="pj-deck-meta">
              <div class="pj-detail"><dt>[INSTITUTION]</dt><dd>${p.client}</dd></div>
              <div class="pj-detail"><dt>[YEAR]</dt><dd>${p.year}</dd></div>
              <div class="pj-detail"><dt>[FORMAT]</dt><dd>${p.services}</dd></div>
              <div class="pj-detail"><dt>[HIGHLIGHTS]</dt><dd>${p.results}</dd></div>
            </dl>
            <div class="pj-deck-story">
              <h3 class="pj-deck-headline">${p.lead}</h3>
              <p class="pj-deck-summary">${p.summary}</p>
            </div>
            <div class="pj-deck-live" style="display:flex;gap:20px;align-items:center;">
              <a class="pj-live" href="${p.workUrl}">
                <span>Open Presentation</span>
                <span class="pj-live-arrow" aria-hidden="true">[←]</span>
              </a>
              ${p.liveUrl ? `
              <a class="pj-live" href="${p.liveUrl}" target="_blank" rel="noopener noreferrer">
                <span>Visit Live Site</span>
                <span class="pj-live-arrow" aria-hidden="true">[←]</span>
              </a>` : ""}
            </div>
          </div>
        `;
      }
    }

    updatePresentationHUD(PRESENTATIONS_DECK[0]);

    let lastTime = performance.now();

    function animate() {
      requestAnimationFrame(animate);

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (TOTAL_TAPES <= 1) {
        targetOffset = 0;
        currentOffset = 0;
        chaseVelocity = 0;
      } else if (!isDragging) {
        const res = springTo(currentOffset, chaseVelocity, targetOffset, dt, 7.5);
        currentOffset = res.x;
        chaseVelocity = res.v;
        if (Math.abs(targetOffset - currentOffset) < 0.001 && Math.abs(chaseVelocity) < 0.01) {
          currentOffset = targetOffset;
          chaseVelocity = 0;
        }
      }

      const centerIndex = ((Math.round(currentOffset) % TOTAL_TAPES) + TOTAL_TAPES) % TOTAL_TAPES;
      if (centerIndex !== activeIndex) {
        activeIndex = centerIndex;
        sound.playTick();
        updatePresentationHUD(PRESENTATIONS_DECK[activeIndex]);
      }

      const instSpeed = dt > 0 ? (currentOffset - prevOffset) / dt : 0;
      prevOffset = currentOffset;
      velocity = THREE.MathUtils.damp(velocity, instSpeed, 10, dt);

      const uSquash = THREE.MathUtils.clamp(Math.abs(velocity) / 1200 + 0.25 * +isDragging, 0, 1);
      squash = THREE.MathUtils.damp(squash, uSquash, uSquash > squash ? 8 : 3, dt);

      tilt.x = THREE.MathUtils.damp(tilt.x, mouse.x, 2.6, dt);
      tilt.y = THREE.MathUtils.damp(tilt.y, mouse.y, 2.6, dt);

      const moveTiltZ = THREE.MathUtils.clamp(-velocity * 0.08, -0.22, 0.22);
      const moveTiltX = THREE.MathUtils.clamp(-velocity * 0.10, -0.25, 0.25);

      const mobile = isMobileScreen();

      tapeMeshList.forEach((mesh, i) => {
        const posGroup = tapeGroupList[i];
        const cassetteGroup = cassetteGroupList[i];
        const drive = driveStates[i];
        const mats = tapeMaterialList[i];

        let diff = (i - currentOffset) % TOTAL_TAPES;
        if (diff > TOTAL_TAPES / 2) diff -= TOTAL_TAPES;
        if (diff < -TOTAL_TAPES / 2) diff += TOTAL_TAPES;

        const dist = Math.abs(diff);

        if (mobile) {
          if (dist > 1.25) {
            posGroup.visible = false;
            return;
          }
          posGroup.visible = true;

          const frac = Math.abs(currentOffset - Math.round(currentOffset));
          const transitionFactor = THREE.MathUtils.clamp(frac * 2.0 + Math.min(1.0, Math.abs(velocity) * 0.4), 0, 1);

          const y = -diff * (0.05 + 1.10 * transitionFactor);
          const z = -Math.abs(diff) * 0.38;
          const rotX = THREE.MathUtils.clamp(-diff * 0.12 * transitionFactor, -0.22, 0.22);
          const rotZ = THREE.MathUtils.clamp(-velocity * 0.04, -0.08, 0.08);

          posGroup.position.set(0, y, z);
          posGroup.rotation.set(rotX, 0, rotZ);

          const alpha = dist < 0.5 ? 1.0 : THREE.MathUtils.clamp(1.0 - (dist - 0.5) / 0.65, 0.4, 1.0);
          mats.forEach((mat) => {
            mat.opacity = alpha;
          });

          const centerInfluence = THREE.MathUtils.clamp(1 - dist / 0.5, 0, 1);
          mesh.rotation.y = (0.12 * tilt.x) * centerInfluence;
          mesh.rotation.x = (-0.10 * tilt.y) * centerInfluence;
          mesh.position.z = 0.14 * centerInfluence;

          const isCenterResting = dist < 0.12 && Math.abs(velocity) < 0.05 && !isDragging;
          drive.out = THREE.MathUtils.damp(drive.out, isCenterResting ? 1.0 : 0.0, isCenterResting ? 2.5 : 4.5, dt);
          const peekSlide = ((drive.out < 0.5 ? 2 * drive.out * drive.out : 1 - Math.pow(-2 * drive.out + 2, 2) / 2) * PEEK) / 2;
          cassetteGroup.position.x = peekSlide;
          cassetteGroup.visible = isCenterResting || drive.out > 0.01;
        } else {
          if (dist > 1.35) {
            posGroup.visible = false;
            return;
          }
          posGroup.visible = true;

          let alpha = 1.0;
          if (dist > 0.75) {
            const t = THREE.MathUtils.clamp((dist - 0.75) / 0.50, 0, 1);
            alpha = 1.0 - t * t * (3 - 2 * t);
          }

          const focus = THREE.MathUtils.clamp(1.0 - dist / 2.0, 0, 1);
          const tapeAlpha = alpha * (0.62 + 0.38 * focus);

          mats.forEach((mat) => {
            mat.opacity = tapeAlpha;
          });

          const theta = -diff * SPACING_ANGLE;
          const y = Math.sin(theta) * ARC_RADIUS;
          const x = X_ACTIVE - (1 - Math.cos(theta)) * (ARC_RADIUS * 0.75);
          const z = -(1 - Math.cos(theta)) * 0.65 - Math.abs(diff) * 0.12 * squash;

          posGroup.position.set(x, y, z);
          posGroup.rotation.z = theta + moveTiltZ;

          const centerInfluence = THREE.MathUtils.clamp(1 - dist / 0.75, 0, 1);
          mesh.rotation.y = (0.24 * tilt.x) * centerInfluence;
          mesh.rotation.x = (-0.18 * tilt.y) * centerInfluence + moveTiltX;
          mesh.position.z = 0.25 * centerInfluence;

          const isCenterResting = dist < 0.15 && Math.abs(velocity) < 0.05 && !isDragging;
          drive.out = THREE.MathUtils.damp(drive.out, isCenterResting ? 1.0 : 0.0, isCenterResting ? 2.5 : 4.5, dt);
          const peekSlide = ((drive.out < 0.5 ? 2 * drive.out * drive.out : 1 - Math.pow(-2 * drive.out + 2, 2) / 2) * PEEK) / 2;
          cassetteGroup.position.x = peekSlide;
          cassetteGroup.visible = isCenterResting || drive.out > 0.01;
        }
      });

      renderer.render(scene, camera);
    }

    requestAnimationFrame(animate);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPresentationsDeck);
  } else {
    initPresentationsDeck();
  }
})();
