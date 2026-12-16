import * as THREE from 'three';
import { ATLAS_COLS, ATLAS_ROWS, GLYPH_RANGES } from './asciiAtlas';
import { getSnowGroundHeight } from './snowTerrain';
import {
  computeSupernovaAndGalaxySample,
  SUPERNOVA_GALAXY_GLSL,
} from './galaxyMath';

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface GiftSpec {
  x: number;
  yOffset: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  boxColor: string;
  ribbonColor: string;
  bowColor: string;
}

export interface AsciiTreeSystem {
  group: THREE.Group;
  material: THREE.ShaderMaterial;
  dispose: () => void;
}

export function buildAsciiTree(
  atlasTexture: THREE.Texture,
  pixelRatio: number
): AsciiTreeSystem {
  const rand = createRng(20261225);
  const group = new THREE.Group();

  const positions: number[] = [];
  const colors: number[] = [];
  const sizes: number[] = [];
  const glyphs: number[] = [];
  const phases: number[] = [];
  const categories: number[] = [];
  const blastVels: number[] = [];
  const galaxyPositions: number[] = [];
  const galaxyColors: number[] = [];

  const tmpColor = new THREE.Color();

  const pushPoint = (
    x: number,
    y: number,
    z: number,
    colorHex: string,
    size: number,
    glyphIndex: number,
    phase: number,
    category: number,
    brightnessJitter = 0.0
  ) => {
    positions.push(x, y, z);
    tmpColor.set(colorHex);
    if (brightnessJitter !== 0) {
      tmpColor.offsetHSL(0, 0, brightnessJitter);
    }
    colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    sizes.push(size);
    glyphs.push(glyphIndex);
    phases.push(phase);
    categories.push(category);

    const gSample = computeSupernovaAndGalaxySample(x, y, z, rand, false);
    blastVels.push(gSample.bx, gSample.by, gSample.bz);
    galaxyPositions.push(gSample.gx, gSample.gy, gSample.gz);
    galaxyColors.push(gSample.gr, gSample.gg, gSample.gb);
  };

  // =========================================================================
  // 1. PURE-ASCII WOODEN STUMP (16 diverse bark glyphs, steady natural wood)
  // =========================================================================
  const stumpHeight = 1.5;
  const barkOuterPalette = ['#633c20', '#7d4d2a', '#4f2f17', '#925e36', '#422511'];
  const barkInnerPalette = ['#2d180a', '#3b200e', '#241207'];

  const stumpOuterCount = 2400;
  for (let i = 0; i < stumpOuterCount; i++) {
    const t = rand();
    const y = t * stumpHeight;
    const angle = rand() * Math.PI * 2;
    const rootFlare = Math.pow(1 - t, 2.5) * 0.28;
    const barkRipple = Math.sin(angle * 7.0 + y * 2.4) * 0.032;
    const baseR = THREE.MathUtils.lerp(0.49, 0.4, t) + rootFlare + barkRipple;
    const r = baseR * (0.93 + rand() * 0.1);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const groundY = getSnowGroundHeight(x, z);

    const grainBand = Math.sin(angle * 13.0 + y * 1.5) * 0.035;
    const color = barkOuterPalette[Math.floor(rand() * barkOuterPalette.length)];
    const glyph = GLYPH_RANGES.stump.start + Math.floor(rand() * GLYPH_RANGES.stump.count);
    const size = 0.23 + rand() * 0.08;
    pushPoint(x, groundY + y + 0.02, z, color, size, glyph, rand() * Math.PI * 2, 4.0, grainBand);
  }

  const stumpInnerCount = 720;
  for (let i = 0; i < stumpInnerCount; i++) {
    const t = rand();
    const y = t * stumpHeight;
    const angle = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * THREE.MathUtils.lerp(0.42, 0.32, t);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const groundY = getSnowGroundHeight(x, z);
    const color = barkInnerPalette[Math.floor(rand() * barkInnerPalette.length)];
    const glyph = GLYPH_RANGES.stump.start + Math.floor(rand() * 8);
    pushPoint(x, groundY + y + 0.02, z, color, 0.25, glyph, rand() * Math.PI * 2, 4.0);
  }

  // =========================================================================
  // 2. PURE-ASCII DEEP INK-GREEN PINE CANOPY (32 diverse botanical ASCII glyphs)
  // =========================================================================
  const treeMinY = 1.15;
  const treeMaxY = 8.22;
  const treeSpan = treeMaxY - treeMinY;

  const getTreeOuterRadius = (hNorm: number, angle: number): number => {
    const baseCone = 2.95 * Math.pow(Math.max(0, 1 - hNorm), 0.9);
    const tierFloat = hNorm * 8.0;
    const tierFrac = tierFloat - Math.floor(tierFloat);
    const tierIndex = Math.floor(tierFloat);
    const tierFlare = (1.0 - Math.pow(tierFrac, 0.72)) * 0.42 * (1.0 - hNorm * 0.65);
    const lobes = Math.max(5, Math.round(11 - tierIndex * 0.7));
    const branchWave = 0.5 + 0.5 * Math.cos(angle * lobes + tierIndex * 1.15);
    const boughReach = branchWave * 0.34 * (1.0 - hNorm * 0.62);
    return Math.max(0.06, baseCone + tierFlare + boughReach);
  };

  const coreShadowPine = ['#032116', '#042a1c', '#053322'];
  const deepPinePalette = ['#053725', '#07462f', '#0a573a', '#0d6846'];
  const midPinePalette = ['#0e6b47', '#137f55', '#178e5f', '#1c9a68'];
  const frostTipPalette = ['#23966b', '#36a882', '#55b398', '#78bfb3'];

  const foliageCount = 19800;
  for (let i = 0; i < foliageCount; i++) {
    const u = rand();
    const hNorm = 1.0 - Math.pow(u, 0.58);
    const angle = rand() * Math.PI * 2;
    const outerR = getTreeOuterRadius(hNorm, angle);

    const shellBias = Math.pow(rand(), 0.44);
    const r = outerR * (0.16 + 0.84 * shellBias);

    const droop = Math.pow(shellBias, 1.8) * 0.24 * (1.0 - hNorm * 0.5);
    const y = treeMinY + hNorm * treeSpan - droop + (rand() - 0.5) * 0.08;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    let colorHex: string;
    let glyph: number;
    let size: number;

    if (shellBias < 0.36) {
      colorHex = coreShadowPine[Math.floor(rand() * coreShadowPine.length)];
      // Dense core glyphs (@ # % & W M Y V A T)
      const corePool = [0, 1, 2, 3, 15, 16, 17, 18, 19, 20];
      glyph = corePool[Math.floor(rand() * corePool.length)];
      size = 0.28 + rand() * 0.1;
    } else if (shellBias > 0.92 && rand() > 0.45) {
      colorHex = frostTipPalette[Math.floor(rand() * frostTipPalette.length)];
      // Fine delicate needle tips (* + ^ ~ : ; / \ v y x k t f r i l , ')
      glyph = 4 + Math.floor(rand() * 28);
      size = 0.21 + rand() * 0.08;
    } else if (shellBias > 0.64) {
      colorHex = midPinePalette[Math.floor(rand() * midPinePalette.length)];
      glyph = GLYPH_RANGES.foliage.start + Math.floor(rand() * GLYPH_RANGES.foliage.count);
      size = 0.24 + rand() * 0.1;
    } else {
      colorHex = deepPinePalette[Math.floor(rand() * deepPinePalette.length)];
      glyph = GLYPH_RANGES.foliage.start + Math.floor(rand() * 24);
      size = 0.26 + rand() * 0.1;
    }

    pushPoint(
      x,
      Math.max(0.85, y),
      z,
      colorHex,
      size,
      glyph,
      rand() * Math.PI * 2,
      0.0,
      (rand() - 0.5) * 0.025
    );
  }

  // =========================================================================
  // 3. SPIRALING MULTI-COLOR GARLANDS (24 diverse ornate ribbon glyphs)
  // =========================================================================
  const garlandConfigs = [
    {
      turns: 4.8,
      angleOffset: 0.0,
      count: 1350,
      colors: ['#f6ca4f', '#e5ae2d', '#ffe694', '#d99b26'],
      rOffset: 0.12,
      ribbonWidth: 0.1,
    },
    {
      turns: 4.5,
      angleOffset: (Math.PI * 2) / 3,
      count: 1250,
      colors: ['#c4e4ff', '#98ccf8', '#e8f5ff', '#7fbdf2'],
      rOffset: 0.14,
      ribbonWidth: 0.095,
    },
    {
      turns: 4.2,
      angleOffset: (Math.PI * 4) / 3,
      count: 1200,
      colors: ['#f0627e', '#4bb8f0', '#f0b93c', '#b77ef0', '#e64968'],
      rOffset: 0.16,
      ribbonWidth: 0.095,
    },
  ];

  for (const cfg of garlandConfigs) {
    for (let i = 0; i < cfg.count; i++) {
      const t = i / cfg.count;
      const hNorm = 0.04 + t * 0.91;
      const angle = cfg.angleOffset + t * Math.PI * 2 * cfg.turns;
      const outerR = getTreeOuterRadius(hNorm, angle) + cfg.rOffset;
      const swag = Math.sin(angle * 3.0) * 0.075 * (1.0 - hNorm * 0.5);
      const spreadY = (rand() - 0.5) * cfg.ribbonWidth;
      const spreadR = (rand() - 0.5) * 0.045;

      const r = outerR + spreadR;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const y = treeMinY + hNorm * treeSpan + swag + spreadY;

      const colorIndex = Math.floor(((t * 14 + rand() * 0.4) % 1) * cfg.colors.length);
      const colorHex = cfg.colors[Math.abs(colorIndex) % cfg.colors.length];
      const glyph =
        GLYPH_RANGES.garland.start + Math.floor(rand() * GLYPH_RANGES.garland.count);
      const size = 0.25 + rand() * 0.09;

      pushPoint(x, y, z, colorHex, size, glyph, t * 24.0, 1.0);
    }
  }

  // =========================================================================
  // 4. GLOWING ORNAMENT BULBS & MINI STARS (16 bulb glyphs + 16 star glyphs)
  // =========================================================================
  const bulbPalette = [
    '#fae055',
    '#f55674',
    '#4dc2ff',
    '#e4f2ff',
    '#44dca4',
    '#be86f7',
    '#f79c3b',
  ];

  const bulbCount = 560;
  for (let i = 0; i < bulbCount; i++) {
    const hNorm = 0.05 + Math.pow(rand(), 0.72) * 0.9;
    const angle = rand() * Math.PI * 2;
    const outerR = getTreeOuterRadius(hNorm, angle) + 0.1 + rand() * 0.07;
    const y = treeMinY + hNorm * treeSpan - 0.05;
    const x = Math.cos(angle) * outerR;
    const z = Math.sin(angle) * outerR;

    const colorHex = bulbPalette[Math.floor(rand() * bulbPalette.length)];
    const glyph = GLYPH_RANGES.bulb.start + Math.floor(rand() * GLYPH_RANGES.bulb.count);
    const size = 0.34 + rand() * 0.12;

    pushPoint(x, y, z, colorHex, size, glyph, rand() * Math.PI * 2, 2.0);
  }

  const miniStarPalette = ['#fce079', '#bee4ff', '#e8f4ff', '#8ecbff', '#f5be52', '#f7889b'];
  const miniStarCount = 460;
  for (let i = 0; i < miniStarCount; i++) {
    const hNorm = 0.06 + rand() * 0.92;
    const angle = rand() * Math.PI * 2;
    const outerR = getTreeOuterRadius(hNorm, angle) + 0.2 + rand() * 0.44;
    const y = treeMinY + hNorm * treeSpan + (rand() - 0.5) * 0.25;
    const x = Math.cos(angle) * outerR;
    const z = Math.sin(angle) * outerR;

    const colorHex = miniStarPalette[Math.floor(rand() * miniStarPalette.length)];
    const glyph = GLYPH_RANGES.star.start + Math.floor(rand() * GLYPH_RANGES.star.count);
    const size = 0.28 + rand() * 0.13;

    pushPoint(x, y, z, colorHex, size, glyph, rand() * Math.PI * 2, 3.0);
  }

  // =========================================================================
  // 5. ULTRA-DENSE, OPAQUE-LOOKING PURE-ASCII MESSILY PILED GIFT BOXES
  // Dual-layer staggered high-ink ASCII surface (outer + immediate recessed dark backing)
  // + dense 12-edge outlines + crisp cross-ribbons + lush 3D ASCII bows
  // =========================================================================
  const giftSpecs: GiftSpec[] = [
    { x: 1.55, yOffset: 0.0, z: 1.24, w: 1.12, h: 0.76, d: 0.92, rotX: 0, rotY: 0.42, rotZ: 0, boxColor: '#b41f32', ribbonColor: '#ebc24d', bowColor: '#fae084' },
    { x: 1.72, yOffset: 0.76, z: 1.08, w: 0.56, h: 0.46, d: 0.58, rotX: 0.02, rotY: -0.58, rotZ: -0.04, boxColor: '#a6bdd4', ribbonColor: '#c92235', bowColor: '#eb5466' },
    { x: 2.38, yOffset: 0.14, z: 1.52, w: 0.68, h: 0.28, d: 0.72, rotX: 0.12, rotY: 0.95, rotZ: 0.36, boxColor: '#217870', ribbonColor: '#ecc862', bowColor: '#f7de8c' },
    { x: 2.86, yOffset: 0.0, z: 0.55, w: 0.48, h: 0.44, d: 0.48, rotX: 0, rotY: -0.82, rotZ: 0, boxColor: '#8736b5', ribbonColor: '#c4e0f5', bowColor: '#e2f1fc' },

    { x: -1.32, yOffset: 0.0, z: 1.38, w: 0.92, h: 0.94, d: 0.88, rotX: 0, rotY: -0.64, rotZ: 0, boxColor: '#2056b8', ribbonColor: '#c8e2f8', bowColor: '#e6f3ff' },
    { x: -1.16, yOffset: 0.94, z: 1.22, w: 0.52, h: 0.38, d: 0.54, rotX: 0, rotY: 0.54, rotZ: 0, boxColor: '#c4781c', ribbonColor: '#efe1b4', bowColor: '#fcf2d4' },
    { x: -2.26, yOffset: 0.0, z: 1.76, w: 1.04, h: 0.42, d: 0.74, rotX: 0, rotY: 0.24, rotZ: 0, boxColor: '#a8264a', ribbonColor: '#e6c256', bowColor: '#f7de86' },
    { x: -0.78, yOffset: 0.18, z: 0.88, w: 0.72, h: 0.26, d: 0.68, rotX: -0.34, rotY: 0.38, rotZ: -0.18, boxColor: '#127a60', ribbonColor: '#e8c45a', bowColor: '#fae08a' },

    { x: 0.28, yOffset: 0.0, z: 1.88, w: 1.18, h: 0.5, d: 0.72, rotX: 0, rotY: -0.18, rotZ: 0, boxColor: '#bdd4ea', ribbonColor: '#b4203a', bowColor: '#e04f68' },
    { x: -0.45, yOffset: 0.0, z: 2.48, w: 0.64, h: 0.42, d: 0.58, rotX: 0, rotY: 0.74, rotZ: 0, boxColor: '#c28522', ribbonColor: '#dae9f7', bowColor: '#eef6fc' },

    { x: 2.18, yOffset: 0.0, z: -0.68, w: 0.96, h: 0.68, d: 0.82, rotX: 0, rotY: 1.12, rotZ: 0, boxColor: '#15707d', ribbonColor: '#e2b444', bowColor: '#f5d472' },
    { x: 1.02, yOffset: 0.0, z: -1.68, w: 1.08, h: 0.88, d: 0.86, rotX: 0, rotY: -0.78, rotZ: 0, boxColor: '#7828a8', ribbonColor: '#c8dcef', bowColor: '#e4effa' },
    { x: 0.82, yOffset: 0.88, z: -1.52, w: 0.48, h: 0.42, d: 0.48, rotX: 0, rotY: 0.35, rotZ: 0, boxColor: '#b41f32', ribbonColor: '#eccb66', bowColor: '#fae28e' },

    { x: -1.35, yOffset: 0.0, z: -1.58, w: 1.14, h: 0.64, d: 0.94, rotX: 0, rotY: 0.66, rotZ: 0, boxColor: '#ad5a18', ribbonColor: '#dceaf6', bowColor: '#f0f6fc' },
    { x: -2.38, yOffset: 0.0, z: -0.34, w: 0.86, h: 0.84, d: 0.78, rotX: 0, rotY: -0.26, rotZ: 0, boxColor: '#15669e', ribbonColor: '#e2b84c', bowColor: '#f5d678' },
  ];

  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const localPt = new THREE.Vector3();

  for (const box of giftSpecs) {
    euler.set(box.rotX, box.rotY, box.rotZ, 'YXZ');
    quat.setFromEuler(euler);
    const groundY = getSnowGroundHeight(box.x, box.z);

    const cy = groundY + box.yOffset + box.h * 0.5;
    const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => {
      localPt.set(lx, ly - box.h * 0.5, lz).applyQuaternion(quat);
      return [box.x + localPt.x, Math.max(groundY + 0.02, cy + localPt.y), box.z + localPt.z];
    };

    const ribbonBand = 0.145;
    const faceStep = 0.044; // Balanced ASCII grid (~30% less dense than before — crisp, readable, non-transparent)
    const hw = box.w * 0.5;
    const hd = box.d * 0.5;
    const backingColor = new THREE.Color(box.boxColor).multiplyScalar(0.36).getStyle();

    const sampleFace = (
      uMin: number,
      uMax: number,
      vMin: number,
      vMax: number,
      mapper: (u: number, v: number, inset: number) => [number, number, number],
      isRibbon: (u: number, v: number) => boolean,
      faceShade: number
    ) => {
      const uSteps = Math.max(8, Math.round((uMax - uMin) / faceStep));
      const vSteps = Math.max(6, Math.round((vMax - vMin) / faceStep));
      const du = (uMax - uMin) / uSteps;
      const dv = (vMax - vMin) / vSteps;

      for (let iu = 0; iu <= uSteps; iu++) {
        for (let iv = 0; iv <= vSteps; iv++) {
          const u = uMin + du * iu;
          const v = vMin + dv * iv;
          const [lx, ly, lz] = mapper(u, v, 0.0);
          const [wx, wy, wz] = toWorld(lx, ly, lz);
          const onRibbon = isRibbon(u, v);
          const color = onRibbon ? box.ribbonColor : box.boxColor;
          // Diverse high-ink gift ASCII glyphs (# @ W M B 8 % & $ H + = X [ ] 0)
          const glyph = onRibbon
            ? GLYPH_RANGES.gift.start + 10 + ((iu + iv) % 6) // + = X [ ] 0
            : GLYPH_RANGES.gift.start + Math.floor(rand() * 10); // # @ W M B 8 % & $ H
          const size = onRibbon ? 0.22 : 0.205;
          pushPoint(
            wx,
            wy,
            wz,
            color,
            size,
            glyph,
            rand() * Math.PI * 2,
            onRibbon ? 6.0 : 5.0,
            onRibbon ? 0.05 : faceShade + (rand() - 0.5) * 0.01
          );

          // Light staggered recessed dark-ink ASCII backing layer (every 3rd cell)
          // Prevents transparent look without overcrowding the outer characters
          if (iu < uSteps && iv < vSteps && (iu + iv) % 3 === 0) {
            const bu = u + du * 0.5;
            const bv = v + dv * 0.5;
            const [blx, bly, blz] = mapper(bu, bv, 0.025);
            const [bwx, bwy, bwz] = toWorld(blx, bly, blz);
            const backGlyph = GLYPH_RANGES.gift.start + Math.floor(rand() * 6); // # @ W M B 8
            pushPoint(bwx, bwy, bwz, backingColor, 0.225, backGlyph, rand() * Math.PI * 2, 5.0, faceShade * 0.5);
          }
        }
      }
    };

    // Sample all 6 faces with clear directional light/shadow separation
    sampleFace(
      -hw, hw, -hd, hd,
      (u, v, inset) => [u, box.h - inset, v],
      (u, v) => Math.abs(u) < ribbonBand * 0.55 || Math.abs(v) < ribbonBand * 0.55,
      0.07
    );
    sampleFace(
      -hw, hw, -hd, hd,
      (u, v, inset) => [u, inset, v],
      (u, v) => Math.abs(u) < ribbonBand * 0.55 || Math.abs(v) < ribbonBand * 0.55,
      -0.09
    );
    sampleFace(
      -hw, hw, 0, box.h,
      (u, v, inset) => [u, v, hd - inset],
      (u) => Math.abs(u) < ribbonBand * 0.55,
      0.02
    );
    sampleFace(
      -hw, hw, 0, box.h,
      (u, v, inset) => [u, v, -hd + inset],
      (u) => Math.abs(u) < ribbonBand * 0.55,
      -0.06
    );
    sampleFace(
      -hd, hd, 0, box.h,
      (u, v, inset) => [hw - inset, v, u],
      (u) => Math.abs(u) < ribbonBand * 0.55,
      -0.015
    );
    sampleFace(
      -hd, hd, 0, box.h,
      (u, v, inset) => [-hw + inset, v, u],
      (u) => Math.abs(u) < ribbonBand * 0.55,
      -0.07
    );

    // Crisp bright ASCII edge outlines along all 12 box edges
    const edgeColor = new THREE.Color(box.boxColor).offsetHSL(0, -0.04, 0.16).getStyle();
    const sampleEdge = (
      x0: number, y0: number, z0: number,
      x1: number, y1: number, z1: number
    ) => {
      const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
      const steps = Math.max(8, Math.round(len / 0.045));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const [wx, wy, wz] = toWorld(
          x0 + (x1 - x0) * t,
          y0 + (y1 - y0) * t,
          z0 + (z1 - z0) * t
        );
        const glyph = s === 0 || s === steps ? 114 : 117 + (s % 2); // '+' corners, '[ ]' edges
        pushPoint(wx, wy, wz, edgeColor, 0.205, glyph, rand() * Math.PI * 2, 5.0, 0.03);
      }
    };

    sampleEdge(-hw, box.h, -hd, hw, box.h, -hd);
    sampleEdge(hw, box.h, -hd, hw, box.h, hd);
    sampleEdge(hw, box.h, hd, -hw, box.h, hd);
    sampleEdge(-hw, box.h, hd, -hw, box.h, -hd);
    sampleEdge(-hw, 0, -hd, hw, 0, -hd);
    sampleEdge(hw, 0, -hd, hw, 0, hd);
    sampleEdge(hw, 0, hd, -hw, 0, hd);
    sampleEdge(-hw, 0, hd, -hw, 0, -hd);
    sampleEdge(-hw, 0, -hd, -hw, box.h, -hd);
    sampleEdge(hw, 0, -hd, hw, box.h, -hd);
    sampleEdge(hw, 0, hd, hw, box.h, hd);
    sampleEdge(-hw, 0, hd, -hw, box.h, hd);

    // 3D Pure-ASCII Bow perched atop each gift box
    const bowLoopCount = 68;
    for (let b = 0; b < bowLoopCount; b++) {
      const a = (b / bowLoopCount) * Math.PI * 2;
      const petal = Math.abs(Math.sin(a * 2.0));
      const br = 0.035 + petal * Math.min(box.w, box.d) * 0.27;
      const lx = Math.cos(a) * br;
      const lz = Math.sin(a) * br;
      const ly = box.h + 0.035 + Math.sin(petal * Math.PI) * 0.145;
      const [wx, wy, wz] = toWorld(lx, ly, lz);
      const glyph = GLYPH_RANGES.star.start + (b % 8);
      pushPoint(wx, wy, wz, box.bowColor, 0.215, glyph, rand() * Math.PI * 2, 6.0);
    }
  }

  // =========================================================================
  // 6. UNIFIED ASCII SHADER WITH SUPERNOVA -> ROTATING GALAXY MORPH
  // =========================================================================
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  geometry.setAttribute('aGlyph', new THREE.Float32BufferAttribute(glyphs, 1));
  geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  geometry.setAttribute('aCategory', new THREE.Float32BufferAttribute(categories, 1));
  geometry.setAttribute('aBlastVel', new THREE.Float32BufferAttribute(blastVels, 3));
  geometry.setAttribute('aGalaxyPos', new THREE.Float32BufferAttribute(galaxyPositions, 3));
  geometry.setAttribute('aGalaxyColor', new THREE.Float32BufferAttribute(galaxyColors, 3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: atlasTexture },
      uAtlasGrid: { value: new THREE.Vector2(ATLAS_COLS, ATLAS_ROWS) },
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uThemeMode: { value: 0 },
      uShimmerColorA: { value: new THREE.Color('#7dd3fc') },
      uShimmerColorB: { value: new THREE.Color('#34d399') },
      uShimmerSpeed: { value: 1.0 },
      uReducedMotion: { value: 0.0 },
      uSupernovaTime: { value: 0.0 },
      uReassemble: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aGlyph;
      attribute float aPhase;
      attribute float aCategory;
      attribute vec3 aBlastVel;
      attribute vec3 aGalaxyPos;
      attribute vec3 aGalaxyColor;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uThemeMode;
      uniform vec3 uShimmerColorA;
      uniform vec3 uShimmerColorB;
      uniform float uShimmerSpeed;
      uniform float uReducedMotion;
      uniform float uSupernovaTime;
      uniform float uReassemble;

      varying vec3 vColor;
      varying float vGlyph;
      varying float vGlow;
      varying float vDepthFade;

      vec3 hueShift(vec3 col, float angle) {
        const vec3 k = vec3(0.57735, 0.57735, 0.57735);
        float cosA = cos(angle);
        return col * cosA + cross(k, col) * sin(angle) + k * dot(k, col) * (1.0 - cosA);
      }

      ${SUPERNOVA_GALAXY_GLSL}

      void main() {
        vec3 pos = position;
        float t = uTime * uShimmerSpeed * mix(1.0, 0.25, uReducedMotion);
        float angle = atan(pos.z, pos.x);
        float radius = length(pos.xz);
        float hNorm = clamp((pos.y - 1.0) / 7.5, 0.0, 1.0);

        // Gentle Nordic breeze sway when in Christmas tree form
        if (uSupernovaTime <= 0.01) {
          if (aCategory < 0.5 || (aCategory > 2.5 && aCategory < 3.5)) {
            float swayAmt = (0.012 + hNorm * 0.028) * mix(1.0, 0.2, uReducedMotion);
            pos.x += sin(t * 1.1 + pos.y * 0.9 + aPhase) * swayAmt;
            pos.z += cos(t * 0.9 + pos.y * 0.8 + aPhase) * swayAmt;
          }
          if (aCategory > 2.5 && aCategory < 3.5) {
            pos.y += sin(t * 1.8 + aPhase) * 0.05 * mix(1.0, 0.2, uReducedMotion);
          }
        }

        // Flowing shimmer waves — decorations ONLY (foliage & wooden stump remain steady)
        float waveA = 0.0;
        float waveB = 0.0;
        if (uThemeMode < 0.5) {
          waveA = pow(0.5 + 0.5 * sin(pos.y * 1.45 - t * 2.4 + angle * 2.0), 4.0);
          waveB = pow(0.5 + 0.5 * sin(pos.y * 0.95 + t * 1.6 - angle * 3.0), 4.0);
        } else if (uThemeMode < 1.5) {
          waveA = pow(0.5 + 0.5 * sin(pos.y * 1.8 - t * 2.7 + angle * 3.0), 4.0);
          waveB = pow(0.5 + 0.5 * sin(pos.y * 2.2 - t * 1.9 + radius * 1.5), 4.0);
        } else if (uThemeMode < 2.5) {
          waveA = pow(0.5 + 0.5 * sin(pos.y * 1.5 - t * 2.5 + angle * 2.0), 3.5);
          waveB = pow(0.5 + 0.5 * cos(pos.y * 1.1 - t * 1.8 - angle * 2.0), 3.5);
        } else {
          waveA = pow(0.5 + 0.5 * sin(pos.y * 0.85 - t * 1.7), 3.5);
          waveB = pow(0.5 + 0.5 * sin(radius * 2.2 - t * 1.4), 4.0);
        }

        vec3 shimmerTint = mix(uShimmerColorA, uShimmerColorB, clamp(hNorm + 0.25 * sin(angle + t), 0.0, 1.0));
        if (uThemeMode > 1.5 && uThemeMode < 2.5) {
          shimmerTint = hueShift(shimmerTint, pos.y * 0.55 + t * 0.7);
        }

        vec3 baseCol = aColor;
        float sizeScale = 1.0;
        float glow = 0.88;

        if (aCategory < 0.5) {
          float rimLift = smoothstep(0.35, 1.0, radius / max(0.3, 2.8 * (1.0 - hNorm * 0.82))) * 0.12;
          baseCol += vec3(0.03, 0.08, 0.11) * rimLift;
          glow = 0.88;
        } else if (aCategory < 1.5) {
          float travelSpark = pow(0.5 + 0.5 * sin(aPhase * 1.6 - t * 4.2), 5.0);
          float sh = clamp(travelSpark * 0.65 + waveA * 0.45, 0.0, 1.0);
          vec3 highlight = mix(baseCol * 1.35, shimmerTint * 1.2, 0.42);
          baseCol = mix(baseCol, highlight, sh * 0.62);
          glow = 0.96 + travelSpark * 0.48 + waveA * 0.34;
          sizeScale = 1.02 + sh * 0.22;
        } else if (aCategory < 2.5) {
          float twinkle = 0.52 + 0.48 * sin(t * 3.0 + aPhase * 2.3);
          float flare = pow(twinkle, 2.8);
          vec3 litBulb = mix(baseCol * 1.28 + vec3(0.14), shimmerTint * 1.25, waveA * 0.32);
          baseCol = mix(baseCol, litBulb, 0.45 + flare * 0.45);
          glow = 1.08 + flare * 0.62 + waveA * 0.30;
          sizeScale = 1.0 + flare * 0.26;
        } else if (aCategory < 3.5) {
          float sparkle = pow(0.5 + 0.5 * sin(t * 4.2 + aPhase * 3.7), 3.2);
          baseCol = mix(baseCol, shimmerTint * 1.25, waveB * 0.45);
          glow = 0.95 + sparkle * 0.72 + waveB * 0.28;
          sizeScale = 0.92 + sparkle * 0.38;
        } else if (aCategory < 4.5) {
          glow = 0.88;
        } else if (aCategory < 5.5) {
          glow = 0.92;
        } else {
          float glint = pow(0.5 + 0.5 * sin(t * 2.6 + aPhase), 3.5);
          baseCol = mix(baseCol, shimmerTint * 1.15, waveA * 0.25);
          glow = 1.02 + glint * 0.36 + waveA * 0.22;
        }

        // Apply Supernova Big Bang -> Rotating Spiral Galaxy transformation
        vec3 cosmicCol;
        float cosmicGlow;
        float cosmicSize;
        vec4 morphRes = applySupernovaGalaxy(
          pos,
          aBlastVel,
          aGalaxyPos,
          baseCol,
          aGalaxyColor,
          aPhase,
          uSupernovaTime,
          uReassemble,
          uTime,
          cosmicCol,
          cosmicGlow,
          cosmicSize
        );

        pos = morphRes.xyz;
        float galaxyBlend = morphRes.w;
        vColor = cosmicCol;
        vGlow = mix(glow, 1.0, galaxyBlend) * cosmicGlow;
        vGlyph = aGlyph;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.2, -mvPosition.z);
        vDepthFade = clamp(1.0 - smoothstep(26.0, 52.0, dist), 0.18, 1.0);

        float pointSize = aSize * sizeScale * cosmicSize * uPixelRatio * (340.0 / dist);
        gl_PointSize = clamp(pointSize, 2.0, 52.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform vec2 uAtlasGrid;

      varying vec3 vColor;
      varying float vGlyph;
      varying float vGlow;
      varying float vDepthFade;

      void main() {
        float idx = floor(vGlyph + 0.5);
        float col = mod(idx, uAtlasGrid.x);
        float row = floor(idx / uAtlasGrid.x);

        vec2 localUv = clamp(gl_PointCoord, vec2(0.03), vec2(0.97));
        vec2 atlasUv = (vec2(col, row) + localUv) / uAtlasGrid;

        vec4 tex = texture2D(uAtlas, atlasUv);
        if (tex.a < 0.20) discard;

        vec3 finalRgb = vColor * vGlow * (0.82 + 0.26 * tex.rgb);
        float alpha = clamp(smoothstep(0.20, 0.50, tex.a) * vDepthFade, 0.0, 1.0);
        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
    depthTest: true,
    blending: THREE.NormalBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  group.add(points);

  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };

  return { group, material, dispose };
}
