import {
  ACESFilmicToneMapping, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh,
  PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer, BackSide,
  PCFShadowMap, MathUtils, Box3,
} from 'three';
import { cameraLimit } from '../game/camera';
import { wrapAngle, type RoverState } from '../game/drive';
import type { Rock } from '../world/obstacles';
import { groundHeight } from '../world/terrain';
import { TerrainChunks } from './chunks';
import { DustTrail } from './dust';
import { createRelay, RoverModel } from './models';

const sunDirection = new Vector3(-0.22, 0.15, -0.96).normalize();
const horizon = new Color(0xdab197);

function makeSky(): Mesh {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: horizon },
      zenith: { value: new Color(0x547f93) },
      sunDirection: { value: sunDirection },
    },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 zenith;
      uniform vec3 sunDirection;
      varying vec3 ray;
      void main() {
        vec3 direction = normalize(ray);
        float altitude = smoothstep(0.0, 0.28, direction.y);
        float towardSun = max(dot(direction, sunDirection), 0.0);
        vec3 color = mix(horizon, zenith, altitude);
        color += vec3(0.45, 0.23, 0.10) * pow(towardSun, 48.0);
        color += vec3(4.5, 2.5, 0.9) * smoothstep(0.9993, 0.9996, towardSun);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new Mesh(new SphereGeometry(244, 24, 12), material);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  return sky;
}

export class GameScene {
  readonly canvas: HTMLCanvasElement;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(56, 1, 0.14, 260);
  private readonly renderer: WebGLRenderer;
  private readonly chunks: TerrainChunks;
  private readonly dust: DustTrail;
  private readonly relayBounds: Box3[] = [];
  private readonly rover = new RoverModel();
  private readonly sky = makeSky();
  private readonly sun = new DirectionalLight(0xffd5a2, 2.35);
  private readonly shadowCenter = new Vector3(Infinity, Infinity, Infinity);
  private readonly desiredCamera = new Vector3();
  private readonly desiredTarget = new Vector3();
  private readonly cameraTarget = new Vector3();
  private readonly cameraOrigin = new Vector3();
  private readonly heightAt = (x: number, z: number) => groundHeight(x, z, this.seed);
  private orbitYaw = 0;
  private orbitPitch = 0.39;
  private viewYaw = 0;
  private viewPitch = 0.39;
  private cameraDistance = 0;
  private cameraPadding = 0.34;
  private firstFrame = true;

  constructor(mount: HTMLElement, private readonly seed: number) {
    const compact = matchMedia('(any-pointer: coarse)').matches;
    this.renderer = new WebGLRenderer({ antialias: !compact, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, compact ? 1.35 : 1.65));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', 'Üç boyutlu Kızıl Düzlük arazisi');
    mount.append(this.canvas);

    this.scene.fog = new Fog(horizon, compact ? 57 : 69, compact ? 126 : 190);
    this.scene.add(new HemisphereLight(0xffeddb, 0x594033, 2.3), this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(compact ? 512 : 1024, compact ? 512 : 1024);
    this.sun.shadow.camera.left = -12;
    this.sun.shadow.camera.right = 12;
    this.sun.shadow.camera.top = 12;
    this.sun.shadow.camera.bottom = -12;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 58;
    this.sun.shadow.normalBias = 0.045;

    const terrain = new Group();
    const relay = createRelay(seed);
    relay.updateMatrixWorld(true);
    relay.traverse((part) => {
      if (part instanceof Mesh) this.relayBounds.push(new Box3().setFromObject(part));
    });
    this.dust = new DustTrail(compact ? 32 : 48, seed);
    this.scene.add(terrain, this.sky, this.rover.group, relay, this.dust.points);
    this.chunks = new TerrainChunks(terrain, seed, compact ? 2 : 3);
    const resize = () => {
      const width = Math.max(mount.clientWidth, 1);
      const height = Math.max(mount.clientHeight, 1);
      this.camera.aspect = width / height;
      this.camera.fov = this.camera.aspect < 1 ? 66 : 56;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height, false);
      const spread = Math.tan(MathUtils.degToRad(this.camera.fov) / 2);
      this.cameraPadding = Math.max(0.34, this.camera.near * spread * Math.hypot(1, this.camera.aspect) + 0.08);
      this.dust.resize(height * this.renderer.getPixelRatio() / (2 * spread));
    };
    new ResizeObserver(resize).observe(mount);
    resize();
  }

  orbit(dx: number, dy: number): void {
    this.orbitYaw = wrapAngle(this.orbitYaw - dx * 0.008);
    this.orbitPitch = MathUtils.clamp(this.orbitPitch + dy * 0.005, 0.16, 1.1);
  }

  centerCamera(): void {
    this.orbitYaw = 0;
    this.orbitPitch = 0.39;
  }

  draw(rover: RoverState, dt: number, rocks: readonly Rock[]): void {
    this.chunks.update(rover.x, rover.z);
    this.rover.update(rover, this.seed, dt);
    this.dust.update(rover, dt);
    const anchor = this.rover.group.position;
    if (this.shadowCenter.distanceToSquared(anchor) > 0.25) {
      this.shadowCenter.copy(anchor);
      this.sun.target.position.copy(anchor);
      this.sun.position.copy(anchor).addScaledVector(sunDirection, 30);
    }

    const damping = this.firstFrame ? 1 : 1 - Math.exp(-11 * dt);
    this.viewYaw = wrapAngle(this.viewYaw + wrapAngle(rover.yaw + this.orbitYaw - this.viewYaw) * damping);
    this.viewPitch += (this.orbitPitch - this.viewPitch) * damping;
    const yaw = this.viewYaw;
    const distance = this.camera.aspect < 1 ? 9.8 : 11.7;
    const reach = Math.cos(this.viewPitch) * distance;
    this.desiredCamera.set(
      anchor.x + Math.sin(yaw) * reach,
      anchor.y + 0.9 + Math.sin(this.viewPitch) * distance,
      anchor.z + Math.cos(yaw) * reach,
    );
    this.desiredTarget.set(anchor.x - Math.sin(yaw) * 2, anchor.y + 1.75, anchor.z - Math.cos(yaw) * 2);
    this.cameraOrigin.set(anchor.x, anchor.y + 1.52, anchor.z);
    const distanceToGoal = this.cameraOrigin.distanceTo(this.desiredCamera);
    const limit = cameraLimit(this.cameraOrigin, this.desiredCamera, this.heightAt, rocks, this.relayBounds, this.cameraPadding);
    const allowed = distanceToGoal * limit;
    const recovery = 1 - Math.exp(-5 * dt);
    this.cameraDistance = this.firstFrame || allowed < this.cameraDistance
      ? allowed
      : this.cameraDistance + (allowed - this.cameraDistance) * recovery;
    this.camera.position.lerpVectors(this.cameraOrigin, this.desiredCamera, this.cameraDistance / distanceToGoal);

    this.firstFrame = false;
    this.cameraTarget.lerp(this.desiredTarget, damping);
    this.camera.lookAt(this.cameraTarget);
    this.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }
}
