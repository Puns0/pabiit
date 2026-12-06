/**
 * PABIT Projects Arc Deck Engine — Sideways Tape Deck & Stacked Editorial Layout
 * 
 * Features:
 * - 3D VHS Cassette Tape Carousel arranged sideways along a vertical circular arc on the LEFT
 * - Exactly 5 tapes visible at any time along the vertical arc
 * - Built using exact homepage tape dimensions, sleeve construction, cassette reels, sticker, screws, and materials
 * - Middle active tape sits at vertical center, completely horizontal (rotZ = 0), facing right
 * - Active tape smoothly tracks and looks towards cursor across the ENTIRE window
 * - Active cassette peeks smoothly out of sleeve when stationary
 * - Exact critically damped harmonic spring physics (springTo, settleSlot, releaseSpeed) from homepage modules
 * - Fluid proportional wheel scrolling and dragging with inertia from homepage
 * - Authentic homepage lighting (ambient: 0.28, key directional: 1.35, warm fill: 0.35)
 * - Material lighting multiplier c.lit (1.27 active, 0.22 side tapes)
 * - Tape artwork rendered at z-index: 30 (above CRT lines) preserving 100% original vibrant colors
 * - Stacked borderless showcase on the RIGHT:
 *     TOP: Title block ([TAPE 01], clickable title in CRT off-white #ece9e1 with chromatic aberration, discipline)
 *     UPPER BLOCK: Image (Scenario 1) or The Brief (Scenario 2)
 *     LOWER BLOCK: Description (Metadata grid [CLIENT], [YEAR], [SERVICES], [RESULTS], summary story, and Visit Work Page [←])
 * - 100% BORDERLESS: zero borders, zero boxes, pure typography and photography hugging CRT television curvature
 * - Direct 3D raycast click on active tape navigates to work page; clicking side tape rotates it to center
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

  // Exact Homepage drawWear Routine (Module 599109)
  function drawWear(ctx, w, h, seed = 20260) {
    let s = seed;
    const rand = () => {
      s = (16807 * s) % 2147483647;
      return s / 2147483647;
    };
    const l = (alpha) => `rgba(238, 232, 218, ${alpha})`;

    ctx.save();

    // Subtle edge border scuffs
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

    // Corner scuffs
    for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
      const r = 30 + 40 * rand();
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, l(0.65));
      grad.addColorStop(0.4, l(0.20));
      grad.addColorStop(1, l(0));
      ctx.fillStyle = grad;
      ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    }

    // Scratch marks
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

  // Exact Homepage Physics Math (Module 942295)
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

  // Authentic VHS Tape Case Dimensions (Module 662181)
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
  const SCREWS = [
    [-86.5, 46.2],
    [86.5, 46.2],
    [-86.5, -46.2],
    [86.5, -46.2]
  ];
  const CARD = { x: 0, y: -4.9, w: 79.6, h: 47.4, r: 2.2 };
  const PEEK = 24.0; // mm peek slide distance

  // Scale factor: transforms mm into Three.js world units
  // Restored to prominent 0.0078 scale matching full-size tapes
  const TAPE_SCALE = 0.0078;

  // Projects Showcase Data Registry — Indoor Navigation & Upcoming Work
  const PROJECTS_DECK = [
    {
      id: "indoor-nav",
      tapeNum: "TAPE 01",
      title: "Indoor Navigation",
      discipline: "Spatial Computing • Graph Routing • 2026",
      client: "SJB Institute of Technology",
      year: "2026",
      services: "Spatial Systems • A* Pathfinding • Full-Stack Web App • UI/UX Design",
      results: "PBL Excellence Award • Production Deployment • Zero-Beacon Wayfinding",
      cover: "/assets/shots/indoor-nav/poster-indoor-navigation.png",
      focusY: 0.5,
      workUrl: "/work/indoor-nav",
      hasImage: true,
      image: "/assets/shots/indoor-nav/editor.png",
      imageAlt: "Indoor Navigation Map Editor Canvas",
      lead: "An indoor navigation system engineered for college campuses and complex multi-floor facilities.",
      summary: "Indoor Navigation is a full-stack spatial intelligence platform that maps complex architectural spaces floor-by-floor. Combining a canvas-based topology editor, real-time A* graph pathfinding, and frictionless QR-anchored location discovery, the system delivers turn-by-turn indoor routing directly in mobile browsers without costly beacon hardware.",
      brief: "LARGE MULTI-STORY CAMPUS BUILDINGS ARE CONFUSING LABYRINTHS FOR FRESHMEN, VISITORS, AND STAFF. EXISTING SATELLITE SYSTEMS LOSE SIGNAL ENTIRELY INDOORS. THE BRIEF: ARCHITECT A ZERO-HARDWARE INDOOR POSITIONING AND NAVIGATION ENGINE ACCESSIBLE FROM ANY MOBILE DEVICE BROWSER.",
      liveUrl: "https://nav.pabit.in/",
      accent: "#00ccff"
    },
    {
      id: "more-projects",
      tapeNum: "TAPE 02",
      title: "More Projects Soon",
      discipline: "Engineering • Spatial Computing • Web",
      client: "PABIT Portfolio",
      year: "2026",
      services: "Full-Stack Engineering • Interface Design • Systems Architecture • Interactive WebGL",
      results: "Multiple Active Projects • Archival in Progress • Case Studies Queued",
      cover: "/assets/shots/more-projects-poster.png",
      focusY: 0.5,
      workUrl: "/work/more-projects",
      hasImage: true,
      image: "/assets/shots/more-projects-poster.png",
      imageAlt: "More Projects Coming Soon Poster",
      lead: "More projects and case studies are currently being documented and will be published shortly.",
      summary: "A backlog of client work, hackathon winners, and production systems is currently being prepared for presentation. Capturing high-fidelity screenshots, system architecture diagrams, and comprehensive project metrics takes time—this placeholder marks upcoming case study releases.",
      brief: "MULTIPLE COMPLETED AND IN-FLIGHT INITIATIVES ARE UNDER ACTIVE ARCHIVAL. GATHERING COMPREHENSIVE PRODUCTION SCREENSHOTS, MEASURING QUANTIFIABLE BUSINESS IMPACT, AND WRITING DEEP TECHNICAL CASE STUDIES IS IN PROGRESS. CHECK BACK FOR THE UPCOMING TAPE REELS.",
      liveUrl: "",
      accent: "#00e5ff"
    }
  ];

  // Authentic CRT Barrel Bend SVG Displacement Filter (Exact Work Page Algorithm)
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

      // 128x128 radial displacement map centered at CRT screen center (Diagram 2)
      // Exactly matches the work-page algorithm (project-view.js & chunk 306257)
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const ctx = c.getContext("2d");
      const imgData = ctx.createImageData(128, 128);

      for (let y = 0; y < 128; y++) {
        const ny = (y + 0.5) / 128 * 2 - 1;
        for (let x = 0; x < 128; x++) {
          const nx = (x + 0.5) / 128 * 2 - 1;

          // Authentic CRT Barrel Curvature centered on the whole CRT display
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

  // Cover Texture Generator (Canvas 1024 x 679)
  // Masterful composition filling the landscape tape sleeve with edge-to-edge artwork,
  // vintage PABIT HOME VIDEO branding, VHS marks, and authentic paper wear.
  function createCoverTexture(project, idx) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 679; // Landscape 196:130
    const ctx = canvas.getContext("2d");

    // Base dark background
    ctx.fillStyle = "#0c0b0a";
    ctx.fillRect(0, 0, 1024, 679);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;

    if (project.cover) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        ctx.fillStyle = "#0c0b0a";
        ctx.fillRect(0, 0, 1024, 679);

        // Aspect-fill covering the landscape canvas seamlessly
        const scale = Math.max(1024 / img.width, 679 / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        const dx = (1024 - dw) / 2;
        const focusY = project.focusY !== undefined ? project.focusY : 0.14;
        const dy = Math.min(0, Math.max(679 - dh, (679 - dh) * focusY));

        ctx.save();
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();

        // Authentic vintage edge wear
        drawWear(ctx, 1024, 679, 4001 + 7919 * idx);
        texture.needsUpdate = true;
      };
      img.src = project.cover;
    } else {
      // Procedural Vintage Sleeve
      ctx.fillStyle = "#121212";
      ctx.fillRect(0, 0, 1024, 679);

      // Color accent block
      ctx.fillStyle = project.accent || "#ff3b3b";
      ctx.fillRect(0, 0, 1024, 24);

      // Top PABIT branding
      ctx.fillStyle = "#ece9e1";
      ctx.font = "bold 28px monospace";
      ctx.letterSpacing = "4px";
      ctx.fillText("PABIT HOME VIDEO", 64, 76);

      ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
      ctx.font = "16px monospace";
      ctx.fillText("HIGH FIDELITY STEREO • VHS", 64, 106);

      // Horizontal separator line
      ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(64, 126);
      ctx.lineTo(960, 126);
      ctx.stroke();

      // Large Project Title
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 68px Georgia, serif";
      ctx.fillText(project.title, 64, 260);

      // Tape number and discipline
      ctx.fillStyle = project.accent || "#ff3b3b";
      ctx.font = "bold 24px monospace";
      ctx.fillText(project.tapeNum, 64, 320);

      ctx.fillStyle = "rgba(236, 233, 225, 0.75)";
      ctx.font = "19px monospace";
      ctx.fillText(project.discipline.toUpperCase(), 64, 360);

      // Lower specs
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.font = "14px monospace";
      ctx.fillText(`CLIENT: ${project.client} • YEAR: ${project.year}`, 64, 610);
      ctx.fillText("PAL / SECAM • NTSC COLOR • SP SPEED", 64, 636);

      drawWear(ctx, 1024, 679, 4001 + 7919 * idx);
      texture.needsUpdate = true;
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

    // Header rule
    ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
    ctx.lineWidth = 1;
    ctx.strokeRect(20, 20, 660, 424);

    ctx.fillStyle = "#ece9e1";
    ctx.font = "bold 20px monospace";
    ctx.fillText(`${project.tapeNum} • CASE ARCHIVE`, 44, 56);

    ctx.fillStyle = "rgba(236, 233, 225, 0.6)";
    ctx.font = "12px monospace";
    ctx.fillText("PABIT DIGITAL ARCHIVE • ALL RIGHTS RESERVED", 44, 80);

    // Specs
    ctx.fillStyle = "#ffffff";
    ctx.font = "13px monospace";
    ctx.fillText(`TITLE: ${project.title}`, 44, 130);
    ctx.fillText(`CLIENT: ${project.client}`, 44, 154);
    ctx.fillText(`YEAR: ${project.year}`, 44, 178);

    // Barcode mock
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

  // Tape Cassette Face Sticker Texture Generator
  function createStickerTexture(project, idx) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 305; // 79.6:47.4
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ece6d8";
    ctx.fillRect(0, 0, 512, 305);

    // Border line
    ctx.strokeStyle = "rgba(30, 25, 20, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8, 8, 496, 289);

    // Color stripe
    ctx.fillStyle = project.accent || "#ff3b3b";
    ctx.fillRect(8, 8, 496, 16);

    // Text details
    ctx.fillStyle = "#151515";
    ctx.font = "bold 15px monospace";
    ctx.fillText("SIDE A", 24, 48);

    ctx.font = "13px monospace";
    ctx.textAlign = "right";
    ctx.fillText("▲ THIS SIDE UP", 488, 48);

    ctx.textAlign = "center";
    ctx.font = "bold 22px Georgia, serif";
    ctx.fillText(project.title, 256, 135);

    ctx.font = "bold 14px monospace";
    ctx.fillStyle = "rgba(20, 20, 20, 0.75)";
    ctx.fillText(project.tapeNum + " • PABIT CASSETTE", 256, 170);

    ctx.font = "11px monospace";
    ctx.fillText("STANDARD PLAY • HI-FI STEREO", 256, 275);

    drawWear(ctx, 512, 305, 301 + idx);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }

  // Main Arc Deck Initializer
  function initProjectsDeck() {
    const container = document.getElementById("projectsDeckContainer");
    const showcaseStage = document.getElementById("pjShowcaseStage");
    const showcaseInner = document.querySelector(".pj-showcase-inner");
    if (!container || !window.THREE) return;

    // Apply CRT Barrel Curvature filter to right-side content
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

    // Three.js Scene & Perspective Camera matching homepage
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

    // Clean, True-Color Lighting (Zero Glare, True Colors)
    // Ambient light at full 1.0 intensity, directional lights removed to prevent angle-dependent glare
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.0);
    scene.add(ambientLight);

    // Shared Geometries for VHS Sleeve & Cassette
    const sleeveFrontGeo = new THREE.PlaneGeometry(CASE.w, CASE.h);
    sleeveFrontGeo.translate(0, 0, CASE.t / 2 + 0.1);

    const sleeveBackGeo = new THREE.PlaneGeometry(CASE.w, CASE.h);
    sleeveBackGeo.rotateY(Math.PI);
    sleeveBackGeo.translate(0, 0, -CASE.t / 2 - 0.1);

    // Cardboard Sleeve Outer Box (Left, Top, Bottom walls; Right side open for cassette peek)
    const wallThick = CASE.wall;
    const wallDepth = CASE.t - 2 * wallThick;

    const leftWallGeo = new THREE.BoxGeometry(wallThick, CASE.h, wallDepth);
    leftWallGeo.translate(-CASE.w / 2 + wallThick / 2, 0, 0);

    const topWallGeo = new THREE.BoxGeometry(CASE.w - 2 * wallThick, wallThick, wallDepth);
    topWallGeo.translate(0, CASE.h / 2 - wallThick / 2, 0);

    const bottomWallGeo = new THREE.BoxGeometry(CASE.w - 2 * wallThick, wallThick, wallDepth);
    bottomWallGeo.translate(0, -CASE.h / 2 + wallThick / 2, 0);

    const edgeWallMat = new THREE.MeshBasicMaterial({
      color: 0x141414
    });

    // Cassette Geometries inside sleeve — pure unlit materials for authentic color
    const cassetteBodyGeo = new THREE.BoxGeometry(TAPE.w, TAPE.h, TAPE.t - 1.0);
    const cassetteBodyMat = new THREE.MeshBasicMaterial({
      color: 0x141414
    });

    const tapePackGeo = new THREE.CylinderGeometry(28, 28, TAPE.t - 0.8, 32);
    tapePackGeo.rotateX(Math.PI / 2);
    const tapePackMat = new THREE.MeshBasicMaterial({
      color: 0x141414
    });

    const windowGeo = new THREE.PlaneGeometry(CARD.w + 2.0, CARD.h + 2.0);
    windowGeo.translate(0, CARD.y, TAPE.t / 2 + 0.15);
    const windowMat = new THREE.MeshBasicMaterial({
      color: 0x222222,
      transparent: true,
      opacity: 0.25
    });

    const stickerGeo = new THREE.PlaneGeometry(CARD.w, CARD.h);
    stickerGeo.translate(CARD.x, CARD.y, TAPE.t / 2 + 0.2);

    const screwGeo = new THREE.CylinderGeometry(2.0, 2.0, 1.0, 16);
    screwGeo.rotateX(Math.PI / 2);
    const screwMat = new THREE.MeshBasicMaterial({
      color: 0x888c94
    });

    // Lists for tracking and animation
    const tapeMeshList = [];
    const tapeGroupList = [];
    const cassetteGroupList = [];
    const tapeMaterialList = [];
    const driveStates = [];

    // Build 7 Authentic 3D VHS Cassette Sleeves — MeshBasicMaterial guarantees 100% true colors & zero glare
    PROJECTS_DECK.forEach((p, idx) => {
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

      const mats = [coverMat, backMat, edgeMat];
      tapeMaterialList.push(mats);

      // Sleeve Group (Outer Cardboard)
      const sleeveMesh = new THREE.Group();
      const frontMesh = new THREE.Mesh(sleeveFrontGeo, coverMat);
      const backMesh = new THREE.Mesh(sleeveBackGeo, backMat);
      const leftWallMesh = new THREE.Mesh(leftWallGeo, edgeMat);
      const topWallMesh = new THREE.Mesh(topWallGeo, edgeMat);
      const bottomWallMesh = new THREE.Mesh(bottomWallGeo, edgeMat);

      sleeveMesh.add(frontMesh);
      sleeveMesh.add(backMesh);
      sleeveMesh.add(leftWallMesh);
      sleeveMesh.add(topWallMesh);
      sleeveMesh.add(bottomWallMesh);

      // Inner Cassette Group (Authentic solid dark VHS body with zero watermark sticker)
      const cassetteGroup = new THREE.Group();
      const cassetteBody = new THREE.Mesh(cassetteBodyGeo, cassetteBodyMat);
      cassetteGroup.add(cassetteBody);

      // Dual Reels (Solid dark reels)
      TAPE.reels.forEach((pos) => {
        const packMesh = new THREE.Mesh(tapePackGeo, tapePackMat);
        packMesh.position.set(pos.x, pos.y, 0);
        cassetteGroup.add(packMesh);
      });

      // Assemble Tape Model: sleeve + inner cassette
      sleeveMesh.renderOrder = 2;
      cassetteGroup.renderOrder = 1;
      const modelGroup = new THREE.Group();
      modelGroup.add(cassetteGroup);
      modelGroup.add(sleeveMesh);
      modelGroup.scale.setScalar(TAPE_SCALE);

      modelGroup.userData = {
        index: idx,
        project: p
      };

      // Wrap in position group
      const posGroup = new THREE.Group();
      posGroup.add(modelGroup);
      scene.add(posGroup);

      tapeMeshList.push(modelGroup);
      tapeGroupList.push(posGroup);
      cassetteGroupList.push(cassetteGroup);
      driveStates.push({ out: 0, lit: 0 });
    });

    // Vertical Sideways Arc Geometry
    // Arc is along Y, bulging out towards the right (+X)
    // Center active tape is at y = 0, completely horizontal (rotZ = 0)
    const ARC_RADIUS = 3.35;
    const SPACING_ANGLE = 0.24; // ~13.8 deg spacing, comfortably framed within screen
    const X_ACTIVE = -0.16;     // center tape horizontal anchor in left column
    const TOTAL_TAPES = PROJECTS_DECK.length;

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

    // Real-Time Zero-Lag Retro Cursor Follower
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

    // Mouse Tracking across the entire window
    const mouse = { x: 0, y: 0 };
    const tilt = { x: 0, y: 0 };

    window.addEventListener("pointermove", (e) => {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

      // Follow cursor immediately with ZERO LAG
      if (cursorTracker) {
        cursorTracker.style.transform = `translate3d(${e.clientX + 16}px, ${e.clientY + 12}px, 0)`;
      }

      // Context-aware text based on element under cursor
      const target = e.target;
      if (isDragging) {
        updateCursor("", false);
      } else if (container && (container.contains(target) || target === container)) {
        updateCursor("[PLAY TAPE]", true);
      } else if (
        target && target.closest &&
        target.closest(".pj-deck-photo-frame, .pj-shot, #pjShowcaseUpper.has-image")
      ) {
        updateCursor("[CLICK TO KNOW MORE]", true);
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

        // Moving mouse down pulls carousel down (decreases offset), up increases offset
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

    // Native Touch Gesture Handling for Mobile Devices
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

      // Vertical drag: dragging up advances carousel, dragging down retreats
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
    }, { passive: true });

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
        // Tap/click handled by raycaster
        return;
      }

      // Exact Homepage Fling Physics (releaseSpeed & settleSlot)
      const fling = releaseSpeed(dragVelocityY, performance.now() - lastPointerTime, 3500);
      targetOffset = settleSlot(currentOffset - fling * 0.0006, startOffset, 1.0, 0.12);
    });

    // Exact Homepage Fluid Wheel Handler (Module 864644)
    let wheelIdleTimer = null;
    let wheelFrom = 0;

    container.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (TOTAL_TAPES <= 1) return;
      const rawDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(rawDelta) < 1) return;

      if (!wheelIdleTimer) {
        wheelFrom = settleSlot(targetOffset, targetOffset, 1.0);
      }

      // Continuous proportional smooth movement
      targetOffset += rawDelta * 0.0032;

      clearTimeout(wheelIdleTimer);
      wheelIdleTimer = setTimeout(() => {
        wheelIdleTimer = null;
        targetOffset = settleSlot(targetOffset, wheelFrom, 1.0, 0.12);
      }, 140);
    }, { passive: false });

    // Keyboard Navigation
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
        const curProj = PROJECTS_DECK[curIdx];
        if (curProj) {
          sound.playClick();
          if (window.navigateTo) window.navigateTo(curProj.workUrl);
          else window.location.href = curProj.workUrl;
        }
      }
    });

    // Raycast Click Handler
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
            // Selected center tape clicked: open corresponding work page
            sound.playClick();
            if (window.navigateTo) window.navigateTo(p.workUrl);
            else window.location.href = p.workUrl;
          } else {
            // Side tape clicked: smoothly rotate to center
            sound.playTick();
            targetOffset = Math.round(targetOffset + diff);
          }
        }
      }
    });

    // Mobile Screen Detection Helper
    const isMobileScreen = () => window.innerWidth <= 768;

    // Window Resize Handler
    function onResize() {
      const mobile = isMobileScreen();
      const rw = container.clientWidth || (mobile ? window.innerWidth : (window.innerWidth * 0.42));
      const rh = container.clientHeight || (mobile ? (window.innerHeight * 0.65) : window.innerHeight);
      if (rw <= 0 || rh <= 0) return;
      camera.aspect = rw / rh;

      if (mobile) {
        // Landscape VHS Tape (196 x 130 mm). With scale 0.0078, width = 1.5288 units, height = 1.014 units.
        // On mobile portrait, frame the tape to comfortably occupy ~85% of screen width.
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

    // Update Right-Side Editorial Details (100% BORDERLESS)
    function updateProjectHUD(p) {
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

      // Title Section
      if (titleLink) titleLink.href = p.workUrl;
      if (titleEl) titleEl.textContent = p.title;
      if (discEl) discEl.textContent = p.discipline;
      if (badgeEl) badgeEl.textContent = `[${p.tapeNum}]`;

      // Mobile 1-Line Description Update
      const mobileDesc = document.getElementById("pjMobileDesc");
      if (mobileDesc) {
        mobileDesc.textContent = p.lead || p.description || "";
      }

      // Upper Block: Image (Scenario 1) or The Brief (Scenario 2)
      if (upperBlock) {
        upperBlock.style.height = "";
        if (p.hasImage && p.image) {
          upperBlock.classList.add("has-image");
          upperBlock.classList.remove("is-expanded");
          upperBlock.innerHTML = `
            <figure class="pj-shot pj-deck-photo-frame" role="button" tabindex="0" aria-label="Open ${p.title} Work Page">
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
                // Pointer moving down into pushed-down text: keep image expanded so reading/scrolling works
                return;
              }
              collapsePhoto(false);
            });
            photoFrame.addEventListener("click", () => {
              sound.playClick();
              if (window.navigateTo) window.navigateTo(p.workUrl);
              else window.location.href = p.workUrl;
            });
          }
        } else {
          upperBlock.classList.remove("has-image", "is-expanded");
          upperBlock.innerHTML = `
            <div class="pj-deck-copy">
              <span class="pj-copy-label">${p.leftLabel || "[THE BRIEF]"}</span>
              <h2 class="pj-copy-lead">${p.leftLead || "One team for the whole platform."}</h2>
              <p class="pj-copy-body">${p.brief || p.leftDesc || ""}</p>
            </div>
          `;
        }
      }

      // Lower Block: Description & Metadata Grid & CTA Link
      if (lowerBlock) {
        lowerBlock.innerHTML = `
          <div class="pj-deck-intro">
            <dl class="pj-deck-meta">
              <div class="pj-detail"><dt>[CLIENT]</dt><dd>${p.client}</dd></div>
              <div class="pj-detail"><dt>[YEAR]</dt><dd>${p.year}</dd></div>
              <div class="pj-detail"><dt>[SERVICES]</dt><dd>${p.services}</dd></div>
              <div class="pj-detail"><dt>[RESULTS]</dt><dd>${p.results}</dd></div>
            </dl>
            <div class="pj-deck-story">
              <h3 class="pj-deck-headline">${p.lead}</h3>
              <p class="pj-deck-summary">${p.summary}</p>
            </div>
            <div class="pj-deck-live" style="display:flex;gap:20px;align-items:center;">
              <a class="pj-live" href="${p.workUrl}">
                <span>Visit Work Page</span>
                <span class="pj-live-arrow" aria-hidden="true">[←]</span>
              </a>
              ${p.liveUrl ? `
              <a class="pj-live" href="${p.liveUrl}" target="_blank" rel="noopener noreferrer">
                <span>Visit Live Site</span>
                <span class="pj-live-arrow" aria-hidden="true">[←]</span>
              </a>` : ''}
            </div>
          </div>
        `;
      }
    }

    // Initialize HUD with first project
    updateProjectHUD(PROJECTS_DECK[0]);

    // Main 60FPS Animation Loop
    let lastTime = performance.now();

    function animate() {
      requestAnimationFrame(animate);

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Spring physics interpolation for currentOffset (Module 942295)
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

      // Center active index calculation
      const centerIndex = ((Math.round(currentOffset) % TOTAL_TAPES) + TOTAL_TAPES) % TOTAL_TAPES;
      if (centerIndex !== activeIndex) {
        activeIndex = centerIndex;
        sound.playTick();
        updateProjectHUD(PROJECTS_DECK[activeIndex]);
      }

      // Velocity damping & inertia matching homepage
      const instSpeed = dt > 0 ? (currentOffset - prevOffset) / dt : 0;
      prevOffset = currentOffset;
      velocity = THREE.MathUtils.damp(velocity, instSpeed, 10, dt);

      // Squash damping
      const uSquash = THREE.MathUtils.clamp(Math.abs(velocity) / 1200 + 0.25 * +isDragging, 0, 1);
      squash = THREE.MathUtils.damp(squash, uSquash, uSquash > squash ? 8 : 3, dt);

      // Cursor tilt damping across the entire screen
      tilt.x = THREE.MathUtils.damp(tilt.x, mouse.x, 2.6, dt);
      tilt.y = THREE.MathUtils.damp(tilt.y, mouse.y, 2.6, dt);

      // Banking movement tilt into velocity
      const moveTiltZ = THREE.MathUtils.clamp(-velocity * 0.08, -0.22, 0.22);
      const moveTiltX = THREE.MathUtils.clamp(-velocity * 0.10, -0.25, 0.25);

      const mobile = isMobileScreen();

      // Tape Layout Engine: Vertical Depth Stack on Mobile, Symmetrical Arc on Desktop
      tapeMeshList.forEach((mesh, i) => {
        const posGroup = tapeGroupList[i];
        const cassetteGroup = cassetteGroupList[i];
        const drive = driveStates[i];
        const mats = tapeMaterialList[i];

        // Modular offset relative to current center
        let diff = (i - currentOffset) % TOTAL_TAPES;
        if (diff > TOTAL_TAPES / 2) diff -= TOTAL_TAPES;
        if (diff < -TOTAL_TAPES / 2) diff += TOTAL_TAPES;

        const dist = Math.abs(diff);

        if (mobile) {
          // Mobile Mode:
          // Strictly 1 tape visible at a time (selected tape at z = 0, y = 0, covering almost whole screen)
          // Exactly 2 neighbor tapes (diff = -1 and diff = +1) behind it, covered by the selected tape!
          // All other tapes completely hidden
          if (dist > 1.25) {
            posGroup.visible = false;
            return;
          }
          posGroup.visible = true;

          // When settled at integer slot, neighbors sit at z = -0.38, y = -diff * 0.05, covered behind front tape!
          // During vertical swipe/drag, active tape slides along Y, smoothly revealing the next tape rising from depth.
          const frac = Math.abs(currentOffset - Math.round(currentOffset));
          const transitionFactor = THREE.MathUtils.clamp(frac * 2.0 + Math.min(1.0, Math.abs(velocity) * 0.4), 0, 1);

          const y = -diff * (0.05 + 1.10 * transitionFactor);
          const z = -Math.abs(diff) * 0.38;
          const rotX = THREE.MathUtils.clamp(-diff * 0.12 * transitionFactor, -0.22, 0.22);
          const rotZ = THREE.MathUtils.clamp(-velocity * 0.04, -0.08, 0.08);

          posGroup.position.set(0, y, z);
          posGroup.rotation.set(rotX, 0, rotZ);

          // Focus opacity
          const alpha = dist < 0.5 ? 1.0 : THREE.MathUtils.clamp(1.0 - (dist - 0.5) / 0.65, 0.4, 1.0);
          mats.forEach((mat) => {
            mat.opacity = alpha;
          });

          // Gentle touch/cursor tilt on active tape
          const centerInfluence = THREE.MathUtils.clamp(1 - dist / 0.5, 0, 1);
          mesh.rotation.y = (0.12 * tilt.x) * centerInfluence;
          mesh.rotation.x = (-0.10 * tilt.y) * centerInfluence;
          mesh.position.z = 0.14 * centerInfluence;

          // Cassette peek animation on active tape
          const isCenterResting = dist < 0.12 && Math.abs(velocity) < 0.05 && !isDragging;
          drive.out = THREE.MathUtils.damp(drive.out, isCenterResting ? 1.0 : 0.0, isCenterResting ? 2.5 : 4.5, dt);
          const peekSlide = ((drive.out < 0.5 ? 2 * drive.out * drive.out : 1 - Math.pow(-2 * drive.out + 2, 2) / 2) * PEEK) / 2;
          cassetteGroup.position.x = peekSlide;
          cassetteGroup.visible = isCenterResting || drive.out > 0.01;
        } else {
          // Desktop Vertical Sideways Arc Layout: Exactly 5 Tapes [-2, -1, 0, 1, 2] (100% untouched!)
          if (dist > 1.35) {
            posGroup.visible = false;
            return;
          }
          posGroup.visible = true;

          // Smooth analog edge fade starting at dist = 0.75 and fading to 0 by dist = 1.25
          let alpha = 1.0;
          if (dist > 0.75) {
            const t = THREE.MathUtils.clamp((dist - 0.75) / 0.50, 0, 1);
            alpha = 1.0 - t * t * (3 - 2 * t);
          }

          // True, Consistent Colors — zero lighting glare, zero bleached highlights
          // Gentle focus opacity on periphery tapes
          const focus = THREE.MathUtils.clamp(1.0 - dist / 2.0, 0, 1);
          const tapeAlpha = alpha * (0.62 + 0.38 * focus);

          mats.forEach((mat) => {
            mat.opacity = tapeAlpha;
          });

          // Vertical arc math:
          // Center tape at y = 0, completely horizontal
          // Tapes above center tilt down; tapes below tilt up
          const theta = -diff * SPACING_ANGLE;
          const y = Math.sin(theta) * ARC_RADIUS;
          const x = X_ACTIVE - (1 - Math.cos(theta)) * (ARC_RADIUS * 0.75);
          const z = -(1 - Math.cos(theta)) * 0.65 - Math.abs(diff) * 0.12 * squash;

          posGroup.position.set(x, y, z);
          posGroup.rotation.z = theta + moveTiltZ;

          // Cursor Look-At & Movement Tilt on the Active Tape
          const centerInfluence = THREE.MathUtils.clamp(1 - dist / 0.75, 0, 1);
          mesh.rotation.y = (0.24 * tilt.x) * centerInfluence;
          mesh.rotation.x = (-0.18 * tilt.y) * centerInfluence + moveTiltX;

          // Active tape elevation forward
          mesh.position.z = 0.25 * centerInfluence;

          // Cassette peek out animation (slides smoothly to the right when active and resting)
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

  // Self-initialization upon DOM ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initProjectsDeck);
  } else {
    initProjectsDeck();
  }
})();
