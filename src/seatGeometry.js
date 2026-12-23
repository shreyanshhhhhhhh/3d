import * as THREE from 'three';

function createRoundedBox(w, h, d, r = 0.05, bevel = 0.025) {
  const hw = Math.max(0.01, w / 2 - bevel);
  const hh = Math.max(0.01, h / 2 - bevel);
  const radius = Math.min(r, hw * 0.85, hh * 0.85);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + radius, -hh);
  shape.lineTo(hw - radius, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  shape.lineTo(hw, hh - radius);
  shape.quadraticCurveTo(hw, hh, hw - radius, hh);
  shape.lineTo(-hw + radius, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  shape.lineTo(-hw, -hh + radius);
  shape.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);

  const depth = Math.max(0.01, d - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 5,
  });
  geo.center();
  return geo;
}

/**
 * Sleek black-upholstered 3D seats with crisp white borders:
 * - Default (Available): Matte black upholstery + crisp white border outline & piping
 * - Hover: Black upholstery + brightened white border & gentle elevation lift
 * - Clicked (Selected): Radiant golden glow across upholstery, border & floor halo
 * - Booked (Occupied): Muted dark slate with faint edges
 */
export function createSeatFactory() {
  const geo = {
    pedestal: new THREE.CylinderGeometry(0.11, 0.17, 0.22, 16),
    basePlate: new THREE.CylinderGeometry(0.24, 0.26, 0.03, 20),

    // Front Lounge
    frontCushion: createRoundedBox(0.68, 0.15, 0.62, 0.06, 0.028),
    frontBackrest: createRoundedBox(0.66, 0.60, 0.15, 0.06, 0.028),
    ottoman: createRoundedBox(0.56, 0.13, 0.36, 0.06, 0.024),
    ottomanLeg: new THREE.CylinderGeometry(0.018, 0.015, 0.14, 8),

    // Classic Plush
    classicCushion: createRoundedBox(0.62, 0.14, 0.54, 0.05, 0.024),
    classicBack: createRoundedBox(0.60, 0.72, 0.13, 0.06, 0.024),
    armrest: createRoundedBox(0.085, 0.075, 0.44, 0.03, 0.015),
    cupRing: new THREE.CylinderGeometry(0.04, 0.034, 0.035, 14),

    // Atmos Premium
    premiumCushion: createRoundedBox(0.68, 0.16, 0.58, 0.05, 0.028),
    premiumBack: createRoundedBox(0.66, 0.86, 0.14, 0.06, 0.028),
    headWing: createRoundedBox(0.095, 0.28, 0.17, 0.03, 0.016),
    lumbarRoll: createRoundedBox(0.52, 0.14, 0.09, 0.04, 0.018),

    // VIP Sovereign Recliner (High Deck)
    vipCushion: createRoundedBox(0.86, 0.19, 0.68, 0.07, 0.03),
    vipBack: createRoundedBox(0.84, 0.96, 0.17, 0.08, 0.03),
    vipWing: createRoundedBox(0.11, 0.56, 0.20, 0.04, 0.018),
    vipPillow: createRoundedBox(0.54, 0.22, 0.11, 0.05, 0.022),
    vipLumbar: createRoundedBox(0.66, 0.17, 0.10, 0.04, 0.018),
    vipCalfRest: createRoundedBox(0.76, 0.11, 0.34, 0.045, 0.022),
    vipFootPad: createRoundedBox(0.72, 0.09, 0.20, 0.04, 0.018),
    vipLinkArm: new THREE.BoxGeometry(0.03, 0.03, 0.36),
    vipArm: createRoundedBox(0.14, 0.14, 0.64, 0.045, 0.022),
    vipSwitchPlate: new THREE.BoxGeometry(0.02, 0.045, 0.09),
    vipTableTop: new THREE.CylinderGeometry(0.19, 0.18, 0.035, 24),
    vipTableCoaster: new THREE.CylinderGeometry(0.075, 0.075, 0.012, 18),
    vipTableLeg: new THREE.CylinderGeometry(0.032, 0.05, 0.54, 14),

    // Crisp white piping / border strip
    trimBarWide: new THREE.BoxGeometry(0.66, 0.028, 0.028),
    trimBarMid: new THREE.BoxGeometry(0.56, 0.026, 0.026),

    haloRing: new THREE.RingGeometry(0.46, 0.54, 32),
  };

  // Precomputed crisp edge geometries for clean white seat borders
  const edgeGeos = {
    frontCushion: new THREE.EdgesGeometry(geo.frontCushion, 34),
    frontBackrest: new THREE.EdgesGeometry(geo.frontBackrest, 34),
    ottoman: new THREE.EdgesGeometry(geo.ottoman, 34),
    classicCushion: new THREE.EdgesGeometry(geo.classicCushion, 34),
    classicBack: new THREE.EdgesGeometry(geo.classicBack, 34),
    premiumCushion: new THREE.EdgesGeometry(geo.premiumCushion, 34),
    premiumBack: new THREE.EdgesGeometry(geo.premiumBack, 34),
    vipCushion: new THREE.EdgesGeometry(geo.vipCushion, 34),
    vipBack: new THREE.EdgesGeometry(geo.vipBack, 34),
    vipCalfRest: new THREE.EdgesGeometry(geo.vipCalfRest, 34),
    vipFootPad: new THREE.EdgesGeometry(geo.vipFootPad, 34),
  };

  const sharedDarkMetal = new THREE.MeshStandardMaterial({
    color: 0x16181f,
    roughness: 0.45,
    metalness: 0.65,
  });

  const sharedChrome = new THREE.MeshStandardMaterial({
    color: 0xd4d9e2,
    roughness: 0.25,
    metalness: 0.85,
  });

  const sharedTableDark = new THREE.MeshStandardMaterial({
    color: 0x1a1c24,
    roughness: 0.35,
    metalness: 0.35,
  });

  const BLACK_SEAT_COLOR = new THREE.Color(0x101218);
  const OCCUPIED_SEAT_COLOR = new THREE.Color(0x252833);
  const GOLD_GLOW_COLOR = new THREE.Color(0xf59e0b);
  const GOLD_BRIGHT_COLOR = new THREE.Color(0xfde68a);
  const WHITE_BORDER_COLOR = new THREE.Color(0xf8fafc);

  function buildSeatMesh(seatData) {
    const group = new THREE.Group();
    group.position.set(seatData.x, seatData.y, seatData.z);
    group.rotation.y = seatData.yaw;

    const cushionMat = new THREE.MeshStandardMaterial({
      color: BLACK_SEAT_COLOR.clone(),
      roughness: seatData.tierId === 'vip' ? 0.36 : 0.65,
      metalness: seatData.tierId === 'vip' ? 0.14 : 0.08,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0.0,
    });

    const borderTrimMat = new THREE.MeshStandardMaterial({
      color: WHITE_BORDER_COLOR.clone(),
      roughness: 0.25,
      metalness: 0.2,
      emissive: WHITE_BORDER_COLOR.clone(),
      emissiveIntensity: 0.22,
    });

    const edgeLineMat = new THREE.LineBasicMaterial({
      color: WHITE_BORDER_COLOR.clone(),
      transparent: true,
      opacity: 0.72,
    });

    const hitMeshes = [];

    const addPart = (geometry, material, pos, rot = null, edgeGeo = null) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(pos[0], pos[1], pos[2]);
      if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.seatId = seatData.id;
      group.add(m);
      hitMeshes.push(m);

      if (edgeGeo) {
        const lines = new THREE.LineSegments(edgeGeo, edgeLineMat);
        lines.position.copy(m.position);
        lines.rotation.copy(m.rotation);
        lines.scale.setScalar(1.006);
        group.add(lines);
      }
      return m;
    };

    if (seatData.tierId === 'front') {
      addPart(geo.basePlate, sharedDarkMetal, [0, 0.015, 0]);
      addPart(geo.pedestal, sharedDarkMetal, [0, 0.13, 0]);
      addPart(geo.frontCushion, cushionMat, [0, 0.28, -0.02], [-0.09, 0, 0], edgeGeos.frontCushion);
      addPart(geo.frontBackrest, cushionMat, [0, 0.59, 0.26], [0.30, 0, 0], edgeGeos.frontBackrest);
      addPart(geo.armrest, sharedDarkMetal, [-0.36, 0.40, 0.02]);
      addPart(geo.armrest, sharedDarkMetal, [0.36, 0.40, 0.02]);
      addPart(geo.ottoman, cushionMat, [0, 0.20, -0.60], [0.06, 0, 0], edgeGeos.ottoman);
      addPart(geo.ottomanLeg, sharedChrome, [-0.20, 0.07, -0.60]);
      addPart(geo.ottomanLeg, sharedChrome, [0.20, 0.07, -0.60]);
      addPart(geo.trimBarMid, borderTrimMat, [0, 0.88, 0.34], [0.30, 0, 0]);
    } else if (seatData.tierId === 'classic') {
      addPart(geo.basePlate, sharedDarkMetal, [0, 0.015, 0]);
      addPart(geo.pedestal, sharedDarkMetal, [0, 0.13, 0]);
      addPart(geo.classicCushion, cushionMat, [0, 0.29, 0], [-0.03, 0, 0], edgeGeos.classicCushion);
      addPart(geo.classicBack, cushionMat, [0, 0.67, 0.24], [0.15, 0, 0], edgeGeos.classicBack);
      addPart(geo.armrest, sharedDarkMetal, [-0.33, 0.43, 0.03]);
      addPart(geo.armrest, sharedDarkMetal, [0.33, 0.43, 0.03]);
      addPart(geo.cupRing, borderTrimMat, [0.33, 0.465, -0.15]);
      addPart(geo.trimBarMid, borderTrimMat, [0, 1.01, 0.29], [0.15, 0, 0]);
    } else if (seatData.tierId === 'premium') {
      addPart(geo.basePlate, sharedDarkMetal, [0, 0.015, 0]);
      addPart(geo.pedestal, sharedDarkMetal, [0, 0.13, 0]);
      addPart(geo.premiumCushion, cushionMat, [0, 0.31, 0], [-0.04, 0, 0], edgeGeos.premiumCushion);
      addPart(geo.premiumBack, cushionMat, [0, 0.74, 0.25], [0.17, 0, 0], edgeGeos.premiumBack);
      addPart(geo.lumbarRoll, cushionMat, [0, 0.46, 0.16], [0.17, 0, 0]);
      addPart(geo.headWing, cushionMat, [-0.34, 1.00, 0.22], [0.17, 0.35, 0]);
      addPart(geo.headWing, cushionMat, [0.34, 1.00, 0.22], [0.17, -0.35, 0]);
      addPart(geo.trimBarWide, borderTrimMat, [0, 1.15, 0.31], [0.17, 0, 0]);
      addPart(geo.armrest, sharedDarkMetal, [-0.36, 0.45, 0.02]);
      addPart(geo.armrest, sharedDarkMetal, [0.36, 0.45, 0.02]);
      addPart(geo.cupRing, borderTrimMat, [0.36, 0.485, -0.17]);
    } else {
      // High-Deck VIP Sovereign Recliner (Black leather + crisp white borders)
      addPart(geo.basePlate, borderTrimMat, [0, 0.015, 0.04]);
      addPart(geo.pedestal, sharedDarkMetal, [0, 0.14, 0.04]);
      addPart(geo.vipCushion, cushionMat, [0, 0.33, 0.02], [-0.09, 0, 0], edgeGeos.vipCushion);
      addPart(geo.vipBack, cushionMat, [0, 0.74, 0.33], [0.35, 0, 0], edgeGeos.vipBack);
      addPart(geo.vipWing, cushionMat, [-0.41, 0.84, 0.29], [0.35, 0.26, 0]);
      addPart(geo.vipWing, cushionMat, [0.41, 0.84, 0.29], [0.35, -0.26, 0]);
      addPart(geo.vipPillow, cushionMat, [0, 1.06, 0.39], [0.35, 0, 0]);
      addPart(geo.vipLumbar, cushionMat, [0, 0.50, 0.21], [0.32, 0, 0]);
      addPart(geo.trimBarWide, borderTrimMat, [0, 1.18, 0.45], [0.35, 0, 0]);

      // Extended motorized calf & footrest
      addPart(geo.vipLinkArm, sharedChrome, [-0.22, 0.27, -0.34], [0.38, 0, 0]);
      addPart(geo.vipLinkArm, sharedChrome, [0.22, 0.27, -0.34], [0.38, 0, 0]);
      addPart(geo.vipCalfRest, cushionMat, [0, 0.27, -0.44], [0.44, 0, 0], edgeGeos.vipCalfRest);
      addPart(geo.vipFootPad, cushionMat, [0, 0.18, -0.64], [0.62, 0, 0], edgeGeos.vipFootPad);

      // Armrests + cupholders + side switch plate
      addPart(geo.vipArm, cushionMat, [-0.47, 0.48, 0.04]);
      addPart(geo.vipArm, cushionMat, [0.47, 0.48, 0.04]);
      addPart(geo.cupRing, borderTrimMat, [-0.47, 0.55, -0.18]);
      addPart(geo.cupRing, borderTrimMat, [0.47, 0.55, -0.18]);
      addPart(geo.vipSwitchPlate, sharedChrome, [0.54, 0.48, 0.0]);

      // Side Cocktail Table
      const side = seatData.podSide === 'left' ? -0.66 : 0.66;
      addPart(geo.vipTableLeg, sharedDarkMetal, [side, 0.28, -0.18]);
      addPart(geo.vipTableTop, sharedTableDark, [side, 0.56, -0.18]);
      addPart(geo.vipTableCoaster, borderTrimMat, [side, 0.582, -0.18]);
    }

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.18,
    });
    const halo = new THREE.Mesh(geo.haloRing, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.025;
    group.add(halo);

    return {
      group,
      cushionMat,
      borderTrimMat,
      edgeLineMat,
      halo,
      haloMat,
      baseY: seatData.y,
      hitMeshes,
      targetCushionColor: BLACK_SEAT_COLOR.clone(),
      targetEmissiveColor: new THREE.Color(0x000000),
      targetEmissiveIntensity: 0,
      targetBorderColor: WHITE_BORDER_COLOR.clone(),
      targetBorderEmissiveIntensity: 0.22,
      targetEdgeOpacity: 0.72,
      targetHaloColor: WHITE_BORDER_COLOR.clone(),
      targetHaloOpacity: 0.16,
      targetLift: 0,
      currentLift: 0,
      targetScale: 1,
      currentScale: 1,
    };
  }

  function applySeatVisualState(visual, state) {
    const { occupied, selected, hovered } = state;

    if (occupied) {
      visual.targetCushionColor.copy(OCCUPIED_SEAT_COLOR);
      visual.targetEmissiveColor.setHex(0x000000);
      visual.targetEmissiveIntensity = 0;
      visual.targetBorderColor.setHex(0x3a3f4d);
      visual.targetBorderEmissiveIntensity = 0;
      visual.targetEdgeOpacity = 0.12;
      visual.targetHaloOpacity = 0;
      visual.targetLift = 0;
      visual.targetScale = 1.0;
      return;
    }

    if (selected) {
      // ONLY when clicked: glows golden!
      visual.targetCushionColor.copy(GOLD_GLOW_COLOR);
      visual.targetEmissiveColor.copy(GOLD_GLOW_COLOR);
      visual.targetEmissiveIntensity = hovered ? 0.72 : 0.56;
      visual.targetBorderColor.copy(GOLD_BRIGHT_COLOR);
      visual.targetBorderEmissiveIntensity = 0.95;
      visual.targetEdgeOpacity = 1.0;
      visual.targetHaloColor.copy(GOLD_GLOW_COLOR);
      visual.targetHaloOpacity = hovered ? 0.95 : 0.82;
      visual.targetLift = hovered ? 0.08 : 0.05;
      visual.targetScale = hovered ? 1.04 : 1.02;
    } else if (hovered) {
      // Hover keeps seat black with brightened white border
      visual.targetCushionColor.setHex(0x181b24);
      visual.targetEmissiveColor.setHex(0x334155);
      visual.targetEmissiveIntensity = 0.14;
      visual.targetBorderColor.copy(WHITE_BORDER_COLOR);
      visual.targetBorderEmissiveIntensity = 0.75;
      visual.targetEdgeOpacity = 1.0;
      visual.targetHaloColor.copy(WHITE_BORDER_COLOR);
      visual.targetHaloOpacity = 0.72;
      visual.targetLift = 0.065;
      visual.targetScale = 1.035;
    } else {
      // Default available seat: pure black with crisp white borders
      visual.targetCushionColor.copy(BLACK_SEAT_COLOR);
      visual.targetEmissiveColor.setHex(0x000000);
      visual.targetEmissiveIntensity = 0.0;
      visual.targetBorderColor.copy(WHITE_BORDER_COLOR);
      visual.targetBorderEmissiveIntensity = 0.22;
      visual.targetEdgeOpacity = 0.72;
      visual.targetHaloColor.copy(WHITE_BORDER_COLOR);
      visual.targetHaloOpacity = 0.16;
      visual.targetLift = 0;
      visual.targetScale = 1.0;
    }
  }

  function stepSeatVisual(visual, dt) {
    const colorAlpha = 1 - Math.exp(-12 * dt);
    const motionAlpha = 1 - Math.exp(-14 * dt);

    visual.cushionMat.color.lerp(visual.targetCushionColor, colorAlpha);
    visual.cushionMat.emissive.lerp(visual.targetEmissiveColor, colorAlpha);
    visual.cushionMat.emissiveIntensity = THREE.MathUtils.lerp(
      visual.cushionMat.emissiveIntensity,
      visual.targetEmissiveIntensity,
      colorAlpha
    );

    visual.borderTrimMat.color.lerp(visual.targetBorderColor, colorAlpha);
    visual.borderTrimMat.emissive.lerp(visual.targetBorderColor, colorAlpha);
    visual.borderTrimMat.emissiveIntensity = THREE.MathUtils.lerp(
      visual.borderTrimMat.emissiveIntensity,
      visual.targetBorderEmissiveIntensity,
      colorAlpha
    );

    visual.edgeLineMat.color.lerp(visual.targetBorderColor, colorAlpha);
    visual.edgeLineMat.opacity = THREE.MathUtils.lerp(
      visual.edgeLineMat.opacity,
      visual.targetEdgeOpacity,
      colorAlpha
    );

    visual.haloMat.color.lerp(visual.targetHaloColor, colorAlpha);
    visual.haloMat.opacity = THREE.MathUtils.lerp(
      visual.haloMat.opacity,
      visual.targetHaloOpacity,
      colorAlpha
    );

    visual.currentLift = THREE.MathUtils.lerp(visual.currentLift, visual.targetLift, motionAlpha);
    visual.currentScale = THREE.MathUtils.lerp(visual.currentScale, visual.targetScale, motionAlpha);

    visual.group.position.y = visual.baseY + visual.currentLift;
    visual.group.scale.setScalar(visual.currentScale);
  }

  return { buildSeatMesh, applySeatVisualState, stepSeatVisual };
}
