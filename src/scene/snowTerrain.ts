import * as THREE from 'three';

/**
 * Deterministic snow terrain elevation function.
 * Keeps the central plaza (r < 4.5) nearly flat so the tree stump and gift pile
 * ground naturally, then rises into soft wind-sculpted winter snowdrifts outward.
 */
export function getSnowGroundHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const plazaBlend = THREE.MathUtils.smoothstep(r, 3.8, 12.5);
  const outerRim = THREE.MathUtils.smoothstep(r, 11.0, 28.0);

  const drift1 = Math.sin(x * 0.16 + z * 0.12) * 0.36;
  const drift2 = Math.cos(x * 0.27 - z * 0.21 + 1.1) * 0.22;
  const ripple = Math.sin(x * 0.72 + z * 0.48) * 0.045;

  // Gentle bowl rise toward the outer Zurich perimeter
  const rimLift = outerRim * 0.55;
  return plazaBlend * (drift1 + drift2 + ripple + rimLift);
}

function createSnowAlbedoAndBump(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;

  // Albedo canvas — natural moonlit powdery snow with subtle wind-swept tone variation
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  // Bump canvas — soft drifts + crisp fine snow crystals
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    cCtx.fillStyle = '#aebfd4';
    cCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Subtle wind-swept snow ripples (sastrugi)
    for (let i = 0; i < 64; i++) {
      const y = (i / 64) * size;
      const grad = cCtx.createLinearGradient(0, y, 0, y + 18);
      grad.addColorStop(0, 'rgba(225, 236, 248, 0.0)');
      grad.addColorStop(0.5, 'rgba(225, 236, 248, 0.08)');
      grad.addColorStop(1, 'rgba(130, 152, 180, 0.05)');
      cCtx.fillStyle = grad;
      cCtx.fillRect(0, y, size, 18);

      const bGrad = bCtx.createLinearGradient(0, y, 0, y + 16);
      bGrad.addColorStop(0, 'rgba(190, 190, 190, 0.0)');
      bGrad.addColorStop(0.5, 'rgba(215, 215, 215, 0.16)');
      bGrad.addColorStop(1, 'rgba(95, 95, 95, 0.12)');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(0, y, size, 16);
    }

    // Fine powdery snow grain & crystalline micro-facets
    let seed = 424242;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 9500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const s = 1 + rand() * 2.2;
      const bright = rand() > 0.45;
      cCtx.fillStyle = bright
        ? `rgba(236, 244, 255, ${(0.06 + rand() * 0.14).toFixed(3)})`
        : `rgba(122, 145, 176, ${(0.04 + rand() * 0.1).toFixed(3)})`;
      cCtx.fillRect(x, y, s, s);

      const bv = bright ? Math.floor(155 + rand() * 95) : Math.floor(65 + rand() * 65);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, s, s);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.max(1, Math.min(maxAnisotropy, 8));

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 14);
  bumpMap.anisotropy = Math.max(1, Math.min(maxAnisotropy, 8));

  return { map, bumpMap };
}

export interface SnowTerrainResult {
  mesh: THREE.Mesh;
  dispose: () => void;
}

export function createSnowTerrain(maxAnisotropy: number): SnowTerrainResult {
  const radius = 56;
  const segments = 96;
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cCenter = new THREE.Color('#70849c');
  const cMid = new THREE.Color('#536780');
  const cOuter = new THREE.Color('#1c2839');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getSnowGroundHeight(x, z);
    pos.setY(i, y);

    // Subtle vertex color shading: softer moonlit snow near tree plaza, deeper night snow further out
    const r = Math.hypot(x, z);
    const t1 = THREE.MathUtils.smoothstep(r, 2.5, 16.0);
    const t2 = THREE.MathUtils.smoothstep(r, 14.0, 44.0);
    tmp.copy(cCenter).lerp(cMid, t1).lerp(cOuter, t2);
    // Slight bright highlight on drift crests
    const crestLift = THREE.MathUtils.clamp(y * 0.12, -0.05, 0.1);
    colors[i * 3] = THREE.MathUtils.clamp(tmp.r + crestLift, 0, 1);
    colors[i * 3 + 1] = THREE.MathUtils.clamp(tmp.g + crestLift, 0, 1);
    colors[i * 3 + 2] = THREE.MathUtils.clamp(tmp.b + crestLift * 1.1, 0, 1);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const { map, bumpMap } = createSnowAlbedoAndBump(maxAnisotropy);

  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.14,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.04,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  const dispose = () => {
    geo.dispose();
    mat.dispose();
    map.dispose();
    bumpMap.dispose();
  };

  return { mesh, dispose };
}
