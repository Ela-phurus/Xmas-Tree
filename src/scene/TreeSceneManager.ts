import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createAsciiAtlasTexture } from './asciiAtlas';
import { buildAsciiTree } from './asciiTreeBuilder';
import { buildMetallicRedStar } from './metallicStar';
import { buildNordicEnvironment } from './environmentAndSnow';
import { buildAndromedaNebula } from './andromedaNebula';
import { createFireworksSystem } from './fireworksSystem';
import {
  DEFAULT_CAMERA_POSITION,
  DEFAULT_CAMERA_TARGET,
  GALAXY_CAMERA_POSITION,
  GALAXY_CAMERA_TARGET,
  SHIMMER_THEMES,
  type FireworkPhase,
  type GalaxyPhase,
  type ShimmerMode,
} from '../types/scene';

export interface SceneCallbacks {
  onFireworkPhaseChange?: (phase: FireworkPhase) => void;
  onGalaxyPhaseChange?: (phase: GalaxyPhase) => void;
  onContextLost?: (lost: boolean) => void;
}

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignetteStrength: { value: 0.46 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignetteStrength;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      float vignette = smoothstep(0.86, 0.22, dist);
      vec3 col = tex.rgb * mix(1.0 - uVignetteStrength, 1.0, vignette);
      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class TreeSceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private isSoftwareGl: boolean;
  private reducedMotion: boolean;
  private disposed = false;
  private contextLost = false;
  private frameId = 0;

  private clock = new THREE.Clock();
  private elapsed = 0;

  private treeSystem: ReturnType<typeof buildAsciiTree>;
  private starSystem: ReturnType<typeof buildMetallicRedStar>;
  private envSystem: ReturnType<typeof buildNordicEnvironment>;
  private nebulaSystem: ReturnType<typeof buildAndromedaNebula>;
  private fireworksSystem: ReturnType<typeof createFireworksSystem>;
  private atlasTexture: THREE.CanvasTexture;
  private envRenderTarget: THREE.WebGLRenderTarget;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private warmFill: THREE.PointLight;
  private shimmerLight: THREE.PointLight;
  private supernovaLight: THREE.PointLight;

  // Supernova -> Galaxy state machine
  private galaxyPhase: GalaxyPhase = 'tree';
  private supernovaTime = 0;
  private reassembleProgress = 0;

  // Damped camera transitions
  private transitionActive = false;
  private desiredCamPos = new THREE.Vector3();
  private desiredTarget = new THREE.Vector3();

  private callbacks: SceneCallbacks;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const pixelRatio = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Deeper midnight winter cosmos (~20% darker background & horizon fog)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#010307');
    this.scene.fog = new THREE.FogExp2('#02060d', 0.021);

    // Subtle low-intensity procedural environment map for snow sheen
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.17;
    pmremGenerator.dispose();

    // Responsive camera framing
    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.1, 160);
    const initialPos = this.getResponsivePosition(
      DEFAULT_CAMERA_POSITION,
      DEFAULT_CAMERA_TARGET,
      aspect
    );
    this.camera.position.copy(initialPos);

    // OrbitControls — free 360° rotation + zoom + touch pinch
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...DEFAULT_CAMERA_TARGET);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.panSpeed = 0.55;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.9;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 32.0;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.488;
    this.controls.autoRotate = !this.isSoftwareGl && !this.reducedMotion;
    this.controls.autoRotateSpeed = 0.65;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.transitionActive = false;
    });

    // Restrained Nocturnal Moonlight Lighting Rig (~20% deeper night tone)
    this.hemiLight = new THREE.HemisphereLight('#5f8bc0', '#060c16', 0.38);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#b4cfe9', 0.85);
    this.keyLight.position.set(11.0, 18.0, 12.0);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 48;
    const d = 14.0;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#5593e0', 0.44);
    this.rimLight.position.set(-12.0, 10.0, -14.0);
    this.scene.add(this.rimLight);

    this.warmFill = new THREE.PointLight('#f5c989', 0.92, 11.0, 1.8);
    this.warmFill.position.set(0, 1.9, 1.2);
    this.scene.add(this.warmFill);

    this.shimmerLight = new THREE.PointLight('#7dd3fc', 1.25, 12.0, 1.7);
    this.shimmerLight.position.set(2.2, 4.5, 2.2);
    this.scene.add(this.shimmerLight);

    // Supernova core detonation flash & cosmic nucleus glow light
    this.supernovaLight = new THREE.PointLight('#ffe8b6', 0.0, 26.0, 1.4);
    this.supernovaLight.position.set(0, 4.55, 0);
    this.scene.add(this.supernovaLight);

    // Build Procedural 128-Glyph ASCII Atlas & 3D Subsystems
    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const atlas = createAsciiAtlasTexture(maxAnisotropy);
    this.atlasTexture = atlas.texture;

    this.envSystem = buildNordicEnvironment(this.atlasTexture, pixelRatio, maxAnisotropy);
    this.scene.add(this.envSystem.group);

    this.nebulaSystem = buildAndromedaNebula();
    this.scene.add(this.nebulaSystem.group);

    this.treeSystem = buildAsciiTree(this.atlasTexture, pixelRatio);
    this.treeSystem.material.uniforms.uReducedMotion.value = this.reducedMotion ? 1.0 : 0.0;
    this.scene.add(this.treeSystem.group);

    this.starSystem = buildMetallicRedStar(this.atlasTexture, pixelRatio);
    this.scene.add(this.starSystem.group);

    this.fireworksSystem = createFireworksSystem(this.atlasTexture, pixelRatio);
    this.scene.add(this.fireworksSystem.group);

    // Calibrated Cinematic Post-Processing
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(pixelRatio);
      this.composer.setSize(width, height);

      const renderPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(renderPass);

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.48,
        0.5,
        0.72
      );
      this.composer.addPass(this.bloomPass);

      const gradePass = new ShaderPass(CinematicGradeShader);
      this.composer.addPass(gradePass);

      const outputPass = new OutputPass();
      this.composer.addPass(outputPass);

      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.clock.start();
    this.tick();
  }

  private getResponsivePosition(
    basePos: [number, number, number],
    baseTarget: [number, number, number],
    aspect: number
  ): THREE.Vector3 {
    const pos = new THREE.Vector3(...basePos);
    if (aspect < 0.85) {
      const pull = THREE.MathUtils.clamp(0.95 / Math.max(aspect, 0.42), 1.0, 1.55);
      const tgt = new THREE.Vector3(...baseTarget);
      pos.sub(tgt).multiplyScalar(pull).add(tgt);
    }
    return pos;
  }

  private setGalaxyPhase(next: GalaxyPhase) {
    if (next !== this.galaxyPhase) {
      this.galaxyPhase = next;
      this.callbacks.onGalaxyPhaseChange?.(next);
    }
  }

  private handleContextLost = (event: Event) => {
    event.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    this.callbacks.onContextLost?.(false);
    this.tick();
  };

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const pixelRatio = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, 2);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);

    if (this.composer) {
      this.composer.setPixelRatio(pixelRatio);
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }

    this.treeSystem.material.uniforms.uPixelRatio.value = pixelRatio;
  }

  public setShimmerMode(mode: ShimmerMode) {
    const theme = SHIMMER_THEMES.find((t) => t.id === mode) ?? SHIMMER_THEMES[0];
    const u = this.treeSystem.material.uniforms;
    u.uThemeMode.value = theme.shaderMode;
    u.uShimmerColorA.value.set(theme.colorA);
    u.uShimmerColorB.value.set(theme.colorB);
    u.uShimmerSpeed.value = theme.speed;

    this.shimmerLight.color.set(theme.accentLight);
    this.envSystem.setAccentColor(theme.colorA, theme.colorB);
  }

  public setAutoRotate(enabled: boolean) {
    this.controls.autoRotate = enabled && !this.isSoftwareGl;
  }

  public getIsSoftwareGl(): boolean {
    return this.isSoftwareGl;
  }

  public getDefaultAutoRotate(): boolean {
    return !this.isSoftwareGl && !this.reducedMotion;
  }

  public triggerFireworks() {
    this.fireworksSystem.trigger(this.camera);
    this.callbacks.onFireworkPhaseChange?.('launching');
  }

  public triggerSupernova() {
    // Launch or replay the Big Bang -> Spiral Milky Way transformation
    this.supernovaTime = 0.001;
    this.reassembleProgress = 0;
    this.setGalaxyPhase('exploding');

    // Gently frame the cosmic explosion & spiral galaxy
    const aspect = this.camera.aspect || 1;
    this.desiredCamPos.copy(
      this.getResponsivePosition(GALAXY_CAMERA_POSITION, GALAXY_CAMERA_TARGET, aspect)
    );
    this.desiredTarget.set(...GALAXY_CAMERA_TARGET);
    this.transitionActive = true;
  }

  public resetAll() {
    // 1. Clear any active fireworks
    this.fireworksSystem.clear();
    this.callbacks.onFireworkPhaseChange?.('idle');

    // 2. Restore default shimmer palette & auto-rotate
    this.setShimmerMode('aurora');
    this.setAutoRotate(this.getDefaultAutoRotate());

    // 3. Smoothly reassemble tree if exploded into galaxy
    if (this.supernovaTime > 0 || this.galaxyPhase !== 'tree') {
      this.reassembleProgress = 0;
      this.setGalaxyPhase('reassembling');
    }

    // 4. Smoothly glide camera back to default overview
    const aspect = this.camera.aspect || 1;
    this.desiredCamPos.copy(
      this.getResponsivePosition(DEFAULT_CAMERA_POSITION, DEFAULT_CAMERA_TARGET, aspect)
    );
    this.desiredTarget.set(...DEFAULT_CAMERA_TARGET);
    this.transitionActive = true;
  }

  private afterDraw(cb: () => void) {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed || this.contextLost) return;

    const delta = Math.min(this.clock.getDelta(), 0.08);
    this.elapsed += delta;

    // Advance Supernova -> Andromeda Galaxy state machine (~30% slower, weightier choreography)
    if (this.galaxyPhase === 'exploding' || this.galaxyPhase === 'galaxy') {
      this.supernovaTime += delta;
      if (this.galaxyPhase === 'exploding' && this.supernovaTime >= 7.45) {
        this.setGalaxyPhase('galaxy');
      }
    } else if (this.galaxyPhase === 'reassembling') {
      this.reassembleProgress += delta / 1.35;
      if (this.reassembleProgress >= 1.0) {
        this.supernovaTime = 0;
        this.reassembleProgress = 0;
        this.setGalaxyPhase('tree');
      }
    }

    const rawGalaxyBlend =
      this.supernovaTime > 0
        ? THREE.MathUtils.smoothstep(this.supernovaTime, 2.4, 6.9)
        : 0;
    const reassembleEase =
      this.galaxyPhase === 'reassembling'
        ? this.reassembleProgress * this.reassembleProgress * (3 - 2 * this.reassembleProgress)
        : 0;
    const galaxyBlend = rawGalaxyBlend * (1 - reassembleEase);

    // Allow freer vertical camera orbiting when viewing the 3D spiral galaxy in space
    this.controls.maxPolarAngle = THREE.MathUtils.lerp(
      Math.PI * 0.488,
      Math.PI * 0.82,
      galaxyBlend
    );

    if (this.transitionActive) {
      const lambda = 4.2;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.desiredCamPos.x,
        lambda,
        delta
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.desiredCamPos.y,
        lambda,
        delta
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.desiredCamPos.z,
        lambda,
        delta
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.desiredTarget.x,
        lambda,
        delta
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.desiredTarget.y,
        lambda,
        delta
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.desiredTarget.z,
        lambda,
        delta
      );

      if (
        this.camera.position.distanceToSquared(this.desiredCamPos) < 0.002 &&
        this.controls.target.distanceToSquared(this.desiredTarget) < 0.002
      ) {
        this.camera.position.copy(this.desiredCamPos);
        this.controls.target.copy(this.desiredTarget);
        this.transitionActive = false;
      }
    }

    this.controls.update();

    const orbitRate = this.reducedMotion ? 0.15 : 0.65;
    const lightAngle = this.elapsed * orbitRate;
    const lightY = 4.2 + Math.sin(this.elapsed * 0.9 * (this.reducedMotion ? 0.2 : 1)) * 2.2;
    this.shimmerLight.position.set(
      Math.cos(lightAngle) * 3.1,
      lightY,
      Math.sin(lightAngle) * 3.1
    );

    // Coordinate scene lights between alpine winter night and deep-space Andromeda cosmos
    const treeLightFactor = 1.0 - galaxyBlend * 0.92;
    this.hemiLight.intensity = 0.38 * treeLightFactor;
    this.keyLight.intensity = 0.85 * treeLightFactor;
    this.rimLight.intensity = 0.44 * treeLightFactor;
    this.warmFill.intensity = 0.92 * treeLightFactor;
    this.shimmerLight.intensity = 1.25 * treeLightFactor;

    if (this.supernovaTime > 0) {
      const flash = Math.exp(-Math.pow((this.supernovaTime - 0.76) / 0.50, 2.0));
      this.supernovaLight.intensity = (flash * 9.0 + galaxyBlend * 0.65) * (1 - reassembleEase);
    } else {
      this.supernovaLight.intensity = 0;
    }

    // Update Tree, Metallic Star, Andromeda Nebula, Environment & Fireworks shaders
    const treeU = this.treeSystem.material.uniforms;
    treeU.uTime.value = this.elapsed;
    treeU.uSupernovaTime.value = this.supernovaTime;
    treeU.uReassemble.value = this.reassembleProgress;

    this.starSystem.update(
      this.elapsed,
      this.reducedMotion,
      this.supernovaTime,
      this.reassembleProgress
    );
    this.nebulaSystem.update(this.elapsed, galaxyBlend);
    this.envSystem.update(this.elapsed, this.reducedMotion, galaxyBlend);
    this.fireworksSystem.update(
      delta,
      this.elapsed,
      this.camera,
      this.callbacks.onFireworkPhaseChange
    );

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();
    this.treeSystem.dispose();
    this.starSystem.dispose();
    this.nebulaSystem.dispose();
    this.envSystem.dispose();
    this.fireworksSystem.dispose();
    this.atlasTexture.dispose();
    this.envRenderTarget.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
