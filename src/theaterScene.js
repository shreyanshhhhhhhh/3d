import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MOVIES, SCREEN_CENTER, getRowSpecs } from './hallConfig.js';
import { createSeatFactory } from './seatGeometry.js';

function smoothDampVec3(current, target, velocity, smoothTime, dt, maxSpeed = 16) {
  const clampedTime = Math.max(0.0001, smoothTime);
  const omega = 2.0 / clampedTime;
  const x = omega * dt;
  const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);

  let cx = current.x - target.x;
  let cy = current.y - target.y;
  let cz = current.z - target.z;

  const changeLen = Math.hypot(cx, cy, cz);
  const maxChange = maxSpeed * clampedTime;
  if (changeLen > maxChange && changeLen > 1e-6) {
    const s = maxChange / changeLen;
    cx *= s;
    cy *= s;
    cz *= s;
  }

  const tempX = (velocity.x + omega * cx) * dt;
  const tempY = (velocity.y + omega * cy) * dt;
  const tempZ = (velocity.z + omega * cz) * dt;

  velocity.x = (velocity.x - omega * tempX) * exp;
  velocity.y = (velocity.y - omega * tempY) * exp;
  velocity.z = (velocity.z - omega * tempZ) * exp;

  current.x = (current.x - cx) + (cx + tempX) * exp;
  current.y = (current.y - cy) + (cy + tempY) * exp;
  current.z = (current.z - cz) + (cz + tempZ) * exp;
}

