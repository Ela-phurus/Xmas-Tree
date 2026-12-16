import * as THREE from 'three';
import { ATLAS_COLS, ATLAS_ROWS, GLYPH_RANGES } from './asciiAtlas';
import type { FireworkPhase } from '../types/scene';

type BurstShape = 'chrysanthemum' | 'ring' | 'willow' | 'star' | 'palm' | 'spiral';

interface TextTarget {
  nx: number;
  ny: number;
  nz: number;
  r: number;
  g: number;
  b: number;
}

interface FireworkBlueprint {
  launchDelay: number;
  ascentDuration: number;
  localStartX: number;
  localStartY: number;
  localApexX: number;
  localApexY: number;
  localApexZ: number;
  scale: number;
  shape: BurstShape;
  sparkCount: number;
  gravityMul: number;
  dragK: number;
  palette: string[];
}

interface FireworkRocket {
  launchDelay: number;
  ascentDuration: number;
  localStartX: number;
  localStartY: number;
  localApexX: number;
  localApexY: number;
  localApexZ: number;
  scale: number;
  shape: BurstShape;
  gravityMul: number;
  dragK: number;
  startWorld: THREE.Vector3;
  apexWorld: THREE.Vector3;
  palette: THREE.Color[];
  burstTriggered: boolean;
  startIndex: number;
  count: number;
}

export interface FireworksSystem {
  group: THREE.Group;
  trigger: (camera: THREE.PerspectiveCamera) => void;
  clear: () => void;
  update: (
    delta: number,
    elapsed: number,
    camera: THREE.PerspectiveCamera,
    onPhaseChange?: (phase: FireworkPhase) => void,
    onBurst?: (index: number) => void
  ) => void;
  getPhase: () => FireworkPhase;
  dispose: () => void;
}

