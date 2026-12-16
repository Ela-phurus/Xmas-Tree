import * as THREE from 'three';

export const GALAXY_CENTER = new THREE.Vector3(0, 4.55, 0);

// Sweeping oblique Andromeda (M31) inclination (~20 deg from edge-on + graceful diagonal tilt)
export const GALAXY_TILT_X = 0.34;
export const GALAXY_TILT_Z = -0.17;

export interface GalaxySample {
  gx: number;
  gy: number;
  gz: number;
  gr: number;
  gg: number;
  gb: number;
  bx: number;
  by: number;
  bz: number;
}

// Andromeda photographic palette: ivory-white core -> warm cream-gold -> dark amber-sepia dust lanes -> periwinkle/violet outer rim
const _colNucleusWhite = new THREE.Color('#fffdf7');
const _colCoreCream = new THREE.Color('#f6e6c8');
const _colWarmGold = new THREE.Color('#d8b684');
const _colDustAmber = new THREE.Color('#8f5936');
const _colDustUmber = new THREE.Color('#4a2a1b');
const _colOuterPeriwinkle = new THREE.Color('#7f9cf5');
const _colOuterIceBlue = new THREE.Color('#b8ccff');
const _colOuterViolet = new THREE.Color('#8e78d6');
const _colNebulaPink = new THREE.Color('#d984bd');
const _colStarWhite = new THREE.Color('#e8f0ff');
const _colCompanionBlue = new THREE.Color('#a7beff');
const _tmpCol = new THREE.Color();

/**
 * Computes:
 * 1. A 30% slower, weighty Supernova / Big Bang velocity vector radiating from GALAXY_CENTER
 * 2. A realistic 3D Andromeda Galaxy (M31) coordinate + photographic star/dust color,
 *    including radiant elliptical core bulge, tightly wound overlapping spiral star clouds,
 *    contrasting warm burnt-umber dust lanes, cool sapphire-violet outer rim, and M32 / M110
 *    companion dwarf galaxies.
 */
