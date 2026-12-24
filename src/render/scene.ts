import {
  ACESFilmicToneMapping, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh,
  PerspectiveCamera, Scene, Vector3, WebGLRenderer,
  PCFShadowMap, MathUtils, Box3,
} from 'three';
import { cameraLimit } from '../game/camera';
import { wrapAngle, type RoverState } from '../game/drive';
import { RELAYS, type Rock } from '../world/obstacles';
import { groundHeight } from '../world/terrain';
import { TerrainChunks } from './chunks';
import { DustTrail } from './dust';
import { createRelay } from './relay';
import { RoverModel } from './rover';
import { ResourceModels } from './resources';
import type { Resource } from '../game/supplies';
import { horizon, makeSky } from './sky';
import { sunAngle } from '../game/clock';

const nightHaze = new Color(0x394669);
const morning = new Color(0xff884a);
const noon = new Color(0xffd1a1);
const daySky = new Color(0xfff3ef);
const dayGround = new Color(0xc38b70);

export class GameScene {
  readonly canvas: HTMLCanvasElement;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(56, 1, 0.14, 260);
  private readonly renderer: WebGLRenderer;
  private readonly chunks: TerrainChunks;
  private readonly dust: DustTrail;
  private readonly relayBounds: Box3[] = [];
  private readonly relays: Group[];
  private activeCount = -1;
  private readonly rover: RoverModel;
  private readonly resources: ResourceModels;
  private readonly sky: ReturnType<typeof makeSky>;
  private readonly ambient = new HemisphereLight(0xfff3ef, 0xc38b70, 1.65);
  private readonly fill = new DirectionalLight(0xc9e6ff, 0.93);
  private readonly sunDirection = new Vector3();
  private readonly sun = new DirectionalLight(0xffd1a1, 3.18);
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
    this.rover = new RoverModel(compact);
    this.resources = new ResourceModels(seed);
    this.scene.add(this.resources.group);
    this.sky = makeSky(seed);
    this.renderer = new WebGLRenderer({ antialias: !compact, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, compact ? 1.35 : 1.65));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', 'Üç boyutlu Kızıl Düzlük arazisi');
    mount.append(this.canvas);

    this.scene.fog = new Fog(horizon, compact ? 85 : 69, compact ? 128 : 190);
    this.fill.position.set(0.66, 0.42, 0.82);
    this.scene.add(this.ambient, this.fill, this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(compact ? 512 : 1024, compact ? 512 : 1024);
    this.sun.shadow.camera.left = -12;
    this.sun.shadow.camera.right = 12;
    this.sun.shadow.camera.top = 12;
    this.sun.shadow.camera.bottom = -12;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 58;
    this.sun.shadow.normalBias = 0.022;
    this.sun.shadow.bias = -0.00018;

    const terrain = new Group();
    this.relays = RELAYS.map(site => {
      const relay = createRelay(seed, site);
      relay.updateMatrixWorld(true);
      relay.traverse(part => {
        if (part instanceof Mesh) this.relayBounds.push(new Box3().setFromObject(part));
      });
      return relay;
    });
    this.dust = new DustTrail(compact ? 32 : 48, seed);
    this.scene.add(terrain, this.sky, this.rover.group, ...this.relays, this.dust.points);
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

  private updateLighting(tick: number, anchor: Vector3): void {
    const angle = sunAngle(tick);
    const height = Math.sin(angle);
    const east = Math.cos(angle);
    const day = MathUtils.smoothstep(height, -0.15, 0.23);
    const light = MathUtils.smoothstep(height, 0, 0.4);
    const uniforms = this.sky.material.uniforms;
    uniforms.daylight.value = day;
    uniforms.sunDirection.value.set(-0.27 * east, height * 0.78, -east).normalize();
    uniforms.horizon.value.copy(nightHaze).lerp(horizon, day);
    if (this.scene.fog instanceof Fog) this.scene.fog.color.copy(uniforms.horizon.value);
    this.ambient.color.setHex(0x748edb).lerp(daySky, day);
    this.ambient.groundColor.setHex(0x524568).lerp(dayGround, day);
    this.ambient.intensity = 0.85 + 0.8 * day;
    this.fill.intensity = 0.19 + 0.74 * day;
    this.sun.intensity = 3.18 * light;
    this.sun.color.copy(morning).lerp(noon, light);
    this.sun.visible = light > 0;
    this.rover.setHeadlights(1 - MathUtils.smoothstep(height, -0.08, 0.12));
    this.sunDirection.set(-0.77 * east, Math.max(0.16, height * 0.87), -0.46 * east).normalize();
    if (this.shadowCenter.distanceToSquared(anchor) > 0.25) this.shadowCenter.copy(anchor);
    this.sun.target.position.copy(this.shadowCenter);
    this.sun.position.copy(this.shadowCenter).addScaledVector(this.sunDirection, 30);
  }

  draw(rover: RoverState, dt: number, rocks: readonly Rock[], sites: readonly Resource[], collected: ReadonlySet<number>, repaired: ReadonlySet<string>, tick: number): void {
    if (this.activeCount !== repaired.size) {
      this.activeCount = repaired.size;
      this.relays.forEach((relay, i) => {
        const active = repaired.has(RELAYS[i].id);
        relay.traverse(part => {
          if (part instanceof Mesh && part.material.isMeshBasicMaterial) part.material.color.setHex(active ? 0x66ffda : 0xff691b);
        });
      });
    }
    for (const relay of this.relays) {
      const dx = relay.position.x - rover.x;
      const dz = relay.position.z - rover.z;
      relay.visible = dx * dx + dz * dz < (this.scene.fog instanceof Fog ? this.scene.fog.far + 16 : this.camera.far) ** 2;
    }
    this.resources.update(sites, collected);
    this.chunks.update(rover.x, rover.z, rover.yaw);
    this.rover.update(rover, this.seed, dt);
    this.dust.update(rover, dt);
    const anchor = this.rover.group.position;
    this.updateLighting(tick, anchor);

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