// 14 lavish, staggered multi-size, multi-shape, multi-color fireworks (5,640 total sparks)
const FIREWORK_BLUEPRINTS: FireworkBlueprint[] = [
  {
    launchDelay: 0.0,
    ascentDuration: 0.56,
    localStartX: -0.40,
    localStartY: -0.48,
    localApexX: -0.37,
    localApexY: 0.18,
    localApexZ: -0.9,
    scale: 1.25,
    shape: 'chrysanthemum',
    sparkCount: 460,
    gravityMul: 1.0,
    dragK: 2.0,
    palette: ['#ffe066', '#fbbf24', '#fff7d6', '#ff9e44'],
  },
  {
    launchDelay: 0.24,
    ascentDuration: 0.48,
    localStartX: 0.36,
    localStartY: -0.46,
    localApexX: 0.34,
    localApexY: 0.28,
    localApexZ: 0.7,
    scale: 0.85,
    shape: 'star',
    sparkCount: 340,
    gravityMul: 0.62,
    dragK: 2.35,
    palette: ['#7dd3fc', '#e0f2fe', '#38bdf8', '#a5f3fc'],
  },
  {
    launchDelay: 0.46,
    ascentDuration: 0.62,
    localStartX: -0.06,
    localStartY: -0.50,
    localApexX: -0.09,
    localApexY: 0.35,
    localApexZ: -1.6,
    scale: 1.48,
    shape: 'willow',
    sparkCount: 520,
    gravityMul: 1.95,
    dragK: 1.72,
    palette: ['#fde68a', '#f59e0b', '#fffbeb', '#d97706'],
  },
  {
    launchDelay: 0.74,
    ascentDuration: 0.44,
    localStartX: 0.18,
    localStartY: -0.44,
    localApexX: 0.16,
    localApexY: 0.04,
    localApexZ: 1.2,
    scale: 0.68,
    shape: 'ring',
    sparkCount: 280,
    gravityMul: 0.58,
    dragK: 2.4,
    palette: ['#ff4d6d', '#fb7185', '#ffd6e0', '#fde047'],
  },
  {
    launchDelay: 0.96,
    ascentDuration: 0.58,
    localStartX: -0.44,
    localStartY: -0.42,
    localApexX: -0.43,
    localApexY: -0.04,
    localApexZ: 0.6,
    scale: 1.12,
    shape: 'palm',
    sparkCount: 380,
    gravityMul: 1.48,
    dragK: 1.88,
    palette: ['#34d399', '#a7f3d0', '#fde68a', '#6ee7b7'],
  },
  {
    launchDelay: 1.22,
    ascentDuration: 0.54,
    localStartX: 0.44,
    localStartY: -0.45,
    localApexX: 0.42,
    localApexY: 0.08,
    localApexZ: -1.1,
    scale: 1.32,
    shape: 'spiral',
    sparkCount: 440,
    gravityMul: 0.85,
    dragK: 2.1,
    palette: ['#c084fc', '#f472b6', '#67e8f9', '#f5d0fe'],
  },
  {
    launchDelay: 1.48,
    ascentDuration: 0.46,
    localStartX: -0.22,
    localStartY: -0.46,
    localApexX: -0.20,
    localApexY: 0.24,
    localApexZ: 1.0,
    scale: 0.76,
    shape: 'ring',
    sparkCount: 300,
    gravityMul: 0.62,
    dragK: 2.38,
    palette: ['#f8fafc', '#93c5fd', '#bae6fd', '#fde68a'],
  },
  {
    launchDelay: 1.72,
    ascentDuration: 0.60,
    localStartX: 0.24,
    localStartY: -0.49,
    localApexX: 0.27,
    localApexY: 0.31,
    localApexZ: -1.8,
    scale: 1.38,
    shape: 'chrysanthemum',
    sparkCount: 480,
    gravityMul: 1.05,
    dragK: 1.98,
    palette: ['#fb7185', '#f472b6', '#fcd34d', '#ffe4e6'],
  },
  {
    launchDelay: 1.98,
    ascentDuration: 0.45,
    localStartX: -0.29,
    localStartY: -0.42,
    localApexX: -0.31,
    localApexY: -0.09,
    localApexZ: 0.3,
    scale: 0.62,
    shape: 'star',
    sparkCount: 260,
    gravityMul: 0.68,
    dragK: 2.45,
    palette: ['#fb923c', '#fde047', '#fed7aa', '#ff6b6b'],
  },
  {
    launchDelay: 2.22,
    ascentDuration: 0.56,
    localStartX: 0.06,
    localStartY: -0.47,
    localApexX: 0.08,
    localApexY: 0.16,
    localApexZ: -0.4,
    scale: 1.18,
    shape: 'palm',
    sparkCount: 400,
    gravityMul: 1.42,
    dragK: 1.9,
    palette: ['#2dd4bf', '#67e8f9', '#f472b6', '#ecfeff'],
  },
  {
    launchDelay: 2.48,
    ascentDuration: 0.52,
    localStartX: -0.15,
    localStartY: -0.46,
    localApexX: -0.16,
    localApexY: 0.06,
    localApexZ: -1.4,
    scale: 0.94,
    shape: 'spiral',
    sparkCount: 360,
    gravityMul: 0.88,
    dragK: 2.15,
    palette: ['#818cf8', '#38bdf8', '#fde68a', '#e0e7ff'],
  },
  {
    launchDelay: 2.74,
    ascentDuration: 0.58,
    localStartX: 0.33,
    localStartY: -0.43,
    localApexX: 0.36,
    localApexY: -0.06,
    localApexZ: 0.9,
    scale: 1.05,
    shape: 'willow',
    sparkCount: 380,
    gravityMul: 1.85,
    dragK: 1.78,
    palette: ['#e2e8f0', '#93c5fd', '#ffffff', '#7dd3fc'],
  },
  {
    launchDelay: 2.98,
    ascentDuration: 0.47,
    localStartX: -0.35,
    localStartY: -0.48,
    localApexX: -0.33,
    localApexY: 0.34,
    localApexZ: 0.5,
    scale: 0.88,
    shape: 'ring',
    sparkCount: 360,
    gravityMul: 0.6,
    dragK: 2.3,
    palette: ['#f43f5e', '#fbbf24', '#ffffff', '#fda4af'],
  },
  {
    launchDelay: 3.22,
    ascentDuration: 0.64,
    localStartX: 0.0,
    localStartY: -0.50,
    localApexX: 0.0,
    localApexY: 0.24,
    localApexZ: -0.7,
    scale: 1.58,
    shape: 'chrysanthemum',
    sparkCount: 680,
    gravityMul: 1.08,
    dragK: 1.92,
    palette: ['#ffe066', '#ff6b8b', '#7dd3fc', '#fff9e6', '#c084fc'],
  },
];

const TOTAL_SPARKS = FIREWORK_BLUEPRINTS.reduce((sum, bp) => sum + bp.sparkCount, 0);
const TRAIL_PER_ROCKET = 26;
const TOTAL_TRAIL_POINTS = FIREWORK_BLUEPRINTS.length * TRAIL_PER_ROCKET;

const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _anchor = new THREE.Vector3();
const _targetWorld = new THREE.Vector3();
const _burstPos = new THREE.Vector3();
const _swirlVec = new THREE.Vector3();
const _tmpCol = new THREE.Color();
const _shapeQuat = new THREE.Quaternion();
const _shapeEuler = new THREE.Euler();
const _v = new THREE.Vector3();

