/**
 * News Watch 3D Interactive Three.js Wireframe Globe
 * 
 * High-fidelity implementation for pabit.dev:
 * 1. Intro (0 - 1.4s): "NEWS WATCH" zooms up with CRT chromatic aberration color trails
 * 2. Intro (1.2 - 1.8s): Chromatic trails fade, settling into pure warm glowing white text
 * 3. Intro (1.7 - 2.5s): Center vertical polar beam shoots up and down from the center of the text
 * 4. Intro (2.0 - 2.8s): Polar flares pulse at the north & south poles
 * 5. Intro (2.2 - 3.2s): Globe meridians radar sweep open
 * 6. Intro (3.0 - 3.8s): Latitude rings sweep down and draw in
 * 7. Intro (3.6 - 4.4s): 2D title smoothly bends into the 3D equator cylinder ribbon (faint backface)
 * 8. Intro (4.2 - 5.8s): 48 project screens fly in from outside the screen to spherical orbit
 * 9. Screen Curvature: Deformed with true spherical curvature radius
 * 10. Interaction Tuning: Gentle idle spin, slows down 97% on hover so clicking is effortless
 * 11. Navigation Drag vs Click: Strict drag threshold prevents accidental image selection
 * 12. Zoom In/Out Lightbox: Expands from 3D card into CRT monitor frame, returns seamlessly to 3D globe
 */

