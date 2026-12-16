import * as THREE from 'three';
import { ATLAS_COLS, ATLAS_ROWS, GLYPH_RANGES } from './asciiAtlas';
import { createSnowTerrain, getSnowGroundHeight } from './snowTerrain';

export interface EnvironmentSystem {
  group: THREE.Group;
  update: (elapsed: number, reducedMotion: boolean, galaxyBlend: number) => void;
  setAccentColor: (colorA: string, colorB: string) => void;
  dispose: () => void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 8, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(2, 6, 14, 0.8)');
    grad.addColorStop(0.45, 'rgba(4, 10, 22, 0.48)');
    grad.addColorStop(0.78, 'rgba(6, 14, 28, 0.14)');
    grad.addColorStop(1.0, 'rgba(6, 14, 28, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildNordicEnvironment(
  atlasTexture: THREE.Texture,
  pixelRatio: number,
  maxAnisotropy: number
): EnvironmentSystem {
  const group = new THREE.Group();

  // =========================================================================
  // 1. DEEP VELVETY WINTER NIGHT SKY DOME (Further lowered by 20% brightness)
  // =========================================================================
  const skyGeo = new THREE.SphereGeometry(76, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAuroraA: { value: new THREE.Color('#38bdf8') },
      uAuroraB: { value: new THREE.Color('#10b981') },
      uGalaxyBlend: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uAuroraA;
      uniform vec3 uAuroraB;
      uniform float uGalaxyBlend;
      varying vec3 vWorldPos;

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, -0.2, 1.0);

        // ~20% darker midnight alpine sky, melting into deep pitch-velvet cosmos in galaxy mode
        vec3 horizon = vec3(0.013, 0.030, 0.059);
        vec3 midSky  = vec3(0.007, 0.017, 0.037);
        vec3 zenith  = vec3(0.003, 0.008, 0.018);

        vec3 sky = mix(horizon, midSky, smoothstep(-0.05, 0.35, h));
        sky = mix(sky, zenith, smoothstep(0.3, 0.9, h));

        float band = smoothstep(0.14, 0.44, h) * smoothstep(0.85, 0.35, h);
        float wave1 = sin(dir.x * 4.5 + dir.z * 2.5 + uTime * 0.16) * 0.5 + 0.5;
        float wave2 = sin(dir.x * 8.0 - dir.z * 5.0 - uTime * 0.11) * 0.5 + 0.5;
        float curtain = pow(wave1 * wave2, 2.4) * band;
        vec3 auroraColor = mix(uAuroraA, uAuroraB, smoothstep(-0.6, 0.6, dir.x));
        sky += auroraColor * curtain * 0.058 * (1.0 - uGalaxyBlend * 0.92);

        vec3 deepSpace = vec3(0.002, 0.004, 0.009);
        sky = mix(sky, deepSpace, uGalaxyBlend * 0.85);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // =========================================================================
  // 2. DEEP-SPACE STARFIELD (Rich multi-tone stars + delicate 4-point diffraction spikes in galaxy mode)
  // =========================================================================
  const starCount = 2600;
  const starPos = new Float32Array(starCount * 3);
  const starColor = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  const starPhase = new Float32Array(starCount);
  const starSpike = new Float32Array(starCount);
  const tmpStarCol = new THREE.Color();
  const starPalette = ['#eef4ff', '#dce8ff', '#fff4df', '#c6d8ff', '#ffe2b8', '#d4d0ff'];

  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    // Full 360 sphere of stars when orbiting Andromeda in space
    const phi = Math.acos(1 - 2 * Math.random());
    const r = 44 + Math.random() * 22;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;

    tmpStarCol.set(starPalette[i % starPalette.length]);
    starColor[i * 3] = tmpStarCol.r;
    starColor[i * 3 + 1] = tmpStarCol.g;
    starColor[i * 3 + 2] = tmpStarCol.b;

    const isBrightSpike = i % 19 === 0;
    starSpike[i] = isBrightSpike ? 1.0 : 0.0;
    starSize[i] = isBrightSpike ? 6.5 + Math.random() * 4.5 : 1.0 + Math.random() * 1.9;
    starPhase[i] = Math.random() * Math.PI * 2;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColor, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
  starGeo.setAttribute('aSpike', new THREE.BufferAttribute(starSpike, 1));

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uGalaxyBoost: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpike;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uGalaxyBoost;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSpike;
      void main() {
        // Hide below-horizon stars while snow terrain is active; reveal full cosmic sphere in galaxy mode
        float horizonMask = mix(smoothstep(-2.0, 6.0, position.y), 1.0, uGalaxyBoost);
        float twinkle = 0.55 + 0.45 * sin(uTime * 1.4 + aPhase);
        vColor = aColor;
        vSpike = aSpike * uGalaxyBoost;
        vAlpha = horizonMask * twinkle * mix(0.32, 0.85, uGalaxyBoost);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * mix(0.65, 1.18, uGalaxyBoost) * uPixelRatio;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSpike;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec2 p = gl_PointCoord - vec2(0.5);
        float d = length(p);
        if (d > 0.5) discard;
        float core = exp(-d * (vSpike > 0.5 ? 11.0 : 5.8));
        // Subtle 4-point astrophotography diffraction cross on brightest stars in galaxy mode
        float crossX = exp(-abs(p.y) * 32.0) * exp(-abs(p.x) * 4.5);
        float crossY = exp(-abs(p.x) * 32.0) * exp(-abs(p.y) * 4.5);
        float flare = (crossX + crossY) * 0.65 * vSpike;
        float intensity = clamp(core + flare, 0.0, 1.0);
        gl_FragColor = vec4(vColor * (0.9 + 0.4 * vSpike), intensity * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const skyStars = new THREE.Points(starGeo, starMat);
  group.add(skyStars);

  // =========================================================================
  // 3. REALISTIC UNDULATING SNOW TERRAIN + CONTACT SHADOW + SURFACE SNOW SPARKLES
  // =========================================================================
  const snowTerrain = createSnowTerrain(maxAnisotropy);
  const snowTerrainMat = snowTerrain.mesh.material as THREE.MeshStandardMaterial;
  group.add(snowTerrain.mesh);

  const contactTex = createContactShadowTexture();
  const contactGeo = new THREE.PlaneGeometry(8.4, 8.4);
  contactGeo.rotateX(-Math.PI / 2);
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const contactMesh = new THREE.Mesh(contactGeo, contactMat);
  contactMesh.position.y = 0.022;
  group.add(contactMesh);

  const frostCount = 900;
  const frostPos = new Float32Array(frostCount * 3);
  const frostGlyph = new Float32Array(frostCount);
  const frostPhase = new Float32Array(frostCount);
  for (let i = 0; i < frostCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rad = 1.8 + Math.pow(Math.random(), 0.72) * 14.5;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    frostPos[i * 3] = x;
    frostPos[i * 3 + 1] = getSnowGroundHeight(x, z) + 0.05;
    frostPos[i * 3 + 2] = z;
    frostGlyph[i] = GLYPH_RANGES.snow.start + Math.floor(Math.random() * GLYPH_RANGES.snow.count);
    frostPhase[i] = Math.random() * Math.PI * 2;
  }
  const frostGeo = new THREE.BufferGeometry();
  frostGeo.setAttribute('position', new THREE.BufferAttribute(frostPos, 3));
  frostGeo.setAttribute('aGlyph', new THREE.BufferAttribute(frostGlyph, 1));
  frostGeo.setAttribute('aPhase', new THREE.BufferAttribute(frostPhase, 1));

  const frostMat = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: atlasTexture },
      uAtlasGrid: { value: new THREE.Vector2(ATLAS_COLS, ATLAS_ROWS) },
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uAccent: { value: new THREE.Color('#7dd3fc') },
      uFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aGlyph;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uFade;
      varying float vGlyph;
      varying float vAlpha;
      void main() {
        float distFromCenter = length(position.xz);
        float radialFade = 1.0 - smoothstep(4.0, 15.5, distFromCenter);
        float glint = 0.2 + 0.8 * pow(0.5 + 0.5 * sin(uTime * 1.8 + aPhase), 4.0);
        vGlyph = aGlyph;
        vAlpha = radialFade * glint * 0.35 * uFade;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.0, -mvPos.z);
        gl_PointSize = clamp(0.15 * uPixelRatio * (310.0 / dist), 1.5, 18.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform vec2 uAtlasGrid;
      uniform vec3 uAccent;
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
        vec3 colMix = mix(vec3(0.72, 0.84, 0.94), uAccent, 0.2);
        gl_FragColor = vec4(colMix * 0.78, tex.a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const frostPoints = new THREE.Points(frostGeo, frostMat);
  group.add(frostPoints);

  // =========================================================================
  // 4. 3D DRIFTING ASCII SNOWFLAKES
  // =========================================================================
  const snowCount = 2400;
  const snowPos = new Float32Array(snowCount * 3);
  const snowSpeed = new Float32Array(snowCount);
  const snowSize = new Float32Array(snowCount);
  const snowGlyph = new Float32Array(snowCount);
  const snowSeed = new Float32Array(snowCount);

  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 40;
    snowPos[i * 3 + 1] = Math.random() * 20;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 40;
    snowSpeed[i] = 0.55 + Math.random() * 1.05;
    snowSize[i] = 0.15 + Math.random() * 0.21;
    snowGlyph[i] = GLYPH_RANGES.snow.start + Math.floor(Math.random() * GLYPH_RANGES.snow.count);
    snowSeed[i] = Math.random() * Math.PI * 2;
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(snowSpeed, 1));
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(snowSize, 1));
  snowGeo.setAttribute('aGlyph', new THREE.BufferAttribute(snowGlyph, 1));
  snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeed, 1));