function sampleMerryChristmasCalligraphy(targetCount: number): TextTarget[] {
  const width = 1680;
  const height = 460;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const rawPoints: Array<{ x: number; y: number }> = [];

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Ornate calligraphic script ("Great Vibes" + graceful cursive fallbacks)
    ctx.font = '400 205px "Great Vibes", "Snell Roundhand", "Brush Script MT", "Apple Chancery", cursive';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.2;
    ctx.strokeText('Merry Christmas', width * 0.5, height * 0.54);
    ctx.fillText('Merry Christmas', width * 0.5, height * 0.54);

    const img = ctx.getImageData(0, 0, width, height).data;
    const step = 3;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const alpha = img[(y * width + x) * 4 + 3];
        if (alpha > 95) {
          rawPoints.push({ x, y });
        }
      }
    }
  }

  if (rawPoints.length < 300) {
    for (let i = 0; i < targetCount; i++) {
      rawPoints.push({
        x: (i / targetCount) * width,
        y: height * 0.5 + Math.sin(i * 0.16) * 35,
      });
    }
  }

  // Deterministic Fisher-Yates shuffle so all 14 fireworks blend seamlessly across the full cursive text
  let seed = 987654321;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = rawPoints.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = rawPoints[i];
    rawPoints[i] = rawPoints[j];
    rawPoints[j] = tmp;
  }

  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  for (let i = 0; i < rawPoints.length; i++) {
    const p = rawPoints[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const spanX = Math.max(1, maxX - minX);
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;

  const goldCol = new THREE.Color('#ffe07a');
  const silverCol = new THREE.Color('#d6eeff');
  const roseCol = new THREE.Color('#ff8aa8');
  const whiteCol = new THREE.Color('#fff9ee');

  const targets: TextTarget[] = [];
  for (let i = 0; i < targetCount; i++) {
    const src = rawPoints[i % rawPoints.length];
    const jitterX = (rand() - 0.5) * 1.5;
    const jitterY = (rand() - 0.5) * 1.5;
    const nx = (src.x + jitterX - centerX) / spanX;
    const ny = -(src.y + jitterY - centerY) / spanX;
    const nz = (rand() - 0.5) * 0.02;

    const u = nx + 0.5;
    if (u < 0.45) {
      _tmpCol.copy(goldCol).lerp(whiteCol, (u / 0.45) * 0.42);
    } else if (u < 0.72) {
      _tmpCol.copy(silverCol).lerp(goldCol, (u - 0.45) / 0.27);
    } else {
      _tmpCol.copy(goldCol).lerp(roseCol, ((u - 0.72) / 0.28) * 0.52);
    }

    targets.push({
      nx,
      ny,
      nz,
      r: _tmpCol.r,
      g: _tmpCol.g,
      b: _tmpCol.b,
    });
  }

  return targets;
}

/**
 * Generates varied 3D velocity patterns for 6 distinct pyrotechnic burst shapes.
 */
function sampleShapeVelocity(
  shape: BurstShape,
  i: number,
  count: number,
  scale: number,
  rocketIndex: number,
  out: THREE.Vector3
) {
  const frac = (i + 0.5) / count;

  if (shape === 'ring') {
    if (i < count * 0.74) {
      // Crisp luminous equatorial ring with subtle thickness
      const ringFrac = i / (count * 0.74);
      const angle = ringFrac * Math.PI * 2;
      const speed = (2.85 + (Math.random() - 0.5) * 0.32) * scale;
      out.set(Math.cos(angle) * speed, (Math.random() - 0.5) * 0.34 * scale, Math.sin(angle) * speed);
    } else {
      // Contrasting inner core cluster
      const u = Math.random();
      const phi = Math.acos(1 - 2 * u);
      const theta = Math.random() * Math.PI * 2;
      const speed = (0.85 + Math.random() * 0.85) * scale;
      out.set(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed,
        Math.sin(phi) * Math.sin(theta) * speed
      );
    }
    _shapeEuler.set(0.55 + rocketIndex * 0.38, rocketIndex * 0.52, -0.35 + (rocketIndex % 3) * 0.25);
    _shapeQuat.setFromEuler(_shapeEuler);
    out.applyQuaternion(_shapeQuat);
    return;
  }

  if (shape === 'star') {
    const spikes = 5;
    if (i < count * 0.8) {
      const segAngle = (frac / 0.8) * Math.PI * 2;
      const starWave = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.cos(segAngle * spikes), 2.2);
      const radialLayer = 0.45 + 0.55 * Math.sqrt(Math.random());
      const speed = 3.25 * starWave * radialLayer * scale;
      out.set(
        Math.cos(segAngle) * speed,
        Math.sin(segAngle) * speed,
        (Math.random() - 0.5) * 0.42 * scale
      );
    } else {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.7 + Math.random() * 0.7) * scale;
      out.set(Math.cos(angle) * speed, Math.sin(angle) * speed, (Math.random() - 0.5) * 0.5 * scale);
    }
    _shapeEuler.set((rocketIndex % 3 - 1) * 0.28, (rocketIndex % 5 - 2) * 0.22, rocketIndex * 0.35);
    _shapeQuat.setFromEuler(_shapeEuler);
    out.applyQuaternion(_shapeQuat);
    return;
  }

  if (shape === 'palm') {
    // 9 bold curved palm plumes radiating outward and upward
    const branches = 9;
    const branch = i % branches;
    const branchAngle = (branch / branches) * Math.PI * 2 + rocketIndex * 0.4;
    const elev = 0.15 + ((branch % 3) * 0.32) + (Math.random() - 0.5) * 0.18;
    const along = 0.3 + Math.random() * 0.95;
    const spread = 0.14 * scale;
    const speed = 3.1 * along * scale;
    out.set(
      Math.cos(branchAngle) * Math.cos(elev) * speed + (Math.random() - 0.5) * spread,
      Math.sin(elev) * speed + 0.45 * scale + (Math.random() - 0.5) * spread,
      Math.sin(branchAngle) * Math.cos(elev) * speed + (Math.random() - 0.5) * spread
    );
    return;
  }

  if (shape === 'spiral') {
    // Swirling 3-arm cosmic pinwheel burst
    const arm = i % 3;
    const t = Math.random();
    const angle = (arm * Math.PI * 2) / 3 + t * Math.PI * 2.4;
    const speed = (0.75 + t * 2.75) * scale;
    out.set(
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      (Math.random() - 0.5) * 0.85 * scale
    );
    _shapeEuler.set(0.35 + (rocketIndex % 2) * 0.3, -0.25 + rocketIndex * 0.4, 0.2);
    _shapeQuat.setFromEuler(_shapeEuler);
    out.applyQuaternion(_shapeQuat);
    return;
  }

  if (shape === 'willow') {
    // Graceful weeping dome with long high-gravity trails
    const phi = Math.acos(1 - 2 * frac);
    const theta = i * 2.3999632 + rocketIndex * 1.3;
    const speed = (1.65 + Math.pow(Math.random(), 0.65) * 1.95) * scale;
    out.set(
      Math.sin(phi) * Math.cos(theta) * speed,
      Math.cos(phi) * speed * 0.92 + 0.38 * scale,
      Math.sin(phi) * Math.sin(theta) * speed
    );
    return;
  }

  // Default: 'chrysanthemum' — triple-shell spherical burst with radiant pistil core
  const phi = Math.acos(1 - 2 * frac);
  const theta = i * 2.3999632 + rocketIndex * 1.1;
  const tier = i % 5;
  const tierSpeed = tier === 0 ? 1.15 : tier === 1 ? 2.15 : 3.05;
  const speed = tierSpeed * (0.82 + Math.random() * 0.36) * scale;
  out.set(
    Math.sin(phi) * Math.cos(theta) * speed,
    Math.cos(phi) * speed,
    Math.sin(phi) * Math.sin(theta) * speed
  );
}