export function createTheaterScene(canvas, callbacks) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050508);
  scene.fog = new THREE.FogExp2(0x050508, 0.012);

  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
  camera.position.set(7.6, 8.8, 12.6);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.62;
  controls.zoomSpeed = 0.72;
  controls.panSpeed = 0.62;
  controls.minDistance = 3.5;
  controls.maxDistance = 24.0;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minPolarAngle = 0.22;
  controls.target.set(0, 3.0, -3.5);

  const camGoalPos = camera.position.clone();
  const camGoalTarget = controls.target.clone();
  const camPosVel = new THREE.Vector3();
  const camTargetVel = new THREE.Vector3();
  let camSmoothTime = 0.56;
  let camAnimating = false;
  let userDragging = false;
  let autoHoverCam = true;
  let inSeatPOV = false;
  let activeMovieId = 'spiderverse';

  // Strict hall boundaries so the camera never goes "out of box"
  function clampToTheaterBounds(pos, targ) {
    pos.x = THREE.MathUtils.clamp(pos.x, -8.8, 8.8);
    pos.y = THREE.MathUtils.clamp(pos.y, 1.8, 11.0);
    pos.z = THREE.MathUtils.clamp(pos.z, -8.5, 13.8);

    targ.x = THREE.MathUtils.clamp(targ.x, -5.8, 5.8);
    targ.y = THREE.MathUtils.clamp(targ.y, 1.0, 6.6);
    targ.z = THREE.MathUtils.clamp(targ.z, -14.8, 6.5);
  }

  controls.addEventListener('start', () => {
    userDragging = true;
    camAnimating = false;
    camPosVel.set(0, 0, 0);
    camTargetVel.set(0, 0, 0);
    if (inSeatPOV) {
      inSeatPOV = false;
      callbacks.onExitPOV?.();
    }
  });
  controls.addEventListener('end', () => {
    userDragging = false;
  });

  // --- Dark Theater Lighting with Red Side Glow & Crisp Seat Rim Illumination ---
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x2a080d, 0.85);
  scene.add(hemiLight);

  const overheadKey = new THREE.DirectionalLight(0xf8fafc, 0.92);
  overheadKey.position.set(4, 15, 8);
  overheadKey.castShadow = true;
  overheadKey.shadow.mapSize.set(1024, 1024);
  overheadKey.shadow.camera.near = 2;
  overheadKey.shadow.camera.far = 42;
  overheadKey.shadow.camera.left = -15;
  overheadKey.shadow.camera.right = 15;
  overheadKey.shadow.camera.top = 15;
  overheadKey.shadow.camera.bottom = -15;
  scene.add(overheadKey);

  // Subtle screen bounce onto front/mid tiers
  const screenGlowLight = new THREE.PointLight(0xef4444, 24, 34, 1.5);
  screenGlowLight.position.set(0, 5.2, -13.0);
  scene.add(screenGlowLight);

  // Smooth spotlight tracking hovered seat
  const hoverSpot = new THREE.SpotLight(0xffffff, 0, 14, Math.PI / 8, 0.55, 1.2);
  hoverSpot.position.set(0, 10, 2);
  hoverSpot.target.position.set(0, 2, 0);
  scene.add(hoverSpot);
  scene.add(hoverSpot.target);

  const spotGoalPos = new THREE.Vector3(0, 10, 2);
  const spotGoalTarget = new THREE.Vector3(0, 2, 0);
  let spotGoalIntensity = 0;

  // --- Architecture, Spider-Verse Screen, Dust & Seats ---
  buildArchitecture();
  const { setMovieVisual } = buildCurvedScreen();
  const dustParticles = buildProjectorAtmosphere();

  const seatFactory = createSeatFactory();
  const seatRecords = [];
  const seatById = new Map();
  const hitMeshList = [];
  const seatRoot = new THREE.Group();
  scene.add(seatRoot);

  function loadSeats(seatsData) {
    while (seatRoot.children.length > 0) {
      seatRoot.remove(seatRoot.children[0]);
    }
    seatRecords.length = 0;
    seatById.clear();
    hitMeshList.length = 0;

    for (const s of seatsData) {
      const visual = seatFactory.buildSeatMesh(s);
      seatRoot.add(visual.group);
      const record = { data: s, visual };
      seatRecords.push(record);
      seatById.set(s.id, record);
      hitMeshList.push(...visual.hitMeshes);
      seatFactory.applySeatVisualState(visual, {
        occupied: s.occupied,
        selected: false,
        hovered: false,
      });
    }
  }

  function syncSeatStates({ selectedIds, hoveredId }) {
    for (const rec of seatRecords) {
      const isSelected = selectedIds.has(rec.data.id);
      const isHovered = rec.data.id === hoveredId;
      seatFactory.applySeatVisualState(rec.visual, {
        occupied: rec.data.occupied,
        selected: isSelected,
        hovered: isHovered,
      });
    }

    if (hoveredId && seatById.has(hoveredId)) {
      const s = seatById.get(hoveredId).data;
      spotGoalPos.set(s.x * 0.7, s.y + 4.8, s.z + 1.5);
      spotGoalTarget.set(s.x, s.y + 0.45, s.z);
      spotGoalIntensity = selectedIds.has(hoveredId) ? 20 : 12;
      hoverSpot.color.setHex(selectedIds.has(hoveredId) ? 0xfbbf24 : 0xffffff);
    } else {
      spotGoalIntensity = 0;
    }
  }

  function makeSectionGradientMat(topHex, bottomHex) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, topHex);
    grad.addColorStop(1, bottomHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);

    // Subtle woven floor texture lines
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < 256; y += 8) {
      ctx.fillRect(0, y, 64, 1);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.88,
      metalness: 0.06,
    });
  }

  function makeWallGradientMat() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#1e0408');   // Deep dark red near ceiling
    grad.addColorStop(0.45, '#590b17'); // Rich crimson mid-wall
    grad.addColorStop(0.75, '#991b2e'); // Light ruby red band
    grad.addColorStop(1, '#26050a');    // Dark oxblood at floor
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.12,
    });
  }

  function buildArchitecture() {
    const hallGroup = new THREE.Group();
    scene.add(hallGroup);

    // 4 distinct grey-to-black gradient materials dividing the 4 seating sections
    const sectionFloorMats = {
      front: makeSectionGradientMat('#585e6b', '#414652'),   // Slate Grey
      classic: makeSectionGradientMat('#383d47', '#272a33'), // Ash Grey
      premium: makeSectionGradientMat('#20232a', '#14161c'), // Deep Graphite
      vip: makeSectionGradientMat('#0d0e13', '#040406'),     // Obsidian Black
    };

    const riserFaceMat = new THREE.MeshStandardMaterial({
      color: 0x0c0d12,
      roughness: 0.72,
      metalness: 0.2,
    });

    const sectionDividerMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const stepLightMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

    // Front stage floor
    const frontFloor = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.3, 10),
      sectionFloorMats.front
    );
    frontFloor.position.set(0, -0.15, -13);
    frontFloor.receiveShadow = true;
    hallGroup.add(frontFloor);

    // Stepped stadium tiers A..K divided by grey-to-black gradient sections
    const rows = getRowSpecs();
    let prevTier = null;

    rows.forEach((r, idx) => {
      const stepDepth = idx >= 9 ? 2.28 : 1.78;
      const stepHeight = r.y + 0.3;
      const tierWidth = idx >= 9 ? 21.8 : 20.6;
      const floorMat = sectionFloorMats[r.tier];

      const stepMesh = new THREE.Mesh(
        new THREE.BoxGeometry(tierWidth, stepHeight, stepDepth),
        floorMat
      );
      stepMesh.position.set(0, r.y - stepHeight / 2, r.z);
      stepMesh.receiveShadow = true;
      hallGroup.add(stepMesh);

      const riserLip = new THREE.Mesh(
        new THREE.BoxGeometry(tierWidth, 0.08, 0.08),
        riserFaceMat
      );
      riserLip.position.set(0, r.y - 0.04, r.z - stepDepth / 2);
      hallGroup.add(riserLip);

      // Subtle section boundary bar whenever transitioning between grey/black tiers
      if (prevTier && prevTier !== r.tier) {
        const divStrip = new THREE.Mesh(
          new THREE.BoxGeometry(tierWidth - 0.4, 0.02, 0.06),
          sectionDividerMat
        );
        divStrip.position.set(0, r.y + 0.012, r.z - stepDepth / 2 + 0.03);
        hallGroup.add(divStrip);
      }
      prevTier = r.tier;

      // Subtle white aisle step markers
      const aisleOffsets = idx >= 9 ? [-6.5, -2.2, 2.2, 6.5] : [-4.5, 4.5];
      for (const ax of aisleOffsets) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 0.04), stepLightMat);
        led.position.set(ax, r.y + 0.012, r.z - stepDepth / 2 + 0.03);
        hallGroup.add(led);
      }

      // Row letter floor plaque
      const badgeTex = makeRowBadgeTexture(r.row);
      const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true });
      const badgeGeo = new THREE.PlaneGeometry(0.5, 0.5);
      for (const sideX of [-9.4, 9.4]) {
        const badge = new THREE.Mesh(badgeGeo, badgeMat);
        badge.rotation.x = -Math.PI / 2;
        badge.position.set(sideX, r.y + 0.02, r.z);
        hallGroup.add(badge);
      }
    });

    // Rear deck behind VIP balcony
    const backDeck = new THREE.Mesh(
      new THREE.BoxGeometry(22.6, 7.0, 4.2),
      sectionFloorMats.vip
    );
    backDeck.position.set(0, 3.2, 11.5);
    hallGroup.add(backDeck);

    // Smoked glass balustrade separating Atmos Graphite from Obsidian VIP Deck
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.2,
      roughness: 0.08,
      metalness: 0.1,
    });
    const railGlass = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.85, 0.05), glassMat);
    railGlass.position.set(0, 5.75, 5.22);
    hallGroup.add(railGlass);

    const railCap = new THREE.Mesh(
      new THREE.BoxGeometry(20.6, 0.06, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.7, roughness: 0.3 })
    );
    railCap.position.set(0, 6.18, 5.22);
    hallGroup.add(railCap);

    // --- Side Walls: Dark Red & Light Red Acoustic Panels + Crimson LED Strips ---
    const wallGradientMat = makeWallGradientMat();
    const darkRedPilasterMat = new THREE.MeshStandardMaterial({
      color: 0x3b0710,
      roughness: 0.6,
      metalness: 0.15,
    });
    const lightRedAccentMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.38,
      metalness: 0.22,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
    });
    const brightRedLedMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c });

    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 13.5, 31), wallGradientMat);
      wall.position.set(side * 11.2, 6.2, -2.5);
      hallGroup.add(wall);

      // Horizontal light-red dado rail along the side wall
      const dadoRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 29), lightRedAccentMat);
      dadoRail.position.set(side * 10.82, 4.4, -2.5);
      hallGroup.add(dadoRail);

      for (let z = -13; z <= 9; z += 3.6) {
        const pilaster = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 11.5, 0.92),
          darkRedPilasterMat
        );
        pilaster.position.set(side * 10.75, 5.8, z);
        hallGroup.add(pilaster);

        const redRib = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 9.2, 0.26),
          lightRedAccentMat
        );
        redRib.position.set(side * 10.56, 5.8, z);
        hallGroup.add(redRib);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 7.6, 0.06), brightRedLedMat);
        strip.position.set(side * 10.48, 5.8, z);
        hallGroup.add(strip);

        if (Math.abs(z) % 7.2 < 4) {
          const redWash = new THREE.PointLight(0xff2e4c, 4.5, 11, 2);
          redWash.position.set(side * 9.5, 6.4, z);
          hallGroup.add(redWash);
        }
      }
    }

    // Dark ceiling with subtle crimson-accented acoustic baffles
    const darkCeilingMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b10,
      roughness: 0.9,
    });
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.4, 32), darkCeilingMat);
    ceiling.position.set(0, 12.9, -2.5);
    hallGroup.add(ceiling);

    for (let z = -12; z <= 8; z += 4.2) {
      const baffle = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.18, 0.42), darkRedPilasterMat);
      baffle.position.set(0, 12.55, z);
      hallGroup.add(baffle);

      const ceilGlow = new THREE.Mesh(
        new THREE.BoxGeometry(6.5, 0.035, 0.05),
        new THREE.MeshBasicMaterial({ color: 0xfca5a5 })
      );
      ceilGlow.position.set(0, 12.44, z);
      hallGroup.add(ceilGlow);
    }

    // Projector booth window at top rear
    const boothWindow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.7),
      new THREE.MeshBasicMaterial({ color: 0xfecaca })
    );
    boothWindow.position.set(0, 10.4, 12.6);
    boothWindow.rotation.y = Math.PI;
    hallGroup.add(boothWindow);
  }

  function makeRowBadgeTexture(letter) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(15, 16, 22, 0.86)';
    ctx.beginPath();
    ctx.arc(64, 64, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 64, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function buildCurvedScreen() {
    const radius = 26;
    const arcAngle = 0.72;
    const screenHeight = 9.4;
    const screenGeo = new THREE.CylinderGeometry(
      radius,
      radius,
      screenHeight,
      48,
      1,
      true,
      Math.PI - arcAngle / 2,
      arcAngle
    );
    screenGeo.scale(-1, 1, 1);

    const screenMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.FrontSide,
    });

    const screenMesh = new THREE.Mesh(screenGeo, screenMaterial);
    screenMesh.position.set(0, 5.2, -15.5 + radius - 0.8);
    scene.add(screenMesh);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x09090d, roughness: 0.9 });
    const stageApron = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.55, 2.2), frameMat);
    stageApron.position.set(0, 0.25, -15.4);
    scene.add(stageApron);

    /**
     * Rich widescreen Spider-Verse multiverse comic-art poster texture
     */
    function buildSpiderVerseTexture(movie) {
      const w = 1600;
      const h = 900;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');

      // Deep multiverse cosmic background gradient
      const bg = ctx.createLinearGradient(0, 0, w, h);
      if (movie.id === 'across') {
        bg.addColorStop(0, '#09061a');
        bg.addColorStop(0.5, '#3b0724');
        bg.addColorStop(1, '#0c2742');
      } else if (movie.id === 'beyond') {
        bg.addColorStop(0, '#050816');
        bg.addColorStop(0.5, '#1e1b4b');
        bg.addColorStop(1, '#4c0519');
      } else {
        bg.addColorStop(0, '#090717');
        bg.addColorStop(0.45, '#450a1e');
        bg.addColorStop(0.75, '#17153b');
        bg.addColorStop(1, '#06283d');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Comic Ben-Day halftone dot matrix overlay
      ctx.fillStyle = 'rgba(255, 45, 85, 0.16)';
      for (let y = 20; y < h; y += 26) {
        for (let x = 20; x < w; x += 26) {
          const r = 2 + ((x + y) % 5 === 0 ? 2.5 : 0);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Multiverse dimensional portal rings (chromatic cyan + crimson + magenta)
      const cx = w * 0.68;
      const cy = h * 0.44;
      const ringColors = ['#22d3ee', '#f43f5e', '#c084fc', '#fbbf24'];
      ringColors.forEach((col, i) => {
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = 10 - i * 2;
        ctx.globalAlpha = 0.62 - i * 0.08;
        ctx.beginPath();
        ctx.ellipse(cx + (i - 1.5) * 14, cy + (i % 2) * 8, 285 - i * 38, 255 - i * 34, 0.18 * i, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Radial comic spider-web lines behind hero
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2.5;
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * 440, Math.sin(ang) * 440);
        ctx.stroke();
      }
      for (let rad = 60; rad <= 360; rad += 60) {
        ctx.beginPath();
        for (let a = 0; a <= 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          const rx = Math.cos(ang) * rad;
          const ry = Math.sin(ang) * rad;
          if (a === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Stylized Brooklyn skyscraper skyline silhouettes at bottom (Dutch angle feel)
      ctx.fillStyle = '#07070c';
      const buildings = [
        [0, 560, 140, 340], [130, 500, 120, 400], [240, 610, 150, 290],
        [380, 470, 130, 430], [500, 590, 160, 310], [650, 520, 140, 380],
        [780, 630, 170, 270], [940, 480, 150, 420], [1080, 540, 160, 360],
        [1230, 450, 180, 450], [1400, 560, 200, 340],
      ];
      buildings.forEach(([bx, by, bw, bh]) => {
        ctx.fillStyle = '#06070c';
        ctx.fillRect(bx, by, bw, bh);
        // Glowing neon windows (cyan & crimson)
        for (let wy = by + 22; wy < h - 40; wy += 24) {
          for (let wx = bx + 16; wx < bx + bw - 20; wx += 22) {
            if ((wx + wy) % 3 === 0) {
              ctx.fillStyle = (wx + wy) % 2 === 0 ? 'rgba(34,211,238,0.45)' : 'rgba(244,63,94,0.45)';
              ctx.fillRect(wx, wy, 9, 12);
            }
          }
        }
      });

      // Dynamic leaping Spider-Hero silhouette & glowing white eyes + web strand
      ctx.save();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 18);
      ctx.lineTo(w * 0.96, 40);
      ctx.stroke();

      // Hero silhouette in leap pose
      ctx.translate(cx - 28, cy + 10);
      ctx.rotate(-0.28);
      // Chromatic cyan & red Spider-Verse glitch offsets
      const drawHeroSilhouette = (ox, oy, color) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.fillStyle = color;
        // Torso
        ctx.beginPath();
        ctx.ellipse(0, 0, 32, 52, 0.2, 0, Math.PI * 2);
        ctx.fill();
        // Head
        ctx.beginPath();
        ctx.arc(8, -62, 24, 0, Math.PI * 2);
        ctx.fill();
        // Extended web-shooting arm
        ctx.lineWidth = 18;
        ctx.lineCap = 'round';
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(14, -30);
        ctx.lineTo(78, -82);
        ctx.moveTo(-16, -24);
        ctx.lineTo(-68, 12);
        // Bent leaping legs
        ctx.moveTo(-10, 40);
        ctx.lineTo(-56, 98);
        ctx.lineTo(-22, 134);
        ctx.moveTo(18, 38);
        ctx.lineTo(68, 86);
        ctx.lineTo(48, 130);
        ctx.stroke();
        ctx.restore();
      };
      drawHeroSilhouette(-8, 4, 'rgba(34, 211, 238, 0.78)');
      drawHeroSilhouette(8, -4, 'rgba(244, 63, 94, 0.85)');
      drawHeroSilhouette(0, 0, '#09090f');

      // Iconic white expressive spider mask eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(1, -64, 9, 5, -0.35, 0, Math.PI * 2);
      ctx.ellipse(18, -64, 9, 5, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Crimson hoodie & emblem highlight
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Bold Spider-Verse Glitch Title Typography on the left
      ctx.save();
      ctx.fillStyle = '#22d3ee';
      ctx.font = '900 32px sans-serif';
      ctx.fillText('MARVEL · SONY PICTURES ANIMATION', 96, 210);

      const titleMain =
        movie.id === 'across'
          ? 'ACROSS THE'
          : movie.id === 'beyond'
            ? 'BEYOND THE'
            : 'INTO THE';

      // Chromatic aberration layers
      ctx.font = '900 84px sans-serif';
      ctx.fillStyle = '#22d3ee';
      ctx.fillText('SPIDER-MAN', 86, 305);
      ctx.fillStyle = '#ef4444';
      ctx.fillText('SPIDER-MAN', 98, 311);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('SPIDER-MAN', 92, 308);

      ctx.font = '900 94px sans-serif';
      ctx.fillStyle = '#ef4444';
      ctx.fillText(titleMain, 88, 405);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(titleMain, 94, 408);

      ctx.fillStyle = '#22d3ee';
      ctx.fillText('SPIDER-VERSE', 86, 502);
      ctx.fillStyle = '#ef4444';
      ctx.fillText('SPIDER-VERSE', 98, 508);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('SPIDER-VERSE', 92, 505);

      ctx.fillStyle = '#fde68a';
      ctx.font = '700 24px sans-serif';
      ctx.fillText(`${movie.tagline}  ·  ${movie.format}`, 94, 562);
      ctx.restore();

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const textureCache = new Map();

    function setMovieVisual(movieId) {
      activeMovieId = movieId;
      const movie = MOVIES[movieId] || MOVIES.spiderverse;
      screenGlowLight.color.setHex(movie.screenTint);

      if (!textureCache.has(movieId)) {
        textureCache.set(movieId, buildSpiderVerseTexture(movie));
      }
      screenMaterial.map = textureCache.get(movieId);
      screenMaterial.needsUpdate = true;
    }

    setMovieVisual('spiderverse');
    return { screenMaterial, setMovieVisual };
  }

  function buildProjectorAtmosphere() {
    const coneGeo = new THREE.ConeGeometry(8.2, 27.5, 24, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xff9aa8,
      transparent: true,
      opacity: 0.025,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(coneGeo, coneMat);
    beam.position.set(0, 7.9, -1.2);
    beam.rotation.x = Math.PI / 2 - 0.19;
    scene.add(beam);

    const count = 150;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = 1.5 + Math.random() * 9.5;
      positions[i * 3 + 2] = -13 + Math.random() * 22;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xfecdd3,
      size: 0.055,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(pGeo, pMat);
    scene.add(points);
    return points;
  }

  // --- Camera Controls & Calm Bounded Hover Tracking ---
  function setCameraGoal(posVec, targetVec, smoothTime = 0.52) {
    clampToTheaterBounds(posVec, targetVec);
    camGoalPos.copy(posVec);
    camGoalTarget.copy(targetVec);
    camSmoothTime = smoothTime;
    camAnimating = true;
  }

  function applyPreset(presetName, selectedSeats = []) {
    inSeatPOV = false;
    switch (presetName) {
      case 'overview':
        setCameraGoal(new THREE.Vector3(7.6, 8.8, 12.6), new THREE.Vector3(0, 3.0, -3.5), 0.44);
        break;
      case 'top-vip':
        setCameraGoal(new THREE.Vector3(4.2, 9.4, 13.0), new THREE.Vector3(0, 5.0, 1.5), 0.44);
        break;
      case 'mid-sweet':
        setCameraGoal(new THREE.Vector3(5.6, 6.0, 6.6), new THREE.Vector3(0, 2.8, -4.5), 0.44);
        break;
      case 'front-row':
        setCameraGoal(new THREE.Vector3(4.4, 3.1, -1.6), new THREE.Vector3(0, 2.2, -10.2), 0.44);
        break;
      case 'side-profile':
        setCameraGoal(new THREE.Vector3(8.2, 7.4, 5.5), new THREE.Vector3(-1.5, 3.2, -5.0), 0.44);
        break;
      case 'seat-pov':
        if (selectedSeats.length > 0) {
          enterSeatPOV(selectedSeats[selectedSeats.length - 1]);
        }
        break;
    }
  }

  function setElevationRatio(ratio01) {
    inSeatPOV = false;
    const t = Math.max(0, Math.min(1, ratio01));
    const camY = THREE.MathUtils.lerp(2.8, 10.2, t);
    const camZ = THREE.MathUtils.lerp(-2.0, 13.4, t);
    const camX = THREE.MathUtils.lerp(3.8, 6.2, Math.sin(t * Math.PI));
    const targY = THREE.MathUtils.lerp(2.2, 4.9, t);
    const targZ = THREE.MathUtils.lerp(-11.0, 0.5, t);
    setCameraGoal(new THREE.Vector3(camX, camY, camZ), new THREE.Vector3(0, targY, targZ), 0.34);
  }

  function adjustCameraForHoveredSeat(seat) {
    if (!autoHoverCam || userDragging || inSeatPOV || !seat) return;

    // Continuous, bounded hover rig (no center-aisle jump, never exits hall bounds)
    const t = seat.rowIndex / 10;
    const camX = THREE.MathUtils.clamp(seat.x * 0.35 + 1.4, -7.8, 7.8);
    const camY = THREE.MathUtils.lerp(3.1, 9.6, t);
    const camZ = THREE.MathUtils.clamp(seat.z + THREE.MathUtils.lerp(7.2, 5.2, t), -2.5, 13.4);

    const targetX = seat.x * 0.52;
    const targetY = seat.y + THREE.MathUtils.lerp(1.05, 0.65, t);
    const targetZ = THREE.MathUtils.clamp(seat.z - 3.6, -12.2, 2.8);

    setCameraGoal(
      new THREE.Vector3(camX, camY, camZ),
      new THREE.Vector3(targetX, targetY, targetZ),
      0.58
    );
  }

  function focusTier(tierId) {
    inSeatPOV = false;
    const tierPresets = {
      front: { pos: [4.2, 2.9, -1.8], target: [0, 1.8, -9.2] },
      classic: { pos: [6.4, 5.2, 3.8], target: [0, 2.3, -3.5] },
      premium: { pos: [6.4, 7.4, 9.2], target: [0, 4.0, 1.2] },
      vip: { pos: [4.6, 9.4, 13.2], target: [0, 5.6, 5.4] },
    };
    const p = tierPresets[tierId];
    if (p) {
      setCameraGoal(new THREE.Vector3(...p.pos), new THREE.Vector3(...p.target), 0.44);
    }
  }

  function enterSeatPOV(seat) {
    if (!seat) return;
    inSeatPOV = true;
    const eyeY = seat.y + 1.22;
    setCameraGoal(
      new THREE.Vector3(seat.x, eyeY, seat.z + 0.05),
      new THREE.Vector3(SCREEN_CENTER.x + seat.x * 0.08, SCREEN_CENTER.y, SCREEN_CENTER.z),
      0.38
    );
  }

  function setAutoHoverCam(enabled) {
    autoHoverCam = Boolean(enabled);
  }

  // --- Raycasting ---
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let lastHoveredId = null;
  let pointerDownPos = { x: 0, y: 0 };

  function pickSeatFromEvent(ev) {
    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(hitMeshList, false);
    if (hits.length > 0) {
      return hits[0].object.userData.seatId || null;
    }
    return null;
  }

  canvas.addEventListener('pointermove', (ev) => {
    if (userDragging) return;
    const hitId = pickSeatFromEvent(ev);
    if (hitId !== lastHoveredId) {
      lastHoveredId = hitId;
      canvas.style.cursor = hitId ? 'pointer' : 'grab';
      const seat = hitId && seatById.has(hitId) ? seatById.get(hitId).data : null;
      if (seat) {
        adjustCameraForHoveredSeat(seat);
      }
      callbacks.onHoverSeat?.(seat);
    }
  });

  canvas.addEventListener('pointerleave', () => {
    if (lastHoveredId !== null) {
      lastHoveredId = null;
      callbacks.onHoverSeat?.(null);
    }
  });

  canvas.addEventListener('pointerdown', (ev) => {
    pointerDownPos = { x: ev.clientX, y: ev.clientY };
  });

  canvas.addEventListener('pointerup', (ev) => {
    const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
    if (dist > 6) return;
    const hitId = pickSeatFromEvent(ev);
    if (hitId && seatById.has(hitId)) {
      callbacks.onClickSeat?.(seatById.get(hitId).data);
    }
  });

  canvas.addEventListener('dblclick', (ev) => {
    const hitId = pickSeatFromEvent(ev);
    if (hitId && seatById.has(hitId)) {
      const seat = seatById.get(hitId).data;
      enterSeatPOV(seat);
      callbacks.onEnterPOV?.(seat);
    }
  });

  function handleResize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  const resizeObserver = new ResizeObserver(handleResize);
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);
  handleResize();

  let lastTime = performance.now();
  let rafId = 0;

  function animate(now) {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (camAnimating && !userDragging) {
      smoothDampVec3(camera.position, camGoalPos, camPosVel, camSmoothTime, dt);
      smoothDampVec3(controls.target, camGoalTarget, camTargetVel, camSmoothTime, dt);

      if (
        camera.position.distanceTo(camGoalPos) < 0.015 &&
        controls.target.distanceTo(camGoalTarget) < 0.015 &&
        camPosVel.lengthSq() < 0.0005
      ) {
        camAnimating = false;
      }
    }

    const spotAlpha = 1 - Math.exp(-10 * dt);
    hoverSpot.position.lerp(spotGoalPos, spotAlpha);
    hoverSpot.target.position.lerp(spotGoalTarget, spotAlpha);
    hoverSpot.intensity = THREE.MathUtils.lerp(hoverSpot.intensity, spotGoalIntensity, spotAlpha);

    for (const rec of seatRecords) {
      seatFactory.stepSeatVisual(rec.visual, dt);
    }

    dustParticles.rotation.y = Math.sin(now * 0.00012) * 0.05;

    controls.update();
    if (!inSeatPOV) {
      clampToTheaterBounds(camera.position, controls.target);
    }
    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(animate);

  return {
    loadSeats,
    syncSeatStates,
    setMovieVisual,
    applyPreset,
    setElevationRatio,
    focusTier,
    enterSeatPOV,
    setAutoHoverCam,
    destroy() {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
    },
  };
}