export function computeSupernovaAndGalaxySample(
  worldX: number,
  worldY: number,
  worldZ: number,
  rand: () => number,
  isNucleusBiased = false
): GalaxySample {
  // 1. Slower, grander Supernova / Big Bang shockwave velocity (~30% reduced speed)
  const dx = worldX - GALAXY_CENTER.x + (rand() - 0.5) * 0.65;
  const dy = worldY - GALAXY_CENTER.y + (rand() - 0.5) * 0.65;
  const dz = worldZ - GALAXY_CENTER.z + (rand() - 0.5) * 0.65;
  const len = Math.max(0.08, Math.hypot(dx, dy, dz));
  const shellSpeed = (3.6 + Math.pow(rand(), 0.72) * 8.1) * (isNucleusBiased ? 0.74 : 1.0);
  const bx = (dx / len) * shellSpeed + (rand() - 0.5) * 2.0;
  const by = (dy / len) * shellSpeed + (rand() - 0.5) * 2.0;
  const bz = (dz / len) * shellSpeed + (rand() - 0.5) * 2.0;

  // 2. Andromeda (M31 + M32 + M110) 3D galactic local coordinates (disk in XZ, thickness along Y)
  let gx = 0;
  let gy = 0;
  let gz = 0;

  const roll = rand();

  if (isNucleusBiased || roll < 0.25) {
    // A. Radiant Sersic / De Vaucouleurs Elliptical Core Bulge (smooth bright ivory-cream glow)
    const r = Math.pow(rand(), 2.15) * (isNucleusBiased ? 1.85 : 2.95);
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(1 - 2 * rand());
    // Slightly prolate core bulge aligned along major axis
    const bulgeFlatten = THREE.MathUtils.lerp(0.56, 0.26, Math.min(1, r / 2.8));
    gx = Math.sin(phi) * Math.cos(theta) * r * 1.18;
    gy = Math.cos(phi) * r * bulgeFlatten;
    gz = Math.sin(phi) * Math.sin(theta) * r * 0.92;

    const coreNorm = Math.min(1, r / 2.6);
    if (coreNorm < 0.35) {
      _tmpCol.copy(_colNucleusWhite).lerp(_colCoreCream, coreNorm / 0.35);
    } else {
      _tmpCol.copy(_colCoreCream).lerp(_colWarmGold, (coreNorm - 0.35) / 0.65);
    }
  } else if (roll < 0.87) {
    // B. Tightly Wound Multi-Ring Andromeda Spiral Disk + Warm Amber/Sepia Dust Lanes + Blue-Violet Outer Rim
    // 2 primary grand tightly-wound spiral arms with wide overlapping star clouds (no empty cartoon pinwheel gaps!)
    const armIndex = rand() < 0.5 ? 0 : 1;
    const armBase = armIndex * Math.PI;
    const u = Math.pow(rand(), 0.72);
    const r = 1.25 + u * 9.35; // Sweeping 10.6-unit radius major axis

    // Tight logarithmic wind (~2.2 full wraps) mimicking M31's nested concentric ring-like arms
    const spiralTwist = 4.45 * Math.log(r + 0.55);

    // Determine whether this particle sits in a luminous star band, warm sepia dust lane, or outer blue-violet fringe
    const laneRoll = rand();
    const isDustLane = r > 1.7 && r < 7.2 && laneRoll < 0.28;

    let angularOffset: number;
    if (isDustLane) {
      // Concentrated dark rusty-amber / umber dust lane tucked right along the concave inner rim of each arm
      const tightGauss = (rand() + rand() - 1.0) * 0.26;
      angularOffset = -0.34 + tightGauss;
    } else {
      // Wide overlapping luminous star-cloud sheet filling the grand disk smoothly
      const wideGauss = (rand() + rand() + rand() - 1.5) * 0.92;
      angularOffset = wideGauss * (0.55 + u * 0.45);
    }

    // Gentle organic radial ripple so concentric lanes look authentically textured
    const theta = armBase + spiralTwist + angularOffset;
    const radJitter = (rand() - 0.5) * (0.28 + u * 0.55);
    const rr = Math.max(0.8, r + radJitter);

    gx = Math.cos(theta) * rr * 1.08;
    gz = Math.sin(theta) * rr * 0.94;
    const diskThick = isDustLane
      ? 0.08 + u * 0.08
      : THREE.MathUtils.lerp(0.46, 0.14, u);
    gy = (rand() + rand() - 1.0) * diskThick;

    if (isDustLane) {
      // Contrasting warm burnt-umber & bronze dust lanes (signature Andromeda contrast!)
      _tmpCol.copy(_colDustUmber).lerp(_colDustAmber, rand() * 0.85);
    } else if (u < 0.34) {
      // Misty golden-ivory inner disk transitioning smoothly out of core bulge
      const tInner = u / 0.34;
      _tmpCol.copy(_colCoreCream).lerp(_colWarmGold, tInner * 0.78);
      if (rand() < 0.22) {
        _tmpCol.lerp(_colDustAmber, 0.35);
      }
    } else if (u < 0.64) {
      // Mid-disk blend of warm cream star-clouds, amber dust edges & emerging lavender-blue OB associations
      const tMid = (u - 0.34) / 0.3;
      const pick = rand();
      if (pick < 0.48) {
        _tmpCol.copy(_colWarmGold).lerp(_colOuterIceBlue, tMid * 0.75);
      } else if (pick < 0.8) {
        _tmpCol.copy(_colOuterPeriwinkle).lerp(_colOuterViolet, rand() * 0.6);
      } else {
        _tmpCol.copy(_colCoreCream).lerp(_colDustAmber, 0.42);
      }
    } else {
      // Outer sweeping Andromeda spiral rim: luminous sapphire-periwinkle, cool violet & delicate pink H-II knots
      const pick = rand();
      if (pick < 0.48) {
        _tmpCol.copy(_colOuterPeriwinkle).lerp(_colOuterIceBlue, rand() * 0.7);
      } else if (pick < 0.78) {
        _tmpCol.copy(_colOuterViolet).lerp(_colOuterPeriwinkle, rand() * 0.55);
      } else if (pick < 0.92) {
        _tmpCol.copy(_colStarWhite).lerp(_colOuterIceBlue, 0.5);
      } else {
        _tmpCol.copy(_colNebulaPink).lerp(_colOuterViolet, 0.35);
      }
    }
  } else if (roll < 0.892) {
    // C. Satellite Dwarf Galaxy M32 (bright compact pearlescent orb on upper-left edge of M31)
    const r = Math.pow(rand(), 1.9) * 0.78;
    const phi = Math.acos(1 - 2 * rand());
    const theta = rand() * Math.PI * 2;
    // Offset cleanly above/behind upper rim in tilted galactic frame
    gx = -2.35 + Math.sin(phi) * Math.cos(theta) * r * 1.1;
    gy = 0.78 + Math.cos(phi) * r * 0.72;
    gz = -4.25 + Math.sin(phi) * Math.sin(theta) * r * 0.95;

    const cNorm = Math.min(1, r / 0.75);
    _tmpCol.copy(_colNucleusWhite).lerp(_colCompanionBlue, cNorm * 0.72);
  } else if (roll < 0.922) {
    // D. Satellite Dwarf Galaxy M110 (graceful soft bluish-lavender oval below Andromeda)
    const r = Math.pow(rand(), 1.65) * 1.42;
    const phi = Math.acos(1 - 2 * rand());
    const theta = rand() * Math.PI * 2;
    // Elongated oblique oval floating below the galactic disk
    const lx = Math.sin(phi) * Math.cos(theta) * r * 0.56;
    const ly = Math.cos(phi) * r * 1.05;
    const lz = Math.sin(phi) * Math.sin(theta) * r * 0.52;
    // Tilt M110 slightly diagonally like in the photograph
    const tilt = 0.42;
    gx = -0.55 + (lx * Math.cos(tilt) - ly * Math.sin(tilt));
    gy = -3.35 + (lx * Math.sin(tilt) + ly * Math.cos(tilt));
    gz = 2.15 + lz;

    const cNorm = Math.min(1, r / 1.35);
    _tmpCol.copy(_colOuterIceBlue).lerp(_colOuterViolet, cNorm * 0.65);
    if (cNorm < 0.25) {
      _tmpCol.lerp(_colNucleusWhite, 0.75);
    }
  } else {
    // E. Deep Surrounding Field Stars & Halo Globular Clusters
    const phi = Math.acos(1 - 2 * rand());
    const theta = rand() * Math.PI * 2;
    const r = 4.2 + Math.pow(rand(), 0.68) * 11.5;
    gx = Math.sin(phi) * Math.cos(theta) * r * 1.25;
    gy = Math.cos(phi) * r * 0.62;
    gz = Math.sin(phi) * Math.sin(theta) * r;

    const starRoll = rand();
    if (starRoll < 0.45) {
      _tmpCol.copy(_colStarWhite);
    } else if (starRoll < 0.75) {
      _tmpCol.copy(_colOuterIceBlue);
    } else {
      _tmpCol.copy(_colCoreCream);
    }
  }

  return {
    gx,
    gy,
    gz,
    gr: _tmpCol.r,
    gg: _tmpCol.g,
    gb: _tmpCol.b,
    bx,
    by,
    bz,
  };
}