export function createFireworksSystem(
  atlasTexture: THREE.Texture,
  pixelRatio: number
): FireworksSystem {
  const group = new THREE.Group();
  let targets = sampleMerryChristmasCalligraphy(TOTAL_SPARKS);
  let cursiveFontSampled = false;

  const refreshCalligraphyTargets = () => {
    if (typeof document === 'undefined' || !document.fonts) return;
    void document.fonts
      .load('400 205px "Great Vibes"')
      .then(() => document.fonts.ready)
      .then(() => {
        targets = sampleMerryChristmasCalligraphy(TOTAL_SPARKS);
        cursiveFontSampled = true;
      })
      .catch(() => {
        // Keep graceful cursive fallback
      });
  };
  refreshCalligraphyTargets();

  const sparkVel = new Float32Array(TOTAL_SPARKS * 3);
  const sparkBurstCol = new Float32Array(TOTAL_SPARKS * 3);
  const sparkSwirlSign = new Float32Array(TOTAL_SPARKS);
  const sparkPhase = new Float32Array(TOTAL_SPARKS);
  const sparkBaseSize = new Float32Array(TOTAL_SPARKS);
  const sparkMorphStartPos = new Float32Array(TOTAL_SPARKS * 3);
  const sparkMorphCaptured = new Uint8Array(TOTAL_SPARKS);

  const positions = new Float32Array(TOTAL_SPARKS * 3);
  const colors = new Float32Array(TOTAL_SPARKS * 3);
  const sizes = new Float32Array(TOTAL_SPARKS);
  const glyphs = new Float32Array(TOTAL_SPARKS);
  const alphas = new Float32Array(TOTAL_SPARKS);

  // Use diverse ASCII glyphs across star, garland & bulb ranges from the 128-glyph atlas
  for (let i = 0; i < TOTAL_SPARKS; i++) {
    const roll = i % 10;
    if (roll < 6) {
      glyphs[i] = GLYPH_RANGES.star.start + (i % GLYPH_RANGES.star.count);
    } else if (roll < 8) {
      glyphs[i] = GLYPH_RANGES.garland.start + (i % GLYPH_RANGES.garland.count);
    } else {
      glyphs[i] = GLYPH_RANGES.bulb.start + (i % GLYPH_RANGES.bulb.count);
    }
    sparkPhase[i] = Math.random() * Math.PI * 2;
    sparkSwirlSign[i] = i % 2 === 0 ? 1 : -1;
    sparkBaseSize[i] = 0.21 + Math.random() * 0.16;
    alphas[i] = 0;
  }

  const sparkGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const colAttr = new THREE.BufferAttribute(colors, 3);
  const sizeAttr = new THREE.BufferAttribute(sizes, 1);
  const alphaAttr = new THREE.BufferAttribute(alphas, 1);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);

  sparkGeo.setAttribute('position', posAttr);
  sparkGeo.setAttribute('aColor', colAttr);
  sparkGeo.setAttribute('aSize', sizeAttr);
  sparkGeo.setAttribute('aGlyph', new THREE.BufferAttribute(glyphs, 1));
  sparkGeo.setAttribute('aAlpha', alphaAttr);

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: atlasTexture },
      uAtlasGrid: { value: new THREE.Vector2(ATLAS_COLS, ATLAS_ROWS) },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aGlyph;
      attribute float aAlpha;

      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vGlyph;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vGlyph = aGlyph;
        vAlpha = aAlpha;

        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(0.8, -mvPos.z);
        gl_PointSize = clamp(aSize * uPixelRatio * (330.0 / dist), 1.5, 42.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform vec2 uAtlasGrid;

      varying vec3 vColor;
      varying float vGlyph;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.01) discard;
        float idx = floor(vGlyph + 0.5);
        float col = mod(idx, uAtlasGrid.x);
        float row = floor(idx / uAtlasGrid.x);
        vec2 uv = (vec2(col, row) + clamp(gl_PointCoord, vec2(0.04), vec2(0.96))) / uAtlasGrid;
        vec4 tex = texture2D(uAtlas, uv);
        if (tex.a < 0.08) discard;
        gl_FragColor = vec4(vColor * (0.9 + 0.5 * tex.rgb), tex.a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 25;
  group.add(sparkPoints);

  const trailPositions = new Float32Array(TOTAL_TRAIL_POINTS * 3);
  const trailColors = new Float32Array(TOTAL_TRAIL_POINTS * 3);
  const trailSizes = new Float32Array(TOTAL_TRAIL_POINTS);
  const trailAlphas = new Float32Array(TOTAL_TRAIL_POINTS);
  const trailGlyphs = new Float32Array(TOTAL_TRAIL_POINTS);
  for (let i = 0; i < TOTAL_TRAIL_POINTS; i++) {
    trailGlyphs[i] =
      i % TRAIL_PER_ROCKET === 0
        ? GLYPH_RANGES.star.start
        : GLYPH_RANGES.star.start + (i % 6);
    trailAlphas[i] = 0;
  }

  const trailGeo = new THREE.BufferGeometry();
  const tPosAttr = new THREE.BufferAttribute(trailPositions, 3);
  const tColAttr = new THREE.BufferAttribute(trailColors, 3);
  const tSizeAttr = new THREE.BufferAttribute(trailSizes, 1);
  const tAlphaAttr = new THREE.BufferAttribute(trailAlphas, 1);
  tPosAttr.setUsage(THREE.DynamicDrawUsage);
  tColAttr.setUsage(THREE.DynamicDrawUsage);
  tSizeAttr.setUsage(THREE.DynamicDrawUsage);
  tAlphaAttr.setUsage(THREE.DynamicDrawUsage);

  trailGeo.setAttribute('position', tPosAttr);
  trailGeo.setAttribute('aColor', tColAttr);
  trailGeo.setAttribute('aSize', tSizeAttr);
  trailGeo.setAttribute('aGlyph', new THREE.BufferAttribute(trailGlyphs, 1));
  trailGeo.setAttribute('aAlpha', tAlphaAttr);

  const trailPoints = new THREE.Points(trailGeo, sparkMat);
  trailPoints.frustumCulled = false;
  trailPoints.renderOrder = 24;
  group.add(trailPoints);

  let cursor = 0;
  const rockets: FireworkRocket[] = FIREWORK_BLUEPRINTS.map((bp) => {
    const startIndex = cursor;
    cursor += bp.sparkCount;
    return {
      launchDelay: bp.launchDelay,
      ascentDuration: bp.ascentDuration,
      localStartX: bp.localStartX,
      localStartY: bp.localStartY,
      localApexX: bp.localApexX,
      localApexY: bp.localApexY,
      localApexZ: bp.localApexZ,
      scale: bp.scale,
      shape: bp.shape,
      gravityMul: bp.gravityMul,
      dragK: bp.dragK,
      startWorld: new THREE.Vector3(),
      apexWorld: new THREE.Vector3(),
      palette: bp.palette.map((hex) => new THREE.Color(hex)),
      burstTriggered: false,
      startIndex,
      count: bp.sparkCount,
    };
  });

  let active = false;
  let showTime = 0;
  let phase: FireworkPhase = 'idle';

  const MORPH_START = 4.65;
  const MORPH_DURATION = 2.25;
  const HOLD_END = 14.0;
  const DISSOLVE_END = 16.4;

  const computeCameraBasis = (camera: THREE.PerspectiveCamera) => {
    camera.updateMatrixWorld();
    _camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
    _camUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
  };

  const clear = () => {
    active = false;
    showTime = 0;
    phase = 'idle';
    alphas.fill(0);
    trailAlphas.fill(0);
    alphaAttr.needsUpdate = true;
    tAlphaAttr.needsUpdate = true;
  };

  const trigger = (camera: THREE.PerspectiveCamera) => {
    if (!cursiveFontSampled) {
      targets = sampleMerryChristmasCalligraphy(TOTAL_SPARKS);
      cursiveFontSampled = true;
    }

    computeCameraBasis(camera);

    const dist = 7.6;
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const visH = 2 * dist * Math.tan(fovRad * 0.5);
    const visW = visH * camera.aspect;

    _anchor.copy(camera.position).addScaledVector(_camForward, dist);

    for (let r = 0; r < rockets.length; r++) {
      const rocket = rockets[r];
      rocket.burstTriggered = false;

      rocket.startWorld
        .copy(_anchor)
        .addScaledVector(_camRight, rocket.localStartX * visW)
        .addScaledVector(_camUp, rocket.localStartY * visH)
        .addScaledVector(_camForward, rocket.localApexZ * 0.55);

      rocket.apexWorld
        .copy(_anchor)
        .addScaledVector(_camRight, rocket.localApexX * visW)
        .addScaledVector(_camUp, rocket.localApexY * visH)
        .addScaledVector(_camForward, rocket.localApexZ);

      for (let i = 0; i < rocket.count; i++) {
        const idx = rocket.startIndex + i;
        sparkMorphCaptured[idx] = 0;

        sampleShapeVelocity(rocket.shape, i, rocket.count, rocket.scale, r, _v);
        sparkVel[idx * 3] = _v.x;
        sparkVel[idx * 3 + 1] = _v.y;
        sparkVel[idx * 3 + 2] = _v.z;

        // Layer contrasting inner core colors vs outer petal colors for extra richness
        const palLen = rocket.palette.length;
        const palIdx =
          rocket.shape === 'ring' && i >= rocket.count * 0.74
            ? palLen - 1
            : (i + Math.floor(Math.random() * 2)) % palLen;
        const palCol = rocket.palette[palIdx];
        sparkBurstCol[idx * 3] = palCol.r;
        sparkBurstCol[idx * 3 + 1] = palCol.g;
        sparkBurstCol[idx * 3 + 2] = palCol.b;

        alphas[idx] = 0;
      }
    }

    trailAlphas.fill(0);
    active = true;
    showTime = 0;
    phase = 'launching';
  };

  const update = (
    delta: number,
    elapsed: number,
    camera: THREE.PerspectiveCamera,
    onPhaseChange?: (p: FireworkPhase) => void,
    onBurst?: (index: number) => void
  ) => {
    if (!active) return;

    showTime += Math.min(delta, 0.05);

    let nextPhase: FireworkPhase = phase;
    if (showTime < MORPH_START) {
      nextPhase = 'launching';
    } else if (showTime < MORPH_START + MORPH_DURATION) {
      nextPhase = 'morphing';
    } else if (showTime < DISSOLVE_END) {
      nextPhase = 'holding';
    } else {
      clear();
      if (nextPhase !== phase) {
        onPhaseChange?.('idle');
      }
      return;
    }

    if (nextPhase !== phase) {
      phase = nextPhase;
      onPhaseChange?.(phase);
    }

    computeCameraBasis(camera);
    const frontDist = 6.2;
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const visH = 2 * frontDist * Math.tan(fovRad * 0.5);
    const visW = visH * camera.aspect;
    const greetingWidth = Math.min(visW * 0.84, visH * 1.56);
    const greetingYOffset = visH * 0.07;

    _anchor
      .copy(camera.position)
      .addScaledVector(_camForward, frontDist)
      .addScaledVector(_camUp, greetingYOffset);

    // 1. Update Rocket Ascent Trails
    for (let r = 0; r < rockets.length; r++) {
      const rocket = rockets[r];
      const localT = showTime - rocket.launchDelay;
      const baseIdx = r * TRAIL_PER_ROCKET;

      if (localT >= 0 && localT <= rocket.ascentDuration) {
        const u = localT / rocket.ascentDuration;
        const easeOut = 1 - Math.pow(1 - u, 2.35);
        const pal = rocket.palette[0];

        for (let k = 0; k < TRAIL_PER_ROCKET; k++) {
          const lag = k * 0.015;
          const ku = Math.max(0, easeOut - lag);
          const idx = baseIdx + k;

          trailPositions[idx * 3] =
            THREE.MathUtils.lerp(rocket.startWorld.x, rocket.apexWorld.x, ku) +
            Math.sin(ku * 18 + r * 1.7) * 0.045;
          trailPositions[idx * 3 + 1] = THREE.MathUtils.lerp(
            rocket.startWorld.y,
            rocket.apexWorld.y,
            ku
          );
          trailPositions[idx * 3 + 2] = THREE.MathUtils.lerp(
            rocket.startWorld.z,
            rocket.apexWorld.z,
            ku
          );

          const fade = Math.pow(1 - k / TRAIL_PER_ROCKET, 1.5);
          trailColors[idx * 3] = THREE.MathUtils.lerp(pal.r, 1.0, fade * 0.72) * 1.38;
          trailColors[idx * 3 + 1] = THREE.MathUtils.lerp(pal.g, 0.96, fade * 0.72) * 1.38;
          trailColors[idx * 3 + 2] = THREE.MathUtils.lerp(pal.b, 0.86, fade * 0.72) * 1.38;
          trailSizes[idx] = (k === 0 ? 0.42 : 0.13 + fade * 0.17) * (0.75 + rocket.scale * 0.28);
          trailAlphas[idx] = fade * 0.94;
        }
      } else {
        for (let k = 0; k < TRAIL_PER_ROCKET; k++) {
          trailAlphas[baseIdx + k] = 0;
        }
        if (localT > rocket.ascentDuration && !rocket.burstTriggered) {
          rocket.burstTriggered = true;
          onBurst?.(r);
        }
      }
    }

    // 2. Update Multi-Shape Exploding Sparks -> Morphing into Calligraphic "Merry Christmas"
    const baseGravity = 1.32;

    for (let r = 0; r < rockets.length; r++) {
      const rocket = rockets[r];
      const burstAge = showTime - (rocket.launchDelay + rocket.ascentDuration);
      const dragK = rocket.dragK;
      const gravity = baseGravity * rocket.gravityMul;

      for (let i = 0; i < rocket.count; i++) {
        const idx = rocket.startIndex + i;
        if (burstAge < 0) {
          alphas[idx] = 0;
          continue;
        }

        const personalMorphStart = MORPH_START + (i / rocket.count) * 0.42;

        if (showTime < personalMorphStart) {
          const expFactor = (1 - Math.exp(-dragK * burstAge)) / dragK;
          let bx = rocket.apexWorld.x + sparkVel[idx * 3] * expFactor;
          let by =
            rocket.apexWorld.y +
            sparkVel[idx * 3 + 1] * expFactor -
            0.5 * gravity * burstAge * burstAge * 0.48;
          let bz = rocket.apexWorld.z + sparkVel[idx * 3 + 2] * expFactor;

          // Subtle crackle shimmer on outer willow/chrysanthemum tips
          if (rocket.shape === 'willow' || rocket.shape === 'chrysanthemum') {
            const jitter = Math.min(1, burstAge * 0.8) * 0.045;
            bx += Math.sin(elapsed * 9.0 + sparkPhase[idx]) * jitter;
            bz += Math.cos(elapsed * 8.5 + sparkPhase[idx]) * jitter;
          }

          positions[idx * 3] = bx;
          positions[idx * 3 + 1] = by;
          positions[idx * 3 + 2] = bz;

          const strobe =
            rocket.shape === 'spiral' || rocket.shape === 'star'
              ? 0.55 + 0.45 * Math.sin(elapsed * 18.0 + sparkPhase[idx])
              : 0.68 + 0.32 * Math.sin(elapsed * 13.0 + sparkPhase[idx]);
          const flash = Math.exp(-burstAge * 2.6) * 1.1;
          const boost = 1.24 + flash + strobe * 0.4;

          colors[idx * 3] = sparkBurstCol[idx * 3] * boost;
          colors[idx * 3 + 1] = sparkBurstCol[idx * 3 + 1] * boost;
          colors[idx * 3 + 2] = sparkBurstCol[idx * 3 + 2] * boost;
          sizes[idx] =
            sparkBaseSize[idx] * (0.85 + rocket.scale * 0.22) * (1.08 + flash * 0.5);
          alphas[idx] = Math.min(1.0, burstAge * 11.0) * (0.74 + 0.26 * strobe);
        } else {
          if (!sparkMorphCaptured[idx]) {
            sparkMorphCaptured[idx] = 1;
            sparkMorphStartPos[idx * 3] = positions[idx * 3];
            sparkMorphStartPos[idx * 3 + 1] = positions[idx * 3 + 1];
            sparkMorphStartPos[idx * 3 + 2] = positions[idx * 3 + 2];
          }

          const tgt = targets[idx];
          const floatBob = Math.sin(elapsed * 1.7 + tgt.nx * 4.5) * 0.052;
          _targetWorld
            .copy(_anchor)
            .addScaledVector(_camRight, tgt.nx * greetingWidth)
            .addScaledVector(_camUp, tgt.ny * greetingWidth + floatBob)
            .addScaledVector(_camForward, tgt.nz * greetingWidth);

          const morphT = THREE.MathUtils.clamp(
            (showTime - personalMorphStart) / (MORPH_DURATION - 0.3),
            0,
            1
          );
          const ease =
            morphT < 0.5
              ? 16 * morphT * morphT * morphT * morphT * morphT
              : 1 - Math.pow(-2 * morphT + 2, 5) / 2;

          _burstPos.set(
            sparkMorphStartPos[idx * 3],
            sparkMorphStartPos[idx * 3 + 1],
            sparkMorphStartPos[idx * 3 + 2]
          );

          const arcEnv = Math.sin(morphT * Math.PI);
          const swirlAngle = morphT * Math.PI * 2.2 * sparkSwirlSign[idx] + sparkPhase[idx];
          _swirlVec
            .copy(_camRight)
            .multiplyScalar(Math.cos(swirlAngle) * arcEnv * 0.72)
            .addScaledVector(_camUp, Math.sin(swirlAngle) * arcEnv * 0.58);

          let px = THREE.MathUtils.lerp(_burstPos.x, _targetWorld.x, ease) + _swirlVec.x;
          let py = THREE.MathUtils.lerp(_burstPos.y, _targetWorld.y, ease) + _swirlVec.y;
          let pz = THREE.MathUtils.lerp(_burstPos.z, _targetWorld.z, ease) + _swirlVec.z;

          let dissolveAlpha = 1.0;
          if (showTime > HOLD_END) {
            const dT = THREE.MathUtils.clamp(
              (showTime - HOLD_END) / (DISSOLVE_END - HOLD_END),
              0,
              1
            );
            const drift = dT * dT;
            px += Math.sin(sparkPhase[idx] * 3.0 + elapsed) * drift * 0.85;
            py += drift * (1.25 + (idx % 7) * 0.16);
            pz += Math.cos(sparkPhase[idx] * 2.0 + elapsed) * drift * 0.55;
            dissolveAlpha = Math.pow(1.0 - dT, 1.6);
          }

          positions[idx * 3] = px;
          positions[idx * 3 + 1] = py;
          positions[idx * 3 + 2] = pz;

          const sweep = Math.pow(
            0.5 + 0.5 * Math.sin(tgt.nx * 9.0 - elapsed * 3.4),
            5.0
          );
          const twinkle = 0.74 + 0.26 * Math.sin(elapsed * 5.0 + sparkPhase[idx]);
          const glow = (1.12 + sweep * 0.85) * twinkle;

          const cr = THREE.MathUtils.lerp(sparkBurstCol[idx * 3], tgt.r, ease);
          const cg = THREE.MathUtils.lerp(sparkBurstCol[idx * 3 + 1], tgt.g, ease);
          const cb = THREE.MathUtils.lerp(sparkBurstCol[idx * 3 + 2], tgt.b, ease);

          colors[idx * 3] = Math.min(2.2, cr * glow + sweep * 0.35);
          colors[idx * 3 + 1] = Math.min(2.2, cg * glow + sweep * 0.32);
          colors[idx * 3 + 2] = Math.min(2.2, cb * glow + sweep * 0.28);

          const textScale = Math.max(0.088, greetingWidth * 0.0185);
          sizes[idx] =
            THREE.MathUtils.lerp(sparkBaseSize[idx], textScale, ease) *
            (0.95 + sweep * 0.3);
          alphas[idx] = dissolveAlpha * (0.85 + 0.15 * twinkle);
        }
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;

    tPosAttr.needsUpdate = true;
    tColAttr.needsUpdate = true;
    tSizeAttr.needsUpdate = true;
    tAlphaAttr.needsUpdate = true;
  };

  const dispose = () => {
    sparkGeo.dispose();
    trailGeo.dispose();
    sparkMat.dispose();
  };

  return {
    group,
    trigger,
    clear,
    update,
    getPhase: () => phase,
    dispose,
  };
}
