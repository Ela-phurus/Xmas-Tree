import * as THREE from 'three';
import { GALAXY_CENTER, GALAXY_TILT_X, GALAXY_TILT_Z } from './galaxyMath';

export interface AndromedaNebulaSystem {
  group: THREE.Group;
  update: (elapsed: number, galaxyBlend: number) => void;
  dispose: () => void;
}

function createSoftGlowTexture(
  innerRgba: string,
  midRgba: string,
  outerRgba: string
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, innerRgba);
    grad.addColorStop(0.22, midRgba);
    grad.addColorStop(0.55, outerRgba);
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Volumetric Andromeda (M31 + M32 + M110) Nebula Glow Layer.
 * Smoothly fades in as the exploded ASCII Christmas tree condenses into the galaxy,
 * uniting the ~45,000 ASCII star glyphs with a photographic ivory-gold core bulge,
 * amber-sepia spiral dust contrast, periwinkle-violet outer arms, and companion halos.
 */
export function buildAndromedaNebula(): AndromedaNebulaSystem {
  const group = new THREE.Group();
  group.position.copy(GALAXY_CENTER);

  // Match exact galactic tilt used in SUPERNOVA_GALAXY_GLSL (tiltX first, then tiltZ)
  const tiltedRoot = new THREE.Group();
  tiltedRoot.rotation.order = 'ZXY';
  tiltedRoot.rotation.set(GALAXY_TILT_X, 0, GALAXY_TILT_Z);
  group.add(tiltedRoot);

  // 1. Procedural Sweeping Andromeda Spiral Disk Nebula Plane
  const diskGeo = new THREE.PlaneGeometry(25.5, 22.8, 1, 1);
  diskGeo.rotateX(-Math.PI / 2);

  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float val = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          val += amp * noise(p);
          p = rot * p * 2.05;
          amp *= 0.5;
        }
        return val;
      }

      void main() {
        if (uOpacity <= 0.002) discard;

        // Centered disk coordinates (-1..1), stretched slightly along major axis
        vec2 p = (vUv - 0.5) * 2.0;
        float spin = -uTime * 0.052;
        float cs = cos(spin);
        float sn = sin(spin);
        vec2 rp = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);

        vec2 ellip = vec2(rp.x * 0.92, rp.y * 1.04);
        float r = length(ellip);
        if (r > 1.0) discard;

        float angle = atan(ellip.y, ellip.x);

        // Tightly wound 2-arm Andromeda logarithmic spiral structure + concentric ring modulation
        float spiral = angle - 4.45 * log(r * 10.2 + 0.55);
        float armWave = 0.5 + 0.5 * cos(spiral * 2.0);
        float fineRings = 0.5 + 0.5 * cos(r * 22.0 - angle * 2.0);

        // Organic cosmic cloud turbulence
        float n1 = fbm(rp * 4.5 + vec2(1.7, 3.2));
        float n2 = fbm(rp * 9.5 - vec2(4.1, 2.3));

        // 1. Intense smooth pearlescent ivory-white / cream-gold core bulge
        float coreBulge = exp(-r * 4.6);
        float innerGlow = exp(-r * 2.35) * 0.72;

        // 2. Spiral star-cloud disk envelope with dark warm-amber dust lane carving
        float diskEnv = smoothstep(0.98, 0.14, r) * smoothstep(0.05, 0.24, r);
        // Dark dust lane runs along the concave trough of the spiral arms
        float dustTrough = pow(0.5 + 0.5 * cos(spiral * 2.0 + 1.05 + (n1 - 0.5) * 1.4), 2.4);
        float dustZone = smoothstep(0.14, 0.30, r) * smoothstep(0.74, 0.44, r);
        float dustCarve = 1.0 - dustTrough * dustZone * (0.48 + 0.32 * n2);

        float armDensity = mix(0.45, 1.0, pow(armWave, 1.35)) * mix(0.75, 1.15, fineRings);
        float cloudDensity = diskEnv * armDensity * (0.55 + 0.75 * n1) * dustCarve;

        // 3. Photographic Andromeda color ramp:
        // Core: incandescent ivory-white -> warm cream-gold
        // Mid-disk: warm amber/sepia dust glow & pale honey star clouds
        // Outer rim: periwinkle sapphire blue, soft violet-indigo & delicate magenta nebulae
        vec3 colCore = vec3(1.0, 0.97, 0.91);
        vec3 colWarmInner = vec3(0.92, 0.78, 0.58);
        vec3 colSepia = vec3(0.54, 0.33, 0.21);
        vec3 colOuterBlue = vec3(0.46, 0.58, 0.96);
        vec3 colOuterViolet = vec3(0.56, 0.45, 0.85);
        vec3 colOuterPink = vec3(0.78, 0.44, 0.68);

        vec3 outerTint = mix(colOuterBlue, colOuterViolet, smoothstep(0.35, 0.75, n2));
        outerTint = mix(outerTint, colOuterPink, smoothstep(0.72, 0.92, n1 * n2) * 0.45);

        vec3 diskCol = mix(colWarmInner, outerTint, smoothstep(0.24, 0.70, r));
        // Subtle warm bronze tint along dust borders
        diskCol = mix(diskCol, colSepia, dustTrough * dustZone * 0.42);

        vec3 totalCol =
          colCore * coreBulge * 0.72 +
          mix(colCore, colWarmInner, smoothstep(0.0, 0.38, r)) * innerGlow * 0.48 +
          diskCol * cloudDensity * 0.56;

        float radialEdge = smoothstep(1.0, 0.62, r);
        float alpha = clamp((coreBulge * 0.75 + innerGlow * 0.45 + cloudDensity * 0.58) * radialEdge, 0.0, 0.92);

        gl_FragColor = vec4(totalCol * uOpacity, alpha * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const diskMesh = new THREE.Mesh(diskGeo, diskMat);
  diskMesh.renderOrder = 2;
  tiltedRoot.add(diskMesh);

  // 2. Soft 3D Pearlescent Core Bulge Sprite (gives rich volumetric core depth from every orbit angle)
  const coreTex = createSoftGlowTexture(
    'rgba(255, 253, 246, 0.78)',
    'rgba(246, 224, 186, 0.36)',
    'rgba(196, 152, 104, 0.10)'
  );
  const coreSpriteMat = new THREE.SpriteMaterial({
    map: coreTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreSprite = new THREE.Sprite(coreSpriteMat);
  coreSprite.scale.set(7.6, 4.4, 1);
  coreSprite.renderOrder = 3;
  tiltedRoot.add(coreSprite);

  // 3. Companion Galaxy M32 & M110 Soft Elliptical Halos (matching particle cluster offsets)
  const companionGroup = new THREE.Group();
  tiltedRoot.add(companionGroup);

  const m32Tex = createSoftGlowTexture(
    'rgba(255, 254, 255, 0.85)',
    'rgba(196, 214, 255, 0.42)',
    'rgba(128, 150, 232, 0.08)'
  );
  const m32Mat = new THREE.SpriteMaterial({
    map: m32Tex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const m32Sprite = new THREE.Sprite(m32Mat);
  m32Sprite.position.set(-2.35, 0.78, -4.25);
  m32Sprite.scale.set(1.85, 1.55, 1);
  m32Sprite.renderOrder = 3;
  companionGroup.add(m32Sprite);

  const m110Tex = createSoftGlowTexture(
    'rgba(232, 240, 255, 0.72)',
    'rgba(158, 178, 245, 0.36)',
    'rgba(118, 118, 210, 0.08)'
  );
  const m110Mat = new THREE.SpriteMaterial({
    map: m110Tex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const m110Sprite = new THREE.Sprite(m110Mat);
  m110Sprite.position.set(-0.55, -3.35, 2.15);
  m110Sprite.scale.set(2.3, 3.25, 1);
  m110Sprite.material.rotation = 0.42;
  m110Sprite.renderOrder = 3;
  companionGroup.add(m110Sprite);

  const update = (elapsed: number, galaxyBlend: number) => {
    const visible = galaxyBlend > 0.002;
    group.visible = visible;
    if (!visible) return;

    // Smoothly rise as the ASCII particles settle into Andromeda
    const nebulaFade = THREE.MathUtils.smoothstep(galaxyBlend, 0.12, 1.0);
    diskMat.uniforms.uTime.value = elapsed;
    diskMat.uniforms.uOpacity.value = nebulaFade * 0.92;

    coreSpriteMat.opacity = nebulaFade * 0.76;
    m32Mat.opacity = nebulaFade * 0.72;
    m110Mat.opacity = nebulaFade * 0.68;

    // Match the exact rotation direction & speed in SUPERNOVA_GALAXY_GLSL (-0.028 rad/s)
    companionGroup.rotation.y = -(elapsed * 0.028 + 0.85);
  };

  const dispose = () => {
    diskGeo.dispose();
    diskMat.dispose();
    coreTex.dispose();
    coreSpriteMat.dispose();
    m32Tex.dispose();
    m32Mat.dispose();
    m110Tex.dispose();
    m110Mat.dispose();
  };

  return { group, update, dispose };
}