  const snowMat = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: atlasTexture },
      uAtlasGrid: { value: new THREE.Vector2(ATLAS_COLS, ATLAS_ROWS) },
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSpeed;
      attribute float aSize;
      attribute float aGlyph;
      attribute float aSeed;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uFade;

      varying float vGlyph;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        float ceiling = 20.0;
        pos.y = mod(pos.y - uTime * aSpeed, ceiling);
        pos.x += sin(uTime * 0.65 + aSeed + pos.y * 0.35) * 0.72;
        pos.z += cos(uTime * 0.52 + aSeed * 1.3 + pos.y * 0.28) * 0.65;

        vGlyph = aGlyph;
        float edgeFade = smoothstep(0.0, 1.1, pos.y) * smoothstep(ceiling, ceiling - 2.2, pos.y);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.0, -mvPos.z);
        float distFade = 1.0 - smoothstep(18.0, 38.0, dist);
        vAlpha = edgeFade * distFade * 0.56 * uFade;

        gl_PointSize = clamp(aSize * uPixelRatio * (310.0 / dist), 2.0, 30.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform vec2 uAtlasGrid;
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
        vec3 iceWhite = vec3(0.76, 0.86, 0.95) * 0.78;
        gl_FragColor = vec4(iceWhite, tex.a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  // =========================================================================
  // 5. RISING SPIRAL MAGIC STARDUST PARTICLES
  // =========================================================================
  const dustCount = 620;
  const dustAngle = new Float32Array(dustCount);
  const dustHeight = new Float32Array(dustCount);
  const dustRadius = new Float32Array(dustCount);
  const dustSpeed = new Float32Array(dustCount);
  const dustGlyph = new Float32Array(dustCount);
  const dustPos = new Float32Array(dustCount * 3);

  for (let i = 0; i < dustCount; i++) {
    dustAngle[i] = Math.random() * Math.PI * 2;
    dustHeight[i] = Math.random() * 9.5;
    dustRadius[i] = 0.65 + Math.random() * 2.2;
    dustSpeed[i] = 0.35 + Math.random() * 0.55;
    dustGlyph[i] = GLYPH_RANGES.star.start + Math.floor(Math.random() * GLYPH_RANGES.star.count);
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aAngle', new THREE.BufferAttribute(dustAngle, 1));
  dustGeo.setAttribute('aHeight', new THREE.BufferAttribute(dustHeight, 1));
  dustGeo.setAttribute('aRadius', new THREE.BufferAttribute(dustRadius, 1));
  dustGeo.setAttribute('aSpeed', new THREE.BufferAttribute(dustSpeed, 1));
  dustGeo.setAttribute('aGlyph', new THREE.BufferAttribute(dustGlyph, 1));

  const dustMat = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: atlasTexture },
      uAtlasGrid: { value: new THREE.Vector2(ATLAS_COLS, ATLAS_ROWS) },
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uColorA: { value: new THREE.Color('#7dd3fc') },
      uColorB: { value: new THREE.Color('#34d399') },
      uFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aAngle;
      attribute float aHeight;
      attribute float aRadius;
      attribute float aSpeed;
      attribute float aGlyph;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uFade;

      varying float vGlyph;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        float h = mod(aHeight + uTime * aSpeed * 0.52, 9.6);
        float hNorm = h / 9.6;
        float coneEnvelope = mix(3.4, 0.55, pow(hNorm, 0.85));
        float r = coneEnvelope + sin(uTime * 0.9 + aAngle * 2.0) * 0.35 + (aRadius - 1.5) * 0.45;
        float theta = aAngle + uTime * (0.28 + aSpeed * 0.22) + hNorm * 2.2;

        vec3 pos = vec3(cos(theta) * r, h + 0.15, sin(theta) * r);
        float sparkle = pow(0.5 + 0.5 * sin(uTime * 3.6 + aAngle * 5.0), 2.5);

        vGlyph = aGlyph;
        vColor = mix(uColorA, uColorB, clamp(hNorm + 0.2 * sin(theta), 0.0, 1.0)) * (0.58 + sparkle * 0.42);
        vAlpha = smoothstep(0.0, 0.12, hNorm) * smoothstep(1.0, 0.82, hNorm) * (0.24 + 0.42 * sparkle) * uFade;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.0, -mvPos.z);
        gl_PointSize = clamp((0.16 + sparkle * 0.11) * uPixelRatio * (310.0 / dist), 1.8, 24.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform vec2 uAtlasGrid;
      varying float vGlyph;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        if (vAlpha <= 0.01) discard;
        float idx = floor(vGlyph + 0.5);
        float col = mod(idx, uAtlasGrid.x);
        float row = floor(idx / uAtlasGrid.x);
        vec2 uv = (vec2(col, row) + clamp(gl_PointCoord, vec2(0.04), vec2(0.96))) / uAtlasGrid;
        vec4 tex = texture2D(uAtlas, uv);
        if (tex.a < 0.08) discard;
        gl_FragColor = vec4(vColor, tex.a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  group.add(dustPoints);

  const update = (elapsed: number, reducedMotion: boolean, galaxyBlend: number) => {
    const t = reducedMotion ? elapsed * 0.22 : elapsed;
    skyMat.uniforms.uTime.value = t;
    skyMat.uniforms.uGalaxyBlend.value = galaxyBlend;
    starMat.uniforms.uTime.value = t;
    starMat.uniforms.uGalaxyBoost.value = galaxyBlend;
    frostMat.uniforms.uTime.value = t;
    frostMat.uniforms.uFade.value = Math.max(0, 1.0 - galaxyBlend * 1.25);
    snowMat.uniforms.uTime.value = t;
    snowMat.uniforms.uFade.value = Math.max(0, 1.0 - galaxyBlend * 1.15);
    dustMat.uniforms.uTime.value = t;
    dustMat.uniforms.uFade.value = Math.max(0, 1.0 - galaxyBlend * 1.25);
    contactMat.opacity = 0.65 * Math.max(0, 1.0 - galaxyBlend * 1.25);

    // Smoothly darken snow terrain into pitch-velvet space, then hide once deep space is complete
    const terrainBright = Math.max(0.0, 1.0 - galaxyBlend * 1.12);
    snowTerrainMat.color.setScalar(terrainBright);
    snowTerrain.mesh.visible = terrainBright > 0.015;
  };

  const setAccentColor = (colorA: string, colorB: string) => {
    skyMat.uniforms.uAuroraA.value.set(colorA);
    skyMat.uniforms.uAuroraB.value.set(colorB);
    frostMat.uniforms.uAccent.value.set(colorA);
    dustMat.uniforms.uColorA.value.set(colorA);
    dustMat.uniforms.uColorB.value.set(colorB);
  };

  const dispose = () => {
    skyGeo.dispose();
    skyMat.dispose();
    starGeo.dispose();
    starMat.dispose();
    snowTerrain.dispose();
    contactTex.dispose();
    contactGeo.dispose();
    contactMat.dispose();
    frostGeo.dispose();
    frostMat.dispose();
    snowGeo.dispose();
    snowMat.dispose();
    dustGeo.dispose();
    dustMat.dispose();
  };

  return { group, update, setAccentColor, dispose };
}