/**
 * Shared GLSL snippet that transforms any ASCII point through:
 * 1. Gravitational implosion anticipation (0.0 -> 0.62s) — ~30% slower & grander
 * 2. Slow-motion Supernova / Big Bang explosive shockwave (0.62 -> 3.05s) — ~30% slower
 * 3. Majestic swirling condensation into tilted Andromeda (M31 + M32 + M110) (3.05 -> 7.45s)
 * 4. Serene continuous differential cosmic rotation (7.45s+)
 * 5. Smooth reverse reassembly back to the intact Christmas tree when uReassemble blends 0 -> 1
 */
export const SUPERNOVA_GALAXY_GLSL = /* glsl */ `
vec4 applySupernovaGalaxy(
  vec3 treePos,
  vec3 blastVel,
  vec3 galaxyLocal,
  vec3 baseCol,
  vec3 galaxyCol,
  float phase,
  float supernovaTime,
  float reassembleBlend,
  float elapsed,
  out vec3 outColor,
  out float outGlowBoost,
  out float outSizeMul
) {
  outColor = baseCol;
  outGlowBoost = 1.0;
  outSizeMul = 1.0;

  if (supernovaTime <= 0.0001) {
    return vec4(treePos, 0.0);
  }

  vec3 center = vec3(0.0, 4.55, 0.0);
  float t = supernovaTime;

  // Keep companion galaxies M110 (y < -1.8) & distant field stars rotating very gently as a unified cosmic system,
  // while the main M31 disk exhibits serene differential galactic rotation
  float gRad = length(galaxyLocal.xz);
  bool isCompanionOrHalo = (galaxyLocal.y < -1.85) || (gRad > 11.4);
  float spinRate = isCompanionOrHalo
    ? 0.028
    : (0.048 + 0.045 / (1.0 + gRad * 0.42));
  float spinAngle = elapsed * spinRate + smoothstep(2.6, 7.6, t) * 0.85;
  float cs = cos(spinAngle);
  float sn = sin(spinAngle);
  vec3 spun = vec3(
    galaxyLocal.x * cs - galaxyLocal.z * sn,
    galaxyLocal.y,
    galaxyLocal.x * sn + galaxyLocal.z * cs
  );

  // Apply sweeping Andromeda oblique tilt
  float tx = ${GALAXY_TILT_X.toFixed(4)};
  float tz = ${GALAXY_TILT_Z.toFixed(4)};
  float cx = cos(tx); float sx = sin(tx);
  vec3 tiltedX = vec3(spun.x, spun.y * cx - spun.z * sx, spun.y * sx + spun.z * cx);
  float cz = cos(tz); float sz = sin(tz);
  vec3 galaxyWorld = center + vec3(
    tiltedX.x * cz - tiltedX.y * sz,
    tiltedX.x * sz + tiltedX.y * cz,
    tiltedX.z
  );

  // Stage 1: Slower gravitational core pull (0.0 -> 0.62s)
  float collapseT = clamp(t / 0.62, 0.0, 1.0);
  float collapsePull = sin(collapseT * 3.14159) * 0.36;
  vec3 collapsedPos = mix(treePos, center, collapsePull);

  // Stage 2: Slower, grander Supernova / Big Bang expansion (starts at t = 0.62s)
  float blastAge = max(0.0, t - 0.62);
  float drag = 0.58;
  float expand = (1.0 - exp(-drag * blastAge)) / drag;
  vec3 turb = vec3(
    sin(blastAge * 1.9 + phase * 3.1),
    cos(blastAge * 1.6 + phase * 2.7),
    sin(blastAge * 1.8 - phase * 2.3)
  ) * min(1.0, blastAge * 0.7) * 0.52;
  vec3 blastPos = collapsedPos + blastVel * expand + turb;

  // Stage 3: Majestic swirling condensation into Andromeda (t = 3.05 -> 7.45s)
  float morphT = clamp((t - 3.05) / 4.4, 0.0, 1.0);
  float morphEase = morphT < 0.5
    ? 8.0 * morphT * morphT * morphT * morphT
    : 1.0 - pow(-2.0 * morphT + 2.0, 4.0) / 2.0;

  // Sweeping cosmic vortex curve as exploded ASCII embers settle into spiral arms
  float arcEnv = sin(morphT * 3.14159);
  float swirlA = morphT * 2.75 + phase;
  vec3 vortexOffset = vec3(cos(swirlA), 0.28 * sin(swirlA * 1.5), sin(swirlA)) * arcEnv * 1.55;

  vec3 activePos = mix(blastPos, galaxyWorld, morphEase) + vortexOffset;

  // Flash & Color choreography:
  // Grand golden-white supernova shock flash cooling smoothly into Andromeda's pearlescent core, sepia dust & blue-violet rim
  float flashPeak = exp(-pow((t - 0.76) / 0.52, 2.0));
  float plasmaGlow = exp(-max(0.0, t - 0.62) * 0.52) * smoothstep(0.46, 0.76, t);
  vec3 supernovaHot = mix(vec3(1.0, 0.88, 0.64), vec3(0.72, 0.88, 1.0), 0.32 + 0.32 * sin(phase * 2.0));

  // Delicate star twinkle + radiant pearlescent M31 core boost (without washing out sepia dust lanes)
  float starTwinkle = 0.76 + 0.24 * sin(elapsed * 2.6 + phase * 4.3);
  float coreDist = length(galaxyLocal * vec3(0.85, 1.8, 1.05));
  float coreBoost = exp(-coreDist * 0.88) * 0.72;
  float luminance = dot(galaxyCol, vec3(0.299, 0.587, 0.114));
  // Preserve rich dark sepia dust lanes while letting bright stars & ivory core shimmer
  float dustPreservation = smoothstep(0.22, 0.48, luminance);
  vec3 finalGalaxyCol = galaxyCol * mix(0.82, (1.06 + coreBoost) * starTwinkle, dustPreservation);

  vec3 blendedCol = mix(baseCol, supernovaHot * 1.4, clamp(plasmaGlow * 0.88 + flashPeak * 0.72, 0.0, 1.0));
  blendedCol = mix(blendedCol, finalGalaxyCol, morphEase);

  // Smooth reverse reassembly back to the intact Christmas tree on Reset
  if (reassembleBlend > 0.0001) {
    float rEase = reassembleBlend * reassembleBlend * (3.0 - 2.0 * reassembleBlend);
    activePos = mix(activePos, treePos, rEase);
    blendedCol = mix(blendedCol, baseCol, rEase);
    flashPeak *= (1.0 - rEase);
    morphEase *= (1.0 - rEase);
  }

  outColor = blendedCol;
  outGlowBoost = mix(1.0, mix(0.86, 1.18 + coreBoost * 0.35, dustPreservation), morphEase) + flashPeak * 1.25;
  // Refine ASCII characters into fine, crisp high-resolution cosmic stardust when formed into Andromeda
  float targetStarSize = mix(0.56, 0.44, clamp(gRad / 9.5, 0.0, 1.0));
  // Subtle occasional brighter pinpoint field stars
  if (fract(phase * 13.7) > 0.94) {
    targetStarSize *= 1.38;
  }
  outSizeMul = mix(1.0, targetStarSize, morphEase) + flashPeak * 0.52;

  return vec4(activePos, morphEase);
}
`;