(() => {
  "use strict";

  let isInitialized = false;

  function initNewsWatchGlobe() {
    if (isInitialized) return;
    const container = document.getElementById("globeCanvasContainer");
    if (!container || !window.THREE) return;

    const w = container.clientWidth || window.innerWidth || 1280;
    const h = container.clientHeight || window.innerHeight || 800;
    if (w <= 0 || h <= 0) return;

    isInitialized = true;
    const THREE = window.THREE;

    // Viewport & Scene setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    camera.position.set(0, 0, 10);

    const renderer = new THREE.WebGLRenderer({
      antialias: (window.devicePixelRatio || 1) < 2,
      alpha: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.NoToneMapping;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Responsive radius calculation
    const calculateRadius = () => {
      const vFOV = THREE.MathUtils.degToRad(camera.fov);
      const visibleHeight = 2 * Math.tan(vFOV / 2) * camera.position.z;
      const visibleWidth = visibleHeight * camera.aspect;
      return Math.min(0.319 * visibleHeight, 0.2 * visibleWidth);
    };

    let globeRadius = calculateRadius();
    if (isNaN(globeRadius) || globeRadius <= 0) globeRadius = 2.2;
    let orbitRadius = 1.72 * globeRadius;

    // Interaction State for Project Images
    const spin = {
      vYaw: 0,
      vPitch: 0,
      slow: 1.0,
      hovered: false,
      hoveredIndex: -1,
      dragging: false,
      dir: 1,
      rest: 1
    };

    // Incremental drag accumulation & physical momentum (matching project-view.js)
    let targetYaw = 0;
    let targetPitch = 0.14;
    let currentYaw = 0;
    let currentPitch = 0.14;
    let momentumYaw = 0;
    let momentumPitch = 0;
    let isDragging = false;
    let pointerTracker = null;
    let dragDist = 0;
    let lastInteractionTime = -999;
    const MAX_ANGULAR_SPEED = 1.25; // Fixed slower rotation limit (rad/sec, ~71.6 deg/sec)

    // Math Easings & Timeline Helpers
    const S = (e) => Math.min(1, Math.max(0, e));
    const b = (val, [t0, t1]) => S((val - t0) / (t1 - t0));
    const easeOutCubic = (e) => 1 - Math.pow(1 - e, 3);
    const easeInOutCubic = (e) => (e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2);

    function solveL(e) {
      let t = 0, r = 1;
      for (let n = 0; n < 24; n++) {
        let mid = (t + r) / 2;
        easeInOutCubic(mid) < e ? (t = mid) : (r = mid);
      }
      return (t + r) / 2;
    }

    // Spherical Curvature Mapping for Project Screens
    function curveVertex(x, y, w, h, radius) {
      const o = (x * w) / radius;
      const i = (y * h) / radius;
      return [
        (radius * Math.sin(o) * Math.cos(i)) / w,
        (radius * Math.sin(i)) / h,
        radius * (Math.cos(o) * Math.cos(i) - 1)
      ];
    }

    // 1. Globe Hierarchy
    const globeRoot = new THREE.Group();
    scene.add(globeRoot);

    const globeWireGroup = new THREE.Group();
    globeRoot.add(globeWireGroup);

    // 12 Longitude Meridians
    const meridianPoints = [];
    for (let r = 0; r <= 128; r++) {
      const theta = (r / 128) * Math.PI * 2;
      meridianPoints.push(Math.sin(theta) * globeRadius, Math.cos(theta) * globeRadius, 0);
    }
    const meridianGeo = new THREE.BufferGeometry();
    meridianGeo.setAttribute("position", new THREE.Float32BufferAttribute(meridianPoints, 3));

    const createLineMat = (isAdditive = false, color = 0xffffff) =>
      new THREE.LineBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: isAdditive ? THREE.AdditiveBlending : THREE.NormalBlending
      });

    const meridians = [];
    const meridianMats = [];
    for (let i = 0; i < 12; i++) {
      const mat = createLineMat(false, 0xffffff);
      meridianMats.push(mat);
      const line = new THREE.LineLoop(meridianGeo, mat);
      line.rotation.y = Math.PI / 2 + (i * Math.PI) / 12;
      globeWireGroup.add(line);
      meridians.push(line);
    }

    // 7 Latitude Rings
    const latitudePoints = [];
    for (let r = 0; r <= 128; r++) {
      const theta = (r / 128) * Math.PI * 2;
      latitudePoints.push(Math.cos(theta) * globeRadius, 0, Math.sin(theta) * globeRadius);
    }
    const latitudeGeo = new THREE.BufferGeometry();
    latitudeGeo.setAttribute("position", new THREE.Float32BufferAttribute(latitudePoints, 3));

    const latitudeAngles = [-60, -36, -12, 12, 36, 58, 75];
    const latitudes = [];
    const latitudeMats = [];
    latitudeAngles.forEach((deg) => {
      const rad = THREE.MathUtils.degToRad(deg);
      const mat = createLineMat(false, 0xffffff);
      latitudeMats.push(mat);
      const ring = new THREE.LineLoop(latitudeGeo, mat);
      ring.position.y = Math.sin(rad) * globeRadius;
      const s = Math.cos(rad);
      ring.scale.set(s, 1, s);
      globeWireGroup.add(ring);
      latitudes.push(ring);
    });

    // 6 Meridian Radar Brush Lines (Intro sweep)
    const brushLines = [];
    const brushMats = [];
    for (let i = 0; i < 6; i++) {
      const mat = createLineMat(true, 0xffffff);
      brushMats.push(mat);
      const line = new THREE.LineLoop(meridianGeo, mat);
      globeWireGroup.add(line);
      brushLines.push(line);
    }

    // 6 Latitude Sweep Rings (Intro scan)
    const sweepRings = [];
    const sweepMats = [];
    for (let i = 0; i < 6; i++) {
      const mat = createLineMat(true, 0xffffff);
      sweepMats.push(mat);
      const ring = new THREE.LineLoop(latitudeGeo, mat);
      globeWireGroup.add(ring);
      sweepRings.push(ring);
    }

    // Polar Axis Beam (shoots from center of text)
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute("position", new THREE.Float32BufferAttribute([
      0, -1.08 * globeRadius, 0,
      0, 1.08 * globeRadius, 0
    ], 3));
    const beamMat = createLineMat(true, 0x90e0ef);
    const beamLine = new THREE.LineSegments(beamGeo, beamMat);
    beamLine.scale.set(1, 0, 1);
    globeWireGroup.add(beamLine);

    // Polar Flares
    function createFlareTexture() {
      const cvs = document.createElement("canvas");
      cvs.width = 256;
      cvs.height = 256;
      const ctx = cvs.getContext("2d");
      const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, "rgba(255, 255, 255, 1)");
      grad.addColorStop(0.12, "rgba(255, 248, 235, 0.55)");
      grad.addColorStop(0.45, "rgba(255, 240, 220, 0.08)");
      grad.addColorStop(1, "rgba(255, 240, 220, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      ctx.globalCompositeOperation = "lighter";
      const crossLengths = [[2, 128, 0.9], [6, 76.8, 0.35]];
      crossLengths.forEach(([h, r, a]) => {
        const lGrad = ctx.createLinearGradient(0, 128, 256, 128);
        lGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
        lGrad.addColorStop(0.5, `rgba(255, 255, 255, ${a})`);
        lGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = lGrad;
        ctx.fillRect(128 - r, 128 - h / 2, 2 * r, h);

        ctx.save();
        ctx.translate(128, 128);
        ctx.rotate(Math.PI / 2);
        ctx.translate(-128, -128);
        ctx.fillRect(128 - r, 128 - h / 2, 2 * r, h);
        ctx.restore();
      });

      const tex = new THREE.CanvasTexture(cvs);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const flareMat = new THREE.SpriteMaterial({
      map: createFlareTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0
    });
    const northFlare = new THREE.Sprite(flareMat);
    northFlare.position.set(0, 1.08 * globeRadius, 0);
    northFlare.scale.setScalar(0.01);
    globeWireGroup.add(northFlare);

    const southFlare = new THREE.Sprite(flareMat);
    southFlare.position.set(0, -1.08 * globeRadius, 0);
    southFlare.scale.setScalar(0.01);
    globeWireGroup.add(southFlare);

    // 2. "NEWS WATCH" Equator Ribbon & CRT Chromatic Aberration Zoom
    const ribbonVertexShader = `
      uniform float uBend;
      uniform float uRadius;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float a = p.x / uRadius;
        vec3 bent = vec3(uRadius * sin(a), p.y, uRadius * cos(a));
        vec3 level = vec3(p.x, p.y, uRadius);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(mix(level, bent, uBend), 1.0);
      }
    `;

    const ribbonFragmentShader = `
      uniform sampler2D map;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uBack;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(map, vUv);
        // Outside of globe (front) is full intensity; far side is slightly faded by uBack
        float side = gl_FrontFacing ? 1.0 : uBack;
        float a = t.a * uOpacity * side;
        if (a < 0.003) discard;
        // Color difference: front is vibrant crisp white; far side is slightly muted/faded grey for clear perspective
        vec3 col = gl_FrontFacing ? uColor : (uColor * vec3(0.60, 0.60, 0.65));
        gl_FragColor = vec4(col * t.rgb, a);
        #include <colorspace_fragment>
      }
    `;

    function createRibbonMaterial(texture, colorStr, isAdditive = false) {
      return new THREE.ShaderMaterial({
        uniforms: {
          map: { value: texture },
          uColor: { value: new THREE.Color(colorStr) },
          uOpacity: { value: 0.0 },
          uBend: { value: 0.0 },
          uRadius: { value: globeRadius * 1.08 },
          uBack: { value: 0.0 }
        },
        vertexShader: ribbonVertexShader,
        fragmentShader: ribbonFragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: isAdditive ? THREE.AdditiveBlending : THREE.NormalBlending
      });
    }

    // High-Resolution 2D Canvas Text Generator: wider typography filling the ribbon
    function generateNewsWatchTextures() {
      const text = "NEWS WATCH";
      const cvs = document.createElement("canvas");
      const ctx = cvs.getContext("2d");
      const font = "400 136px 'display', 'Times New Roman', Georgia, serif";

      // Expansive letter spacing so the title spans broader across the ribbon
      ctx.font = font;
      try { ctx.letterSpacing = "6px"; } catch (e) {}

      // Measure unscaled width; wide scaleX to fill more area of the ribbon
      const textMetrics = ctx.measureText(text);
      const scaleX = 1.08; // wider tracking and letter expanse
      const scaleY = 1.0;  // natural vertical height fitting between latitudes
      const textW = Math.ceil((textMetrics.width || 880) * scaleX);
      const textH = Math.ceil(136 * scaleY);
      const padX = 70;
      const padY = 32;
      const cvsW = textW + padX * 2;
      const cvsH = textH + padY * 2;

      cvs.width = cvsW;
      cvs.height = cvsH;

      const glowCvs = document.createElement("canvas");
      glowCvs.width = cvsW;
      glowCvs.height = cvsH;
      const gCtx = glowCvs.getContext("2d");

      function paint() {
        ctx.clearRect(0, 0, cvsW, cvsH);
        ctx.save();
        ctx.scale(scaleX, scaleY);
        ctx.font = font;
        try { ctx.letterSpacing = "6px"; } catch (e) {}
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(text, (cvsW / 2) / scaleX, (cvsH / 2 + 2) / scaleY);
        ctx.restore();

        gCtx.clearRect(0, 0, cvsW, cvsH);
        gCtx.save();
        gCtx.scale(scaleX, scaleY);
        gCtx.font = font;
        try { gCtx.letterSpacing = "6px"; } catch (e) {}
        gCtx.textAlign = "center";
        gCtx.textBaseline = "middle";
        gCtx.fillStyle = "#ffffff";
        gCtx.shadowColor = "rgba(255, 252, 245, 0.95)";
        gCtx.shadowBlur = 36;
        gCtx.fillText(text, (cvsW / 2) / scaleX, (cvsH / 2 + 2) / scaleY);
        gCtx.shadowBlur = 18;
        gCtx.fillText(text, (cvsW / 2) / scaleX, (cvsH / 2 + 2) / scaleY);
        gCtx.shadowBlur = 9;
        gCtx.fillText(text, (cvsW / 2) / scaleX, (cvsH / 2 + 2) / scaleY);
        gCtx.restore();
      }

      paint();

      const baseTex = new THREE.CanvasTexture(cvs);
      baseTex.colorSpace = THREE.SRGBColorSpace;
      baseTex.anisotropy = 8;

      // Glow texture (shines on front and softly on the far side)
      const glowTex = new THREE.CanvasTexture(glowCvs);
      glowTex.colorSpace = THREE.SRGBColorSpace;
      glowTex.anisotropy = 8;

      return {
        baseTex,
        glowTex,
        redraw: () => {
          paint();
          baseTex.needsUpdate = true;
          glowTex.needsUpdate = true;
        },
        aspect: cvsW / cvsH,
        textShareY: textH / cvsH
      };
    }

    const art = generateNewsWatchTextures();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        art.redraw();
      }).catch(() => {});
    }
    const ribbonRadius = 1.08 * globeRadius;
    const repeatCount = 2; // Twice around the equator cylinder (180° apart)
    const stepAngle = Math.PI; // 180 degrees

    // Exact height sizing:
    // Fits between latitudes at ±12° with 0.5 cm margin gap at both top and bottom
    const vFOV_calc = THREE.MathUtils.degToRad(camera.fov);
    const visibleH_calc = 2 * Math.tan(vFOV_calc / 2) * camera.position.z;
    const latDeltaY = 2 * Math.sin(THREE.MathUtils.degToRad(12)) * globeRadius;
    const halfCmInPx = 0.5 * (96 / 2.54);
    const gapInWorld = halfCmInPx * (visibleH_calc / (container.clientHeight || 800));
    const targetTextHeight = Math.max(0.2, latDeltaY - 2 * gapInWorld);

    const bannerHeight = targetTextHeight / (art.textShareY || 0.68);
    const bannerWidth = bannerHeight * (art.aspect || 3.5);

    const ribbonGeo = new THREE.PlaneGeometry(bannerWidth, bannerHeight, 96, 1);
    const crtColors = ["#8ff0ff", "#a6f7a0", "#fff38a", "#ffc58a", "#ffb3d9", "#c7a8ff"];

    const ribbonGroup = new THREE.Group();
    scene.add(ribbonGroup);

    // Repetition 0 (The centered title that zooms in, blooms, and bends)
    const baseMat = createRibbonMaterial(art.baseTex, "#ffffff");
    const glowMat = createRibbonMaterial(art.glowTex, "#fff6e6", true);
    const crtMats = crtColors.map((col) => createRibbonMaterial(art.baseTex, col));

    const rep0Group = new THREE.Group();
    ribbonGroup.add(rep0Group);

    const baseMesh = new THREE.Mesh(ribbonGeo, baseMat);
    baseMesh.renderOrder = 10;
    rep0Group.add(baseMesh);

    const glowMesh = new THREE.Mesh(ribbonGeo, glowMat);
    glowMesh.renderOrder = 11;
    rep0Group.add(glowMesh);

    const crtMeshes = crtMats.map((mat, idx) => {
      const m = new THREE.Mesh(ribbonGeo, mat);
      m.renderOrder = 1 + idx;
      rep0Group.add(m);
      return m;
    });

    // Repeating segment 1 around the cylinder (180° opposite wrap so text wraps twice and both glow)
    const repeatBaseMat = createRibbonMaterial(art.baseTex, "#ffffff");
    const repeatGlowMat = createRibbonMaterial(art.glowTex, "#fff6e6", true);
    const allRibbonMats = [baseMat, glowMat, ...crtMats, repeatBaseMat, repeatGlowMat];

    for (let r = 1; r < repeatCount; r++) {
      const repGroup = new THREE.Group();
      repGroup.rotation.y = r * stepAngle;
      const bM = new THREE.Mesh(ribbonGeo, repeatBaseMat);
      bM.renderOrder = 10;
      const gM = new THREE.Mesh(ribbonGeo, repeatGlowMat);
      gM.renderOrder = 11;
      repGroup.add(bM, gM);
      ribbonGroup.add(repGroup);
    }

    // 3. Floating 3D News Project Screens
    const allPictures = [
      { src: "/assets/shots/nike-structure.webp", width: 1280, height: 990, title: "Nike Structure", alt: "Special Feature Reel" },
      { src: "/assets/shots/makereign-game.webp", width: 717, height: 402, title: "MakeReign Academy", alt: "Interactive Academy" },
      { src: "/assets/shots/web-hero.webp", width: 1920, height: 1080, title: "RemyShoots", alt: "Editorial Showcase" },
      { src: "/assets/shots/1e785abc6ea263ada196e99147894f934cb711d3-1400x1050.webp", width: 1400, height: 1050, title: "DepthFirst", alt: "Agent System" },
      { src: "/placeholders/screenshot-refresh-hero.png", width: 1920, height: 1080, title: "Refresh", alt: "Kinetic Identity" },
      { src: "/placeholders/screenshot-scza-community.png", width: 1920, height: 1080, title: "SCZA", alt: "Founder Community" },
      { src: "/placeholders/screenshot-interactive-flow.png", width: 2559, height: 1594, title: "Rumor", alt: "VIP Experience" },
      { src: "/placeholders/screenshot-pollen-advocacy.png", width: 1913, height: 1220, title: "Pollen", alt: "Advocacy Platform" }
    ];

    if (window.PROJECTS && Array.isArray(window.PROJECTS)) {
      window.PROJECTS.forEach((p) => {
        if (p.shots && p.shots.length > 0) {
          p.shots.forEach((s) => {
            allPictures.push({
              src: s.src,
              width: s.width || 1400,
              height: s.height || 1050,
              title: p.title,
              alt: s.alt || p.description || "Broadcast Archive"
            });
          });
        }
      });
    }

    const totalScreens = 58;
    const cardScale = 0.44 * globeRadius;
    const phiGolden = Math.PI * (3 - Math.sqrt(5));

    const textureLoader = new THREE.TextureLoader();
    const loadedTextures = allPictures.map((pic) => {
      const tex = textureLoader.load(pic.src);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });

    const screenData = [];
    const screenMeshes = [];
    const screenGroup = new THREE.Group();
    globeRoot.add(screenGroup);

    const worldUpVec = new THREE.Vector3(0, 1, 0);

    for (let l = 0; l < totalScreens; l++) {
      // Golden spiral distribution wrapping across the ENTIRE sphere including both Arctic & Antarctic poles
      const u = (1 - (2 * (l + 0.5)) / totalScreens) * 0.96;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      const theta = phiGolden * l;

      const pos = new THREE.Vector3(
        Math.cos(theta) * s * orbitRadius,
        u * orbitRadius,
        Math.sin(theta) * s * orbitRadius
      );

      const picIdx = l % allPictures.length;
      const pic = allPictures[picIdx];
      const tex = loadedTextures[picIdx];
      const aspect = (pic.width || 1400) / (pic.height || 1050);
      const cardW = cardScale * Math.sqrt(aspect);
      const cardH = cardScale / Math.sqrt(aspect);
      const flyDelay = 3.6 + ((0.618034 * l) % 1) * 1.5;

      // True Spherical Curved Patch
      // Each vertex (u, v) is bent onto the sphere surface with enhanced curvature
      const segX = 32, segY = 24;
      const geo = new THREE.PlaneGeometry(cardW, cardH, segX, segY);
      const posAttr = geo.attributes.position;
      const cardCurveRadius = orbitRadius * 0.45; // Enhanced spherical curvature wrapping snugly around globe
      for (let r = 0; r < posAttr.count; r++) {
        const vx = posAttr.getX(r);
        const vy = posAttr.getY(r);
        const thetaX = vx / cardCurveRadius;
        const thetaY = vy / cardCurveRadius;
        const cx = cardCurveRadius * Math.sin(thetaX) * Math.cos(thetaY);
        const cy = cardCurveRadius * Math.sin(thetaY);
        const cz = cardCurveRadius * (Math.cos(thetaX) * Math.cos(thetaY) - 1);
        posAttr.setXYZ(r, cx, cy, cz);
      }
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();

      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        side: THREE.FrontSide
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);

      // Exact spherical coordinate basis in globeRoot space:
      // Normal (+Z) points radially outward
      const normZ = pos.clone().normalize();
      // Up (+Y) points along meridian towards north pole
      let normY = worldUpVec.clone().sub(normZ.clone().multiplyScalar(worldUpVec.dot(normZ)));
      if (normY.lengthSq() < 0.0001) {
        normY.set(0, 0, normZ.y > 0 ? -1 : 1);
      } else {
        normY.normalize();
      }
      // Right (+X) points along latitude parallel
      const normX = new THREE.Vector3().crossVectors(normY, normZ).normalize();

      const rotMat = new THREE.Matrix4().makeBasis(normX, normY, normZ);
      mesh.quaternion.setFromRotationMatrix(rotMat);
      const baseQuat = mesh.quaternion.clone();

      mesh.userData = {
        index: l,
        pic: pic,
        basePos: pos.clone(),
        baseQuat: baseQuat,
        normal: normZ,
        w: cardW,
        h: cardH,
        delay: flyDelay,
        aside: theta
      };
      mesh.visible = false;

      screenGroup.add(mesh);
      screenMeshes.push(mesh);
      screenData.push(mesh.userData);
    }

    // 4. CRT Zoom Lightbox Modal (Identical architecture to project work pages)
    let activeZoomIndex = -1;
    let isClosing = false;
    let animState = null;

    const zoomModal = document.getElementById("pjZoom");
    const zoomStage = zoomModal ? zoomModal.querySelector(".pj-zoom-stage") : null;
    const zoomShotBtn = zoomModal ? zoomModal.querySelector(".pj-zoom-shot") : null;
    const zoomImg = document.getElementById("zoomImg");
    const zoomVideo = document.getElementById("zoomVideo");
    const zoomClose = document.getElementById("zoomClose");
    const zoomPrev = document.getElementById("zoomPrev");
    const zoomNext = document.getElementById("zoomNext");

    // News Watch Cursor Caption
    const cursorCaption = document.getElementById("nwCursorCaption");
    const cursorText = document.getElementById("nwCursorText");

    // Authentic CRT Barrel Bend SVG Displacement Filter with dynamic scale support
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
        const w = target.offsetWidth || window.innerWidth;
        const h = target.offsetHeight || window.innerHeight;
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
        const dataUrl = c.toDataURL();
        feImage.setAttribute("href", dataUrl);
        feImage.setAttributeNS("http://www.w3.org/1999/xlink", "href", dataUrl);
        applyScale();
      };

      updateMap();
      const ro = new ResizeObserver(updateMap);
      ro.observe(target);

      const fn = (scale) => {
        if (baseScale === 0) updateMap();
        currentScale = Math.max(0, Math.min(1, scale));
        applyScale();
      };
      fn.updateMap = () => {
        lastSize = "";
        updateMap();
      };
      return fn;
    }

    const setZoomBend = zoomStage ? createBendFilter(zoomStage, "crt-bend-nw-zoom") : () => {};
    setZoomBend(0);

    function getScreenBoundingRect(mesh, w, h) {
      if (!mesh || !container) return null;

      // Facing check
      const meshWorldPos = new THREE.Vector3();
      mesh.getWorldPosition(meshWorldPos);
      const norm = meshWorldPos.clone().normalize();
      const toCam = camera.position.clone().sub(meshWorldPos).normalize();
      const dot = norm.dot(toCam);
      // Only reject if facing far away on backside; during close, permit negative dot down to -0.15 so return completes gracefully
      if (dot <= (isClosing ? -0.15 : 0.04)) return null;

      const rect = container.getBoundingClientRect();
      const cardCurveRadius = orbitRadius * 0.45;
      const thetaX = (0.5 * w) / cardCurveRadius;
      const thetaY = (0.5 * h) / cardCurveRadius;
      const cz = cardCurveRadius * (Math.cos(thetaX) * Math.cos(thetaY) - 1);

      const corners = [
        new THREE.Vector3(-0.5 * w, 0.5 * h, cz),
        new THREE.Vector3(0.5 * w, 0.5 * h, cz),
        new THREE.Vector3(-0.5 * w, -0.5 * h, cz),
        new THREE.Vector3(0.5 * w, -0.5 * h, cz)
      ];

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const v = new THREE.Vector3();

      corners.forEach((c) => {
        v.copy(c).applyMatrix4(mesh.matrixWorld).project(camera);
        const px = rect.left + ((v.x + 1) / 2) * rect.width;
        const py = rect.top + ((1 - v.y) / 2) * rect.height;
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      });

      return {
        left: minX,
        top: minY,
        width: Math.max(10, maxX - minX),
        height: Math.max(10, maxY - minY)
      };
    }

    function calculateZoomTarget(pic) {
      if (!zoomModal) return null;
      const rZoom = zoomModal.getBoundingClientRect();
      const w = rZoom.width;
      const h = rZoom.height;
      if (!w || !h) return null;

      const aspect = (pic && pic.width && pic.height) ? (pic.width / pic.height) : 16 / 9;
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

      // Authentic CRT barrel curve carries on smoothly until it opens, and then flattens;
      // On close, the curve carries on and smoothly returns to its original place on the globe.
      setZoomBend(1 - s);
      zoomModal.style.setProperty("--zp", s.toFixed(4));
    }

    function stepZoomAnim(time) {
      if (!animState) return;
      const dt = Math.max(0.001, Math.min(0.1, (time - animState.last) / 1000));
      animState.last = time;

      // Coupled exponential easing (matching project-view.js: aim tracks to at 22, cur tracks aim smoothly at 7.0 for slower, luxurious motion)
      const aimRate = 1 - Math.exp(-22 * dt);
      const curRate = 1 - Math.exp(-7.0 * dt);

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

      if (diff < 2.5) {
        Object.assign(cur, to);
        Object.assign(aim, to);
      }

      renderZoomFrame();

      if (diff < 2.5) {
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

    function openZoom(index) {
      if (index < 0 || index >= screenMeshes.length || isClosing) return;
      activeZoomIndex = index;
      const mesh = screenMeshes[activeZoomIndex];
      const pic = mesh?.userData?.pic;
      if (!pic) return;

      if (cursorCaption) cursorCaption.classList.remove("is-on");
      document.body.classList.add("is-nw-zoomed");

      // Switch media
      if (pic.src && (pic.src.endsWith(".mp4") || pic.src.endsWith(".webm") || pic.kind === "video")) {
        if (zoomImg) zoomImg.style.display = "none";
        if (zoomVideo) {
          zoomVideo.style.display = "block";
          zoomVideo.src = pic.src;
          zoomVideo.play().catch(() => {});
        }
      } else {
        if (zoomVideo) {
          zoomVideo.pause();
          zoomVideo.style.display = "none";
        }
        if (zoomImg) {
          zoomImg.style.display = "block";
          zoomImg.src = pic.src;
          zoomImg.alt = pic.alt || "News Showcase Image";
        }
      }

      zoomModal.style.display = "block";
      zoomModal.classList.remove("is-closing");
      zoomModal.classList.add("is-open", "is-grown");
      zoomModal.setAttribute("aria-hidden", "false");

      if (setZoomBend.updateMap) setZoomBend.updateMap();

      const zoomTarget = calculateZoomTarget(pic);
      if (!zoomTarget) return;

      const rFrom = getScreenBoundingRect(mesh, mesh.userData.w, mesh.userData.h);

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
      if (activeZoomIndex === -1 || isClosing || !zoomModal.classList.contains("is-open")) return;
      isClosing = true;
      zoomModal.classList.add("is-closing");
      if (cursorCaption) cursorCaption.classList.remove("is-on");

      const mesh = screenMeshes[activeZoomIndex];
      const pic = mesh?.userData?.pic;
      const rTo = mesh ? getScreenBoundingRect(mesh, mesh.userData.w, mesh.userData.h) : null;
      const zoomTarget = calculateZoomTarget(pic || { width: 1400, height: 1050 });

      if ((!rTo && !animState?.page) || !zoomTarget || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finalizeClose();
        return;
      }

      const targetBounds = rTo || animState.page;
      const to = {
        l: targetBounds.left !== undefined ? targetBounds.left : targetBounds.l,
        t: targetBounds.top !== undefined ? targetBounds.top : targetBounds.t,
        w: targetBounds.width !== undefined ? targetBounds.width : targetBounds.w,
        h: targetBounds.height !== undefined ? targetBounds.height : targetBounds.h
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
      document.body.classList.remove("is-nw-zoomed");
      activeZoomIndex = -1;
    }

    function changeSlide(newIdx) {
      if (screenMeshes.length === 0 || activeZoomIndex === -1 || isClosing) return;

      activeZoomIndex = (newIdx + screenMeshes.length) % screenMeshes.length;
      const newMesh = screenMeshes[activeZoomIndex];
      const pic = newMesh?.userData?.pic;
      if (!pic) return;

      if (pic.src && (pic.src.endsWith(".mp4") || pic.src.endsWith(".webm") || pic.kind === "video")) {
        if (zoomImg) zoomImg.style.display = "none";
        if (zoomVideo) {
          zoomVideo.style.display = "block";
          zoomVideo.src = pic.src;
          zoomVideo.play().catch(() => {});
        }
      } else {
        if (zoomVideo) {
          zoomVideo.pause();
          zoomVideo.style.display = "none";
        }
        if (zoomImg) {
          zoomImg.style.display = "block";
          zoomImg.src = pic.src;
          zoomImg.alt = pic.alt || "News Showcase Image";
        }
      }

      const newTarget = calculateZoomTarget(pic);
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
    if (zoomPrev) {
      zoomPrev.addEventListener("click", (e) => { e.stopPropagation(); changeSlide(activeZoomIndex - 1); });
      zoomPrev.addEventListener("pointerenter", () => {
        if (cursorCaption && cursorText) {
          cursorText.textContent = "[PREV]";
          cursorCaption.classList.add("is-on");
        }
      });
      zoomPrev.addEventListener("pointerleave", () => {
        if (cursorCaption && cursorText) {
          cursorText.textContent = "[CLOSE]";
        }
      });
    }
    if (zoomNext) {
      zoomNext.addEventListener("click", (e) => { e.stopPropagation(); changeSlide(activeZoomIndex + 1); });
      zoomNext.addEventListener("pointerenter", () => {
        if (cursorCaption && cursorText) {
          cursorText.textContent = "[NEXT]";
          cursorCaption.classList.add("is-on");
        }
      });
      zoomNext.addEventListener("pointerleave", () => {
        if (cursorCaption && cursorText) {
          cursorText.textContent = "[CLOSE]";
        }
      });
    }
    if (zoomClose) {
      zoomClose.addEventListener("pointerenter", () => {
        if (cursorCaption) cursorCaption.classList.remove("is-on");
      });
      zoomClose.addEventListener("pointerleave", () => {
        if (cursorCaption && cursorText && activeZoomIndex !== -1) {
          cursorText.textContent = "[CLOSE]";
          cursorCaption.classList.add("is-on");
        }
      });
    }

    zoomModal.addEventListener("click", (e) => {
      if (e.target === zoomModal || e.target === zoomStage) {
        closeZoom();
      }
    });

    window.addEventListener("keydown", (e) => {
      if (activeZoomIndex !== -1 && zoomModal && zoomModal.classList.contains("is-open")) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeZoom();
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          changeSlide(activeZoomIndex - 1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          changeSlide(activeZoomIndex + 1);
        }
      }
    });

    window.addEventListener("resize", () => {
      if (activeZoomIndex !== -1 && zoomModal && zoomModal.classList.contains("is-open") && !isClosing) {
        const mesh = screenMeshes[activeZoomIndex];
        const pic = mesh?.userData?.pic;
        if (pic) {
          const newTarget = calculateZoomTarget(pic);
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

    // Expose helpers for external triggers and test verification
    window.__nwOpenZoom = openZoom;
    window.__nwCloseZoom = closeZoom;
    window.__nwScreenMeshes = screenMeshes;
    window.__nwSpin = spin;
    window.__nwGlobeRoot = globeRoot;
    window.__nwScreenGroup = screenGroup;
    window.__nwGlobeWireGroup = globeWireGroup;
    window.__nwGetState = () => ({
      globePitch,
      globeYaw,
      ribbonPitch,
      ribbonYaw,
      currentYaw,
      currentPitch,
      targetYaw,
      targetPitch,
      momentumYaw,
      momentumPitch,
      MAX_ANGULAR_SPEED
    });

    // 5. Raycaster, Pointer & Drag Interaction (Matching project-view.js with authentic inertia)
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(-9999, -9999);
    const dragSensitivity = 0.0022;

    const onPointerDown = (e) => {
      if (e.button !== 0 || activeZoomIndex !== -1 || isClosing) return;
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(screenMeshes);
      let hitIndex = -1;
      for (let hit of intersects) {
        if (hit.object.visible && hit.object.material.opacity > 0.35) {
          hitIndex = hit.object.userData.index;
          break;
        }
      }

      isDragging = true;
      spin.dragging = true;
      momentumYaw = 0; // Interrupt ongoing momentum
      momentumPitch = 0;
      dragDist = 0;

      pointerTracker = {
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        lastTime: performance.now(),
        vx: 0,
        vy: 0,
        hitCardIndex: hitIndex
      };
      lastInteractionTime = performance.now() / 1000;
    };

    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      // Update cursor caption position
      if (cursorCaption) {
        cursorCaption.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      }

      if (isDragging && pointerTracker) {
        const now = performance.now();
        const dx = e.clientX - pointerTracker.lastX;
        const dy = e.clientY - pointerTracker.lastY;
        const dtMove = Math.max(8, now - pointerTracker.lastTime);
        const dtSec = dtMove / 1000;

        dragDist += Math.hypot(dx, dy);

        // Instantaneous velocity in px/sec
        const instVx = (dx / dtMove) * 1000;
        const instVy = (dy / dtMove) * 1000;
        // Exponential rolling average for smooth velocity estimate
        pointerTracker.vx = 0.65 * pointerTracker.vx + 0.35 * instVx;
        pointerTracker.vy = 0.65 * pointerTracker.vy + 0.35 * instVy;

        pointerTracker.lastX = e.clientX;
        pointerTracker.lastY = e.clientY;
        pointerTracker.lastTime = now;

        const angularVx = pointerTracker.vx * dragSensitivity;
        const angularVy = pointerTracker.vy * dragSensitivity;
        const mouseAngularSpeed = Math.hypot(angularVx, angularVy);

        // If the mouse exceeds the fixed slower speed limit, use that as the trigger for inertial scrolling movement!
        if (mouseAngularSpeed > MAX_ANGULAR_SPEED) {
          const capRatio = MAX_ANGULAR_SPEED / mouseAngularSpeed;
          momentumYaw = angularVx * capRatio;
          momentumPitch = angularVy * capRatio;
        } else if (mouseAngularSpeed < MAX_ANGULAR_SPEED * 0.35) {
          // Slow, deliberate drag gently suppresses prior high-speed momentum for precise manipulation
          momentumYaw *= 0.6;
          momentumPitch *= 0.6;
        }

        // Apply drag delta, capped to MAX_ANGULAR_SPEED * dtSec so the active drag doesn't exceed the slower speed
        let deltaYaw = dx * dragSensitivity;
        let deltaPitch = dy * dragSensitivity;
        const deltaDist = Math.hypot(deltaYaw, deltaPitch);
        const maxDelta = MAX_ANGULAR_SPEED * dtSec;
        if (deltaDist > maxDelta && deltaDist > 1e-6) {
          const scale = maxDelta / deltaDist;
          deltaYaw *= scale;
          deltaPitch *= scale;
        }

        targetYaw += deltaYaw;
        targetPitch += deltaPitch;
        lastInteractionTime = now / 1000;

        if (dragDist > 6) {
          container.classList.add("is-dragging");
          if (cursorCaption) cursorCaption.classList.remove("is-on");
        }
        return;
      }

      if (activeZoomIndex !== -1) {
        if (cursorCaption && cursorText) {
          cursorText.textContent = "[CLOSE]";
          cursorCaption.classList.add("is-on");
        }
        return;
      }

      if (isDragging) return;

      // Raycast against screens facing camera
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(screenMeshes);

      let found = false;
      for (let hit of intersects) {
        if (hit.object.visible && hit.object.material.opacity > 0.35) {
          found = true;
          spin.hovered = true;
          spin.hoveredIndex = hit.object.userData.index;
          const pic = hit.object.userData.pic;
          if (cursorCaption && cursorText && pic) {
            cursorText.textContent = `[${pic.title}${pic.alt ? `: ${pic.alt}` : ""}]`;
            cursorCaption.classList.add("is-on");
          }
          container.classList.add("is-hovering");
          break;
        }
      }

      if (!found) {
        spin.hovered = false;
        spin.hoveredIndex = -1;
        if (cursorCaption) cursorCaption.classList.remove("is-on");
        container.classList.remove("is-hovering");
      }
    };

    const onPointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      spin.dragging = false;
      container.classList.remove("is-dragging");

      if (pointerTracker) {
        const timeSinceMove = performance.now() - pointerTracker.lastTime;
        const totalDist = Math.max(Math.hypot(e.clientX - pointerTracker.startX, e.clientY - pointerTracker.startY), dragDist);
        const wasDrag = totalDist > 6;

        if (wasDrag) {
          // If released within 90ms, launch inertia capped strictly to MAX_ANGULAR_SPEED
          if (timeSinceMove < 90) {
            const flingAngularVx = pointerTracker.vx * dragSensitivity;
            const flingAngularVy = pointerTracker.vy * dragSensitivity;
            const flingSpeed = Math.hypot(flingAngularVx, flingAngularVy);
            if (flingSpeed > 0.05) {
              const speedCap = Math.min(MAX_ANGULAR_SPEED, flingSpeed);
              const factor = speedCap / flingSpeed;
              momentumYaw = flingAngularVx * factor;
              momentumPitch = flingAngularVy * factor;
            }
            lastInteractionTime = performance.now() / 1000;
          }
        } else if (activeZoomIndex === -1 && !isClosing) {
          // Deliberate click: prioritize hitCardIndex from pointerdown
          let targetCardIndex = pointerTracker.hitCardIndex;
          if (targetCardIndex === -1) {
            const rect = container.getBoundingClientRect();
            mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            const intersects = raycaster.intersectObjects(screenMeshes);
            for (let hit of intersects) {
              if (hit.object.visible && hit.object.material.opacity > 0.35) {
                targetCardIndex = hit.object.userData.index;
                break;
              }
            }
          }
          if (targetCardIndex !== -1) {
            openZoom(targetCardIndex);
          }
        }
        pointerTracker = null;
      }
    };

    const onWheel = (e) => {
      if (activeZoomIndex !== -1 || isClosing) return;
      e.preventDefault();

      momentumYaw = 0; // Wheel interrupts pointer momentum
      momentumPitch = 0;

      let rawDeltaX = e.deltaX || 0;
      let rawDeltaY = e.deltaY || 0;
      if (e.deltaMode === 1) {
        rawDeltaX *= 24;
        rawDeltaY *= 24;
      } else if (e.deltaMode === 2) {
        rawDeltaX *= (container.clientWidth || window.innerWidth);
        rawDeltaY *= (container.clientHeight || window.innerHeight);
      }

      // Smooth step matching project-view.js feel
      const wheelSens = 0.0016;
      let stepYaw = 0;
      let stepPitch = 0;

      if (Math.abs(rawDeltaX) > Math.abs(rawDeltaY) * 0.4) {
        stepYaw = rawDeltaX * wheelSens;
        stepPitch = rawDeltaY * wheelSens * 0.7;
      } else {
        stepYaw = rawDeltaY * wheelSens;
      }

      // Cap single wheel notch step to slower limit
      const wheelStepDist = Math.hypot(stepYaw, stepPitch);
      const maxWheelStep = MAX_ANGULAR_SPEED * 0.06;
      if (wheelStepDist > maxWheelStep && wheelStepDist > 1e-6) {
        const factor = maxWheelStep / wheelStepDist;
        stepYaw *= factor;
        stepPitch *= factor;
      }

      targetYaw += stepYaw;
      targetPitch += stepPitch;
      lastInteractionTime = performance.now() / 1000;
    };

    container.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    container.addEventListener("wheel", onWheel, { passive: false });

    // Handle Window Resize
    const onResize = () => {
      if (!container) return;
      const newW = container.clientWidth;
      const newH = container.clientHeight;
      if (newW <= 0 || newH <= 0) return;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };
    window.addEventListener("resize", onResize, { passive: true });

    // Pre-allocated Vectors for Zero-GC 60fps Loop
    const camPos = new THREE.Vector3();
    const meshPos = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const viewDir = new THREE.Vector3();
    const worldPos = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const worldRight = new THREE.Vector3(1, 0, 0);
    const targetPoleImages = new THREE.Vector3(0, Math.cos(0.14), Math.sin(0.14)).normalize();
    const invRootQuat = new THREE.Quaternion();
    const ribbonOrbitQuat = new THREE.Quaternion();
    const cardRight = new THREE.Vector3();
    const cardUp = new THREE.Vector3();
    const cardMat = new THREE.Matrix4();
    const cardQuat = new THREE.Quaternion();

    let globePitch = 0.14;
    let globeYaw = 0;
    let ribbonPitch = 0.14;
    let ribbonYaw = 0;
    let startTimestamp = null;
    let ribbonOrbitAngle = 0;

    // 6. Main 60fps Animation Loop
    function animate(now) {
      requestAnimationFrame(animate);

      if (!startTimestamp) startTimestamp = now || performance.now();
      const clockTime = Math.max(0, ((now || performance.now()) - startTimestamp) / 1000);
      const dt = 0.016;

      const vFOV = THREE.MathUtils.degToRad(camera.fov);
      const vHeight = 2 * Math.tan(vFOV / 2) * camera.position.z;
      const vWidth = vHeight * camera.aspect;

      // 1. Zoom and CRT aberration of "NEWS WATCH" Title (Phase 0.0 to 1.4s)
      // Text zooms from bottom up to center, landing perfectly centered
      const textOffset = (delayOffset) => {
        const t = 1 - Math.pow(1 - b(clockTime - delayOffset, [0, 1.4]), 4);
        return {
          y: -(0.38 * vHeight) * (1 - t),
          s: 0.04 + 0.96 * t,
          tilt: -0.5 * (1 - t)
        };
      };

      const baseTransform = textOffset(0);
      baseMesh.position.set(0, baseTransform.y, 0);
      baseMesh.scale.setScalar(baseTransform.s);
      baseMesh.rotation.x = baseTransform.tilt;

      glowMesh.position.set(0, baseTransform.y, 0);
      glowMesh.scale.setScalar(baseTransform.s);
      glowMesh.rotation.x = baseTransform.tilt;

      crtMeshes.forEach((mesh, idx) => {
        const tr = textOffset((idx + 1) * 0.035);
        mesh.position.set(0, tr.y, 0);
        mesh.scale.setScalar(tr.s);
        mesh.rotation.x = tr.tilt;
      });

      // 2. CRT Chromatic Aberration Fade to White (Phase 1.2 to 1.8s)
      const crtFade = 1 - b(clockTime, [1.2, 1.8]);
      crtMats.forEach((mat, idx) => {
        mat.uniforms.uOpacity.value = 0.85 * (1 - idx / (crtColors.length + 1)) * crtFade * b(clockTime - 0.035 * idx, [0.05, 0.4]);
      });

      // Base & Glow Opacity
      const glowIntensity = 0.88 * b(clockTime, [1.2, 2.2]);
      baseMat.uniforms.uOpacity.value = b(clockTime, [0, 0.4]);
      glowMat.uniforms.uOpacity.value = glowIntensity;

      // 3. Central Polar Beam Shoot & Flares (Phase 1.7 to 2.5s)
      const flareProgress = b(clockTime, [2.0, 2.8]);
      const flareAlpha = flareProgress < 1 ? Math.sin(Math.PI * flareProgress) : 0;
      flareMat.opacity = flareAlpha;
      const flareScale = 0.25 + 0.9 * easeOutCubic(flareProgress);
      northFlare.scale.setScalar(flareScale);
      southFlare.scale.setScalar(flareScale);

      // Polar beam shoots vertically up and down from text center
      const beamProgress = b(clockTime, [1.7, 2.6]);
      beamMat.opacity = 0.95 * Math.sin(Math.PI * S((beamProgress - 0.05) / 0.95));
      beamLine.scale.set(1, easeOutCubic(S(beamProgress / 0.45)), 1);

      // 4. Meridians Radar Sweep Animation (Phase 2.2 to 3.2s)
      const merProgress = b(clockTime, [2.2, 3.2]);
      const merSweepAngle = easeInOutCubic(S((merProgress - 0.15) / 0.85));
      const merBrushAlpha = +(merProgress > 0 && merProgress < 1);

      brushLines.forEach((line, idx) => {
        line.rotation.y = Math.PI / 2 + merSweepAngle * Math.PI - 0.05 * idx * Math.min(1, 8 * merSweepAngle);
        line.scale.setScalar(easeOutCubic(S(merProgress / 0.25)));
        brushMats[idx].opacity = merBrushAlpha * Math.pow(1 - idx / 6, 1.6);
      });

      const merSpan = 3.2 - 2.2;
      meridians.forEach((line, idx) => {
        const trigger = 2.2 + merSpan * (0.15 + 0.85 * solveL(idx / 12)) + (idx === 0 ? 0.1 * merSpan : 0);
        const alpha = clockTime < trigger ? 0 : 0.72 + 0.28 * Math.exp(-(clockTime - trigger) / 0.45);
        meridianMats[idx].opacity = alpha * 0.88;
      });

      // 5. Latitude Sweep Rings Animation (Phase 3.0 to 3.8s)
      const latProgress = b(clockTime, [3.0, 3.8]);
      const latSweepY = 1 - 2 * easeInOutCubic(latProgress);
      const latSweepAlpha = +(latProgress > 0 && latProgress < 1);

      sweepRings.forEach((ring, idx) => {
        const yPos = Math.min(1, latSweepY + 0.05 * idx * 0.5);
        ring.position.y = yPos * globeRadius;
        const radScale = Math.sqrt(Math.max(0, 1 - yPos * yPos));
        ring.scale.set(radScale, 1, radScale);
        sweepMats[idx].opacity = latSweepAlpha * Math.pow(1 - idx / 6, 1.6);
      });

      const latSpan = 3.8 - 3.0;
      latitudes.forEach((ring, idx) => {
        const sinA = Math.sin(THREE.MathUtils.degToRad(latitudeAngles[idx]));
        const trigger = 3.0 + latSpan * solveL((1 - sinA) / 2);
        const alpha = clockTime < trigger ? 0 : 0.72 + 0.28 * Math.exp(-(clockTime - trigger) / 0.45);
        latitudeMats[idx].opacity = alpha * 0.88;
      });

      // 6. Equator Ribbon Curvature & 3D Orbit (Phase 3.4 to 4.2s)
      const bendProgress = easeInOutCubic(b(clockTime, [3.4, 4.2]));
      
      // Base text: front is 1.0, far side is slightly faded (0.35) for authentic spatial depth
      baseMat.uniforms.uBend.value = bendProgress;
      baseMat.uniforms.uRadius.value = ribbonRadius;
      baseMat.uniforms.uBack.value = 0.35 * bendProgress;

      repeatBaseMat.uniforms.uBend.value = bendProgress;
      repeatBaseMat.uniforms.uRadius.value = ribbonRadius;
      repeatBaseMat.uniforms.uBack.value = 0.35 * bendProgress;

      // Glow: front is full vibrant bloom, far side has a subtle soft faded glow (0.28)
      glowMat.uniforms.uBend.value = bendProgress;
      glowMat.uniforms.uRadius.value = ribbonRadius;
      glowMat.uniforms.uBack.value = 0.28 * bendProgress;

      repeatGlowMat.uniforms.uBend.value = bendProgress;
      repeatGlowMat.uniforms.uRadius.value = ribbonRadius;
      repeatGlowMat.uniforms.uBack.value = 0.28 * bendProgress;

      crtMats.forEach((mat) => {
        mat.uniforms.uBend.value = bendProgress;
        mat.uniforms.uRadius.value = ribbonRadius;
        mat.uniforms.uBack.value = 0.0;
      });

      // Fade in the repeating ribbon segments (Segment 1 at 180°) so both sides glow together
      const repOpacity = b(clockTime, [3.4, 4.2]);
      repeatBaseMat.uniforms.uOpacity.value = repOpacity;
      repeatGlowMat.uniforms.uOpacity.value = glowIntensity * repOpacity;

      // Intro alignment: globe, ribbon, and images tilt forward together
      const baseIntroPitch = 0.14 * bendProgress;
      if (clockTime < 4.2 && !isDragging) {
        globePitch = baseIntroPitch;
        ribbonPitch = baseIntroPitch;
        targetPitch = baseIntroPitch;
        currentPitch = baseIntroPitch;
        targetYaw = 0;
        currentYaw = 0;
        ribbonYaw = 0;
        globeYaw = 0;
        const initQImages = new THREE.Quaternion().setFromAxisAngle(worldRight, baseIntroPitch);
        screenGroup.quaternion.copy(initQImages);
      }

      const globeSpinRamp = easeInOutCubic(b(clockTime, [2.2, 3.2]));

      if (clockTime > 2.2) {
        // 1. Physical Inertial Coasting / Momentum Decay
        if (momentumYaw || momentumPitch) {
          // Strict clamp: momentum itself never exceeds the fixed slower speed limit
          const momSpeed = Math.hypot(momentumYaw, momentumPitch);
          if (momSpeed > MAX_ANGULAR_SPEED && momSpeed > 1e-6) {
            const factor = MAX_ANGULAR_SPEED / momSpeed;
            momentumYaw *= factor;
            momentumPitch *= factor;
          }

          targetYaw += momentumYaw * dt;
          targetPitch += momentumPitch * dt;

          // Natural inertia coasting decay (tau = 0.55s gives a silky glide)
          const decay = Math.exp(-dt / 0.55);
          momentumYaw *= decay;
          momentumPitch *= decay;
          if (Math.abs(momentumYaw) < 0.0001) momentumYaw = 0;
          if (Math.abs(momentumPitch) < 0.0001) momentumPitch = 0;
        }

        // 2. Continuous Orbit Rotation (persists at all times; user interaction moves with or resists it)
        if (activeZoomIndex === -1 && !isClosing) {
          const idleSpeed = 0.042 * globeSpinRamp;
          targetYaw += idleSpeed * dt;
        }

        // 3. Smooth Exponential Easing (Critically Damped)
        const easeRate = isDragging ? 18 : 7.5;
        let dYawSmoothed = (targetYaw - currentYaw) * (1 - Math.exp(-easeRate * dt));
        let dPitchSmoothed = (targetPitch - currentPitch) * (1 - Math.exp(-easeRate * dt));

        // Enforce the strict HARD speed limit on the actual rotation rate per frame:
        const currentSpeed = Math.hypot(dYawSmoothed, dPitchSmoothed) / Math.max(0.001, dt);
        if (currentSpeed > MAX_ANGULAR_SPEED && currentSpeed > 1e-6) {
          const speedFactor = MAX_ANGULAR_SPEED / currentSpeed;
          dYawSmoothed *= speedFactor;
          dPitchSmoothed *= speedFactor;
        }

        currentYaw += dYawSmoothed;
        currentPitch += dPitchSmoothed;

        // Prevent targetYaw / targetPitch from accumulating unbounded backlog ahead of currentYaw / currentPitch
        const maxLead = MAX_ANGULAR_SPEED * 0.15;
        const leadDist = Math.hypot(targetYaw - currentYaw, targetPitch - currentPitch);
        if (leadDist > maxLead && leadDist > 1e-6) {
          const leadFactor = maxLead / leadDist;
          targetYaw = currentYaw + (targetYaw - currentYaw) * leadFactor;
          targetPitch = currentPitch + (targetPitch - currentPitch) * leadFactor;
        }

        if (Math.abs(targetYaw - currentYaw) < 0.00005 && !momentumYaw) {
          currentYaw = targetYaw;
        }
        if (Math.abs(targetPitch - currentPitch) < 0.00005 && !momentumPitch) {
          currentPitch = targetPitch;
        }

        // 4. Apply dYawSmoothed and dPitchSmoothed to 3D entities:
        if (dYawSmoothed !== 0 || dPitchSmoothed !== 0) {
          // IMAGES: Move in same direction as cursor
          const qYawImages = new THREE.Quaternion().setFromAxisAngle(worldUp, dYawSmoothed);
          const qPitchImages = new THREE.Quaternion().setFromAxisAngle(worldRight, dPitchSmoothed);
          screenGroup.quaternion.premultiply(qYawImages.multiply(qPitchImages));

          // Calculate yaw direction sign:
          // When globe is upright (cos(globePitch) >= 0), yawDirSign = 1
          // When globe is upside down (cos(globePitch) < 0), yawDirSign = -1
          // This ensures that the visible front of the globe ALWAYS spins in the OPPOSITE direction of mouse movement!
          const yawDirSign = Math.cos(globePitch) >= 0 ? 1 : -1;

          // GLOBE:
          // Horizontal: turns in OPPOSITE direction (-dYawSmoothed * yawDirSign)
          // Vertical: matches cursor (+dPitchSmoothed)
          globeYaw -= dYawSmoothed * yawDirSign;
          globePitch += dPitchSmoothed;

          // TEXT RIBBON:
          // Horizontal: turns in OPPOSITE direction slightly faster (-dYawSmoothed * 1.35 * yawDirSign)
          // Vertical: matches globe (+dPitchSmoothed)
          ribbonYaw -= dYawSmoothed * 1.35 * yawDirSign;
          ribbonPitch = globePitch;
        }

        // 5. After 4.5s of idle time and once momentum has settled,
        // smoothly default back to original straight position (equator level, polar axis upright)
        const nowSec = performance.now() / 1000;
        if (!isDragging && activeZoomIndex === -1 && !isClosing && nowSec - lastInteractionTime > 4.5 && Math.abs(momentumPitch) < 0.005) {
          const revertRate = 1 - Math.exp(-1.5 * dt);

          // 1. Realign images pole back to target upright orientation
          const curPoleImages = new THREE.Vector3(0, 1, 0).applyQuaternion(screenGroup.quaternion);
          const axisImages = new THREE.Vector3().crossVectors(curPoleImages, targetPoleImages);
          const angleImages = curPoleImages.angleTo(targetPoleImages);
          if (angleImages > 0.002 && axisImages.lengthSq() > 0.000001) {
            const revertQ = new THREE.Quaternion().setFromAxisAngle(axisImages.normalize(), angleImages * revertRate);
            screenGroup.quaternion.premultiply(revertQ);
          }

          // 2. Realign globe and ribbon pitch back to default tilt (0.14) via shortest angular distance
          const pitchDiff = -Math.atan2(Math.sin(globePitch - 0.14), Math.cos(globePitch - 0.14)) * revertRate;
          globePitch += pitchDiff;
          ribbonPitch = globePitch;
          targetPitch = globePitch;
          currentPitch = globePitch;
        }
      }

      // GLOBE and TEXT RIBBON rotate ONLY in these two axes:
      // 1. Rolling towards screen or far (Pitch around X)
      // 2. Spinning like Earth left to right or right to left (Yaw around Y)
      // STRICTLY ZERO ROLL AROUND Z (no sideways tilt / banking)
      globeWireGroup.rotation.order = 'XYZ';
      globeWireGroup.rotation.set(globePitch, globeYaw, 0);

      ribbonGroup.rotation.order = 'XYZ';
      ribbonGroup.rotation.set(ribbonPitch, ribbonYaw, 0);
      rep0Group.rotation.set(0, 0, 0);

      // 8. Project Screens Radial Fly-In and Spherical Tracking
      camera.getWorldPosition(camPos);
      screenGroup.updateMatrixWorld();
      const screenInvQuat = screenGroup.quaternion.clone().invert();

      screenMeshes.forEach((mesh, idx) => {
        const data = screenData[idx];
        if (clockTime < data.delay) {
          mesh.visible = false;
          return;
        }

        const flyProgress = easeOutCubic(S((clockTime - data.delay) / 1.4));
        mesh.visible = true;

        if (flyProgress < 1.0) {
          worldPos.copy(data.basePos).applyMatrix4(screenGroup.matrixWorld);
          const asideAngle = Math.hypot(worldPos.x, worldPos.y) > 0.1 ? Math.atan2(worldPos.y, worldPos.x) : data.aside;
          const cosA = Math.cos(asideAngle);
          const sinA = Math.sin(asideAngle);
          const uCam = (10 - worldPos.z) / 10;
          const boundW = (vWidth / 2) * uCam + data.w;
          const boundH = (vHeight / 2) * uCam + data.h;
          const maxEdgeDist = 1.35 * Math.max(boundW, boundH);

          const pushVec = new THREE.Vector3(cosA, sinA, 0)
            .multiplyScalar(maxEdgeDist * (1 - flyProgress))
            .applyQuaternion(screenInvQuat);
          mesh.position.copy(data.basePos).add(pushVec);
          mesh.scale.setScalar(0.4 + 0.6 * flyProgress);
        } else {
          mesh.position.copy(data.basePos);
          mesh.scale.set(1, 1, 1);
        }

        // Upright screen alignment: image orientation stays straight to screen (never tilted sideways or upside-down)
        mesh.getWorldPosition(meshPos);
        normal.copy(meshPos).normalize();

        cardRight.crossVectors(worldUp, normal);
        if (cardRight.lengthSq() < 0.0001) {
          cardRight.set(1, 0, 0);
        } else {
          cardRight.normalize();
        }
        cardUp.crossVectors(normal, cardRight).normalize();
        cardMat.makeBasis(cardRight, cardUp, normal);
        cardQuat.setFromRotationMatrix(cardMat);
        mesh.quaternion.copy(screenInvQuat).multiply(cardQuat);

        // Facing opacity: Backface screens fade out cleanly before wrapping around the back
        viewDir.copy(camPos).sub(meshPos).normalize();
        const dot = normal.dot(viewDir);
        const facing = THREE.MathUtils.smoothstep(dot, 0.02, 0.32);

        const isHovered = spin.hoveredIndex === idx && activeZoomIndex === -1;
        const isTargetOfZoom = activeZoomIndex === idx;
        // The selected card on the globe must be completely invisible while picked out to inspect and while going back
        const cardZoomOpacityMult = isTargetOfZoom ? 0 : 1.0;

        mesh.material.opacity = facing * flyProgress * (isHovered ? 1.0 : 0.88) * cardZoomOpacityMult;
        if (mesh.material.opacity <= 0.01) {
          mesh.visible = false;
        } else {
          mesh.visible = true;
        }
      });

      renderer.render(scene, camera);
    }

    animate();
    container.classList.add("is-ready");
  }

  // Reliable Boot Poller with Display Font Pre-load
  function scheduleNewsWatchInit() {
    let fontWaitDone = false;
    if (document.fonts && document.fonts.load) {
      document.fonts.load("400 240px 'display'").then(() => {
        fontWaitDone = true;
      }).catch(() => {
        fontWaitDone = true;
      });
    } else {
      fontWaitDone = true;
    }

    function tryBoot() {
      const container = document.getElementById("globeCanvasContainer");
      if (!container || !window.THREE) {
        setTimeout(tryBoot, 40);
        return;
      }
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) {
        setTimeout(tryBoot, 40);
        return;
      }
      // Give up to 250ms for display font to load before first render
      if (!fontWaitDone && performance.now() < 350) {
        setTimeout(tryBoot, 40);
        return;
      }
      initNewsWatchGlobe();
    }
    setTimeout(tryBoot, 80);
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    scheduleNewsWatchInit();
  } else {
    window.addEventListener("DOMContentLoaded", scheduleNewsWatchInit);
  }
})();
