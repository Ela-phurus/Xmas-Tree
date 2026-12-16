import * as THREE from 'three';
import { ATLAS_COLS, ATLAS_ROWS, GLYPH_RANGES } from './asciiAtlas';
import {
  computeSupernovaAndGalaxySample,
  SUPERNOVA_GALAXY_GLSL,
} from './galaxyMath';

export interface MetallicStarSystem {
  group: THREE.Group;
  update: (
    elapsed: number,
    reducedMotion: boolean,
    supernovaTime: number,
    reassemble: number
  ) => void;
  dispose: () => void;
}

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSubtleRubyHaloTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 6, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 165, 165, 0.48)');
    grad.addColorStop(0.28, 'rgba(215, 36, 52, 0.24)');
    grad.addColorStop(0.65, 'rgba(130, 14, 28, 0.06)');
    grad.addColorStop(1.0, 'rgba(80, 6, 16, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STAR_BASE_Y = 8.62;

/**
 * 100% Pure ASCII 3D Metallic Glossy Red Topper Star.
 * Explodes synchronously with the entire Christmas tree during Supernova/Big Bang
 * and condenses into the dazzling golden-white galactic nucleus core of the Milky Way!
 */
export function buildMetallicRedStar(
  atlasTexture: THREE.Texture,
  pixelRatio: number
): MetallicStarSystem {
  const rand = createRng(122501);
  const group = new THREE.Group();

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const sizes: number[] = [];
  const glyphs: number[] = [];
  const phases: number[] = [];
  const roles: number[] = [];
  const blastVels: number[] = [];
  const galaxyPositions: number[] = [];
  const galaxyColors: number[] = [];

  const tmpCol = new THREE.Color();
  const pushChar = (
    p: THREE.Vector3,
    n: THREE.Vector3,
    hex: string,
    size: number,
    glyph: number,
    role: number
  ) => {
    // Store in world coordinates (offset by STAR_BASE_Y) so supernova/galaxy coordinates match the tree seamlessly!
    const wx = p.x;
    const wy = p.y + STAR_BASE_Y;
    const wz = p.z;
    positions.push(wx, wy, wz);
    normals.push(n.x, n.y, n.z);
    tmpCol.set(hex);
    colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    sizes.push(size);
    glyphs.push(glyph);
    phases.push(rand() * Math.PI * 2);
    roles.push(role);

    // Topper star becomes the radiant golden-white galactic core nucleus!
    const gSample = computeSupernovaAndGalaxySample(wx, wy, wz, rand, true);
    blastVels.push(gSample.bx, gSample.by, gSample.bz);
    galaxyPositions.push(gSample.gx, gSample.gy, gSample.gz);
    galaxyColors.push(gSample.gr, gSample.gg, gSample.gb);
  };

  const outerR = 0.78;
  const innerR = 0.31;
  const zPeak = 0.28;
  const contour: THREE.Vector3[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    contour.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, 0));
  }

  const frontApex = new THREE.Vector3(0, 0, zPeak);
  const backApex = new THREE.Vector3(0, 0, -zPeak);

  const rubyBodyPalette = ['#a80f1e', '#c81628', '#df1f34', '#940c1a'];
  const edgeHighlightPalette = ['#f43f5e', '#ff6b7a', '#ff9ea8'];
  const starGlyphPool = [0, 1, 4, 5, 6, 15, 16, 18, 19, 72, 73, 74, 75, 76, 77, 78, 79, 80];

  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (let side = 0; side < 2; side++) {
    const apex = side === 0 ? frontApex : backApex;

    for (let i = 0; i < 10; i++) {
      const v1 = contour[i];
      const v2 = contour[(i + 1) % 10];

      if (side === 0) {
        ab.subVectors(v1, apex);
        ac.subVectors(v2, apex);
      } else {
        ab.subVectors(v2, apex);
        ac.subVectors(v1, apex);
      }
      faceNormal.crossVectors(ab, ac).normalize();

      const facetSamples = 64;
      for (let s = 0; s < facetSamples; s++) {
        const r1 = Math.sqrt(rand());
        const r2 = rand();
        const a = 1 - r1;
        const b = r1 * (1 - r2);
        const c = r1 * r2;

        pt.set(
          apex.x * a + v1.x * b + v2.x * c,
          apex.y * a + v1.y * b + v2.y * c,
          apex.z * a + v1.z * b + v2.z * c
        );

        const hex = rubyBodyPalette[Math.floor(rand() * rubyBodyPalette.length)];
        const glyph = starGlyphPool[Math.floor(rand() * starGlyphPool.length)];
        pushChar(pt, faceNormal, hex, 0.21 + rand() * 0.06, glyph, 0);
      }

      const ridgeSteps = 14;
      for (let k = 0; k <= ridgeSteps; k++) {
        const t = k / ridgeSteps;
        if (side === 0) {
          pt.lerpVectors(v1, v2, t);
          const edgeNorm = pt.clone().normalize();
          const hex = edgeHighlightPalette[Math.floor(rand() * edgeHighlightPalette.length)];
          const g = GLYPH_RANGES.star.start + (k % GLYPH_RANGES.star.count);
          pushChar(pt, edgeNorm, hex, 0.22, g, 1);
        }
        if (i % 2 === 0) {
          pt.lerpVectors(apex, v1, t);
          const hex = edgeHighlightPalette[Math.floor(rand() * edgeHighlightPalette.length)];
          const g = GLYPH_RANGES.star.start + ((k + i) % 10);
          pushChar(pt, faceNormal, hex, 0.21, g, 1);
        }
      }
    }
  }

  const auraCount = 180;
  const auraNorm = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < auraCount; i++) {
    const ray = i % 5;
    const baseAngle = (ray * Math.PI * 2) / 5 + Math.PI / 2;
    const dist = 0.62 + rand() * 0.48;
    const spread = (rand() - 0.5) * 0.34;
    const a = baseAngle + spread;
    pt.set(Math.cos(a) * dist, Math.sin(a) * dist, (rand() - 0.5) * 0.38);
    auraNorm.copy(pt).normalize();
    const hex = i % 3 === 0 ? '#ffd166' : '#ff6b7a';
    const g = GLYPH_RANGES.star.start + (i % GLYPH_RANGES.star.count);
    pushChar(pt, auraNorm, hex, 0.16 + rand() * 0.09, g, 2);
  }

  const mountCount = 90;
  for (let i = 0; i < mountCount; i++) {
    const t = rand();
    const y = -0.34 - t * 0.42;
    const r = THREE.MathUtils.lerp(0.08, 0.15, t);
    const a = rand() * Math.PI * 2;
    pt.set(Math.cos(a) * r, y, Math.sin(a) * r);
    auraNorm.set(Math.cos(a), 0.15, Math.sin(a)).normalize();
    const g = GLYPH_RANGES.stump.start + (i % GLYPH_RANGES.stump.count);
    pushChar(pt, auraNorm, i % 2 === 0 ? '#d9a441' : '#b81d2b', 0.18, g, 3);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aNormal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  geometry.setAttribute('aGlyph', new THREE.Float32BufferAttribute(glyphs, 1));
  geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  geometry.setAttribute('aRole', new THREE.Float32BufferAttribute(roles, 1));
  geometry.setAttribute('aBlastVel', new THREE.Float32BufferAttribute(blastVels, 3));
  geometry.setAttribute('aGalaxyPos', new THREE.Float32BufferAttribute(galaxyPositions, 3));
  geometry.setAttribute('aGalaxyColor', new THREE.Float32BufferAttribute(galaxyColors, 3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: atlasTexture },
      uAtlasGrid: { value: new THREE.Vector2(ATLAS_COLS, ATLAS_ROWS) },
      uTime: { value: 0 },
      uStarSpin: { value: 0 },
      uStarBob: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uSupernovaTime: { value: 0.0 },
      uReassemble: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aGlyph;
      attribute float aPhase;
      attribute float aRole;
      attribute vec3 aBlastVel;
      attribute vec3 aGalaxyPos;
      attribute vec3 aGalaxyColor;

      uniform float uTime;
      uniform float uStarSpin;
      uniform float uStarBob;
      uniform float uPixelRatio;
      uniform float uSupernovaTime;
      uniform float uReassemble;

      varying vec3 vColor;
      varying float vGlyph;
      varying float vAlpha;

      ${SUPERNOVA_GALAXY_GLSL}

      void main() {
        // Apply gentle topper star Y-spin & bob around (0, 8.62, 0) while intact
        vec3 local = position - vec3(0.0, 8.62, 0.0);
        float cs = cos(uStarSpin);
        float sn = sin(uStarSpin);
        vec3 spunLocal = vec3(
          local.x * cs - local.z * sn,
          local.y + uStarBob,
          local.x * sn + local.z * cs
        );
        vec3 spunNormal = vec3(
          aNormal.x * cs - aNormal.z * sn,
          aNormal.y,
          aNormal.x * sn + aNormal.z * cs
        );

        vec3 treeStarPos = spunLocal + vec3(0.0, 8.62, 0.0);
        vec4 mvStar = modelViewMatrix * vec4(treeStarPos, 1.0);
        vec3 viewDir = normalize(-mvStar.xyz);
        vec3 N = normalize(normalMatrix * spunNormal);

        vec3 keyLightDir = normalize(vec3(0.55, 0.72, 0.65));
        vec3 rimLightDir = normalize(vec3(-0.65, 0.45, -0.55));
        vec3 sweepLightDir = normalize(vec3(cos(uTime * 1.1), 0.45, sin(uTime * 1.1)));

        float diffKey = max(dot(N, keyLightDir), 0.0);
        float diffRim = max(dot(N, rimLightDir), 0.0);

        vec3 H1 = normalize(keyLightDir + viewDir);
        vec3 H2 = normalize(sweepLightDir + viewDir);
        float specKey = pow(max(dot(N, H1), 0.0), 26.0);
        float specSweep = pow(max(dot(N, H2), 0.0), 18.0);
        float fresnel = pow(1.0 - max(dot(N, viewDir), 0.0), 2.6);

        vec3 shadedCol = aColor;
        float alpha = 0.96;
        float scale = 1.0;

        if (aRole < 1.5) {
          vec3 shaded = aColor * (0.48 + 0.62 * diffKey + 0.25 * diffRim);
          vec3 metalSpec = vec3(1.0, 0.72, 0.74) * (specKey * 1.15) + vec3(1.0, 0.88, 0.82) * (specSweep * 0.75);
          vec3 rimSheen = vec3(1.0, 0.32, 0.40) * fresnel * 0.48;
          shadedCol = shaded + metalSpec + rimSheen;
          if (aRole > 0.5) shadedCol *= 1.12;
        } else if (aRole < 2.5) {
          float twinkle = pow(0.5 + 0.5 * sin(uTime * 3.4 + aPhase), 3.0);
          treeStarPos = spunLocal * (0.98 + 0.05 * twinkle) + vec3(0.0, 8.62, 0.0);
          shadedCol = aColor * (0.65 + 0.65 * twinkle);
          alpha = 0.35 + 0.55 * twinkle;
          scale = 0.85 + 0.3 * twinkle;
        } else {
          shadedCol = aColor * (0.55 + 0.5 * diffKey + 0.4 * specKey);
        }

        // Apply synchronized Supernova -> Galactic Nucleus transformation
        vec3 cosmicCol;
        float cosmicGlow;
        float cosmicSize;
        vec4 morphRes = applySupernovaGalaxy(
          treeStarPos,
          aBlastVel,
          aGalaxyPos,
          shadedCol,
          aGalaxyColor,
          aPhase,
          uSupernovaTime,
          uReassemble,
          uTime,
          cosmicCol,
          cosmicGlow,
          cosmicSize
        );

        vec3 finalPos = morphRes.xyz;
        float galaxyBlend = morphRes.w;

        vColor = cosmicCol * cosmicGlow;
        vGlyph = aGlyph;
        vAlpha = mix(alpha, 0.96, galaxyBlend);

        vec4 mvPos = modelViewMatrix * vec4(finalPos, 1.0);
        float dist = max(1.0, -mvPos.z);
        gl_PointSize = clamp(aSize * scale * cosmicSize * uPixelRatio * (330.0 / dist), 2.0, 44.0);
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
        float idx = floor(vGlyph + 0.5);
        float col = mod(idx, uAtlasGrid.x);
        float row = floor(idx / uAtlasGrid.x);
        vec2 localUv = clamp(gl_PointCoord, vec2(0.04), vec2(0.96));
        vec2 uv = (vec2(col, row) + localUv) / uAtlasGrid;
        vec4 tex = texture2D(uAtlas, uv);
        if (tex.a < 0.20) discard;
        float a = smoothstep(0.20, 0.52, tex.a) * vAlpha;
        gl_FragColor = vec4(vColor * (0.85 + 0.3 * tex.rgb), a);
      }
    `,
    transparent: true,
    depthWrite: true,
    depthTest: true,
    blending: THREE.NormalBlending,
  });

  const starPoints = new THREE.Points(geometry, material);
  starPoints.frustumCulled = false;
  group.add(starPoints);

  const glowTex = createSubtleRubyHaloTexture();
  const spriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color('#e11d48'),
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSprite = new THREE.Sprite(spriteMat);
  glowSprite.position.set(0, STAR_BASE_Y, 0);
  glowSprite.scale.set(2.3, 2.3, 1);
  group.add(glowSprite);

  const starLight = new THREE.PointLight('#e11d48', 2.4, 8.5, 1.8);
  starLight.position.set(0, STAR_BASE_Y + 0.05, 0);
  group.add(starLight);

  const update = (
    elapsed: number,
    reducedMotion: boolean,
    supernovaTime: number,
    reassemble: number
  ) => {
    const rate = reducedMotion ? 0.2 : 1.0;
    const breath = Math.sin(elapsed * 2.0 * rate);

    material.uniforms.uTime.value = elapsed * rate;
    material.uniforms.uStarSpin.value = elapsed * 0.5 * rate;
    material.uniforms.uStarBob.value = breath * 0.035;
    material.uniforms.uSupernovaTime.value = supernovaTime;
    material.uniforms.uReassemble.value = reassemble;

    // Fade ruby topper halo out during supernova/galaxy and restore smoothly on reassembly
    const activeFactor =
      supernovaTime > 0
        ? Math.max(0, 1 - supernovaTime / 0.65) * (1 - reassemble) + reassemble
        : 1;
    glowSprite.position.y = STAR_BASE_Y + breath * 0.035;
    glowSprite.scale.setScalar(2.25 + breath * 0.14);
    spriteMat.opacity = 0.34 * activeFactor;
    starLight.intensity = (2.2 + breath * 0.45) * activeFactor;
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
    glowTex.dispose();
    spriteMat.dispose();
  };

  return { group, update, dispose };
}
