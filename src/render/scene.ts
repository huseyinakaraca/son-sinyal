import {
  ACESFilmicToneMapping, BufferGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, Material, Mesh,
  PerspectiveCamera, Scene, Vector3, WebGLRenderer,
  PCFShadowMap, MathUtils, Box3,
} from 'three';
import { cameraLimit } from '../game/camera';
import { wrapAngle, type RoverState } from '../game/drive';
import { RELAYS, type Rock } from '../world/obstacles';
import type { SolidCylinder } from '../world/landmarks';
import { structuresForSeed } from '../world/structures';
import { BIOMES, biomeAt, biomeWeights } from '../world/biomes';
import { groundHeight } from '../world/terrain';
import { TerrainChunks } from './chunks';
import { DustTrail } from './dust';
import { DroneModel } from './drones';
import { CombatFx } from './combatFx';
import { WeatherFx } from './weatherFx';
import type { CombatEvent, CombatState } from '../game/combat';
import type { WeatherState } from '../game/weather';
import { WEATHER_SPECS } from '../game/weatherConfig';
import { DRAW_ENEMY_RANGE, ENEMY_SPAWNS } from '../game/combatConfig';
import { createRelay } from './relay';
import { animateBiomeLandmarks, createBiomeLandmarks } from './landmarks';
import { createStructureModel, setStructureNight, syncStructureStates } from './structures';
import { RoadsideProps } from './props';
import { RoverModel } from './rover';
import { ResourceModels } from './resources';
import type { Resource, SupplyState } from '../game/supplies';
import { horizon, makeSky } from './sky';
import { sunAngle } from '../game/clock';
import { resolveQualityProfile, type Quality, type QualityProfile } from '../game/settings';
import { maxDurabilityFor, type InstalledModules } from '../game/upgrades';

const nightHaze = new Color(0x394669);
const morning = new Color(0xff884a);
const noon = new Color(0xffd1a1);
const biomeFogTarget = new Color();
const biomeSkyTarget = new Color();
const biomeGroundTarget = new Color();
const biomeRidgeTarget = new Color();
const biomeTemp = new Color();
const BIOME_RIDGE_HEX = {
  kizil: 0x9c4e34,
  kristal: 0x4c4078,
  kara: 0x3b2a27,
  kuzey: 0x7da2bd,
} as const;

export class GameScene {
  readonly canvas: HTMLCanvasElement;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(56, 1, 0.14, 260);
  private readonly renderer: WebGLRenderer;
  private readonly chunks: TerrainChunks;
  private readonly dust: DustTrail;
  private readonly relayBounds: Box3[] = [];
  private readonly relays: Group[];
  private readonly structures: Group[];
  private readonly landmarks: Group[];
  private readonly props: RoadsideProps;
  private readonly drones = new Map<string, DroneModel>();
  private readonly combatFx = new CombatFx();
  private readonly weatherFx: WeatherFx;
  private lowQuality = false;
  private appliedProfile: QualityProfile | null = null;
  private baseFogNear = 69;
  private baseFogFar = 190;
  private activeCount = -1;
  private baseFov = 56;
  private readonly relayBeamProgress = new Map<string, number>();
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
  private shakeIntensity = 0;
  private shakeTime = 0;
  private cameraDistance = 0;
  private cameraPadding = 0.34;
  private firstFrame = true;
  private nightFactor = 0;
  private lastNightFactor = -1;
  private lastStructureMask = -1;
  private chargeTime = 0;
  private compact = false;
  private reduced = false;
  private cinematic = false;
  private menuTime = 0;
  private menuShift = 0;
  private settle = 0;
  private viewWidth = 1;
  private viewHeight = 1;
  private readonly resizeObserver: ResizeObserver;
  private refit = () => {};

  constructor(mount: HTMLElement, private readonly seed: number, quality: Quality = 'high') {
    const compact = matchMedia('(any-pointer: coarse)').matches;
    this.compact = compact;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.rover = new RoverModel(false);
    this.resources = new ResourceModels(seed);
    this.scene.add(this.resources.group);
    this.sky = makeSky(seed);
    this.renderer = new WebGLRenderer({ antialias: !compact, powerPreference: compact ? 'default' : 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', 'Üç boyutlu Kızıl Düzlük arazisi');
    mount.append(this.canvas);

    this.baseFogNear = 72;
    this.baseFogFar = 168;
    this.scene.fog = new Fog(horizon, this.baseFogNear, this.baseFogFar);
    this.weatherFx = new WeatherFx(compact ? 140 : 240);
    this.scene.add(this.weatherFx.points);
    this.fill.position.set(0.66, 0.42, 0.82);
    this.scene.add(this.ambient, this.fill, this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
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
    this.structures = structuresForSeed(seed).map(site => {
      const model = createStructureModel(site);
      model.updateMatrixWorld(true);
      model.traverse(part => {
        if (part instanceof Mesh) this.relayBounds.push(new Box3().setFromObject(part));
      });
      return model;
    });
    this.props = new RoadsideProps(seed);
    this.landmarks = createBiomeLandmarks(seed);
    const droneGroups: Group[] = [];
    ENEMY_SPAWNS.forEach((spawn, index) => {
      const model = new DroneModel(spawn.kind, index * 1.15);
      this.drones.set(spawn.id, model);
      droneGroups.push(model.group);
    });
    this.scene.add(terrain, this.sky, this.rover.group, ...this.relays, ...this.structures, ...this.landmarks, this.props.group, ...droneGroups, this.combatFx.group, this.dust.points);
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.chunks = new TerrainChunks(terrain, seed, 3, maxAniso);
    const resize = () => {
      const width = Math.max(mount.clientWidth, 1);
      const height = Math.max(mount.clientHeight, 1);
      this.camera.aspect = width / height;
      this.baseFov = this.camera.aspect < 1 ? 66 : 56;
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
      this.viewWidth = width;
      this.viewHeight = height;
      this.renderer.setSize(width, height, false);
      const spread = Math.tan(MathUtils.degToRad(this.camera.fov) / 2);
      this.cameraPadding = Math.max(0.34, this.camera.near * spread * Math.hypot(1, this.camera.aspect) + 0.08);
      this.dust.resize(height * this.renderer.getPixelRatio() / (2 * spread));
    };
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(mount);
    this.refit = resize;
    this.setQuality(quality);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    this.scene.traverse(obj => {
      if ('geometry' in obj && obj.geometry instanceof BufferGeometry) {
        geometries.add(obj.geometry);
      }
      if ('material' in obj) {
        const mat = obj.material;
        if (Array.isArray(mat)) {
          for (const m of mat) {
            if (m instanceof Material) materials.add(m);
          }
        } else if (mat instanceof Material) {
          materials.add(mat);
        }
      }
    });
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
    this.chunks.dispose();
    this.props.dispose();
    const skylineTex = this.sky.material.uniforms.skyline?.value as { dispose?: () => void } | undefined;
    skylineTex?.dispose?.();
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
    this.renderer.dispose();
  }

  getAppliedProfile(): QualityProfile | null {
    return this.appliedProfile ? { ...this.appliedProfile } : null;
  }

  setQuality(quality: Quality): void {
    const profile = resolveQualityProfile(quality, window.devicePixelRatio || 1, this.compact);
    this.appliedProfile = profile;
    this.lowQuality = profile.lowParticles;
    this.renderer.setPixelRatio(profile.pixelRatio);
    this.sun.castShadow = profile.shadows;
    if (this.sun.shadow.mapSize.x !== profile.shadowMapSize || this.sun.shadow.mapSize.y !== profile.shadowMapSize) {
      this.sun.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
    this.baseFogNear = profile.fogNear;
    this.baseFogFar = profile.fogFar;
    if (this.scene.fog instanceof Fog) {
      this.scene.fog.near = profile.fogNear;
      this.scene.fog.far = profile.fogFar;
    }
    this.refit();
  }

  // The menu keeps the scene running as a slow establishing shot, with the rover framed off-centre.
  setCinematic(on: boolean): void {
    this.cinematic = on;
    this.settle = 1.6;
    if (on && this.reduced) {
      this.orbitYaw = 0.95;
      this.orbitPitch = 0.2;
    }
    if (!on) this.centerCamera();
  }

  orbit(dx: number, dy: number): void {
    this.orbitYaw = wrapAngle(this.orbitYaw - dx * 0.008);
    this.orbitPitch = MathUtils.clamp(this.orbitPitch + dy * 0.005, 0.16, 1.1);
  }

  centerCamera(): void {
    this.orbitYaw = 0;
    this.orbitPitch = 0.39;
  }

  addShake(amount: number): void {
    if (this.reduced) return;
    this.shakeIntensity = Math.min(0.45, this.shakeIntensity + amount);
  }

  private updateLighting(tick: number, anchor: Vector3): void {
    const angle = sunAngle(tick);
    const height = Math.sin(angle);
    const east = Math.cos(angle);
    const day = MathUtils.smoothstep(height, -0.15, 0.23);
    this.nightFactor = 1 - day;
    const light = MathUtils.smoothstep(height, 0, 0.4);
    const bw = biomeWeights(anchor.x, anchor.z, this.seed);
    biomeFogTarget.setHex(BIOMES.kizil.fogHex).multiplyScalar(bw.kizil);
    biomeSkyTarget.setHex(BIOMES.kizil.ambientHex).multiplyScalar(bw.kizil);
    biomeGroundTarget.setHex(BIOMES.kizil.groundHex).multiplyScalar(bw.kizil);
    biomeRidgeTarget.setHex(BIOME_RIDGE_HEX.kizil).multiplyScalar(bw.kizil);
    for (const id of ['kristal', 'kara', 'kuzey'] as const) {
      const w = bw[id];
      if (w <= 0) continue;
      biomeFogTarget.add(biomeTemp.setHex(BIOMES[id].fogHex).multiplyScalar(w));
      biomeSkyTarget.add(biomeTemp.setHex(BIOMES[id].ambientHex).multiplyScalar(w));
      biomeGroundTarget.add(biomeTemp.setHex(BIOMES[id].groundHex).multiplyScalar(w));
      biomeRidgeTarget.add(biomeTemp.setHex(BIOME_RIDGE_HEX[id]).multiplyScalar(w));
    }
    const uniforms = this.sky.material.uniforms;
    uniforms.daylight.value = day;
    uniforms.sunDirection.value.set(-0.27 * east, height * 0.78, -east).normalize();
    uniforms.horizon.value.copy(nightHaze).lerp(biomeFogTarget, day);
    uniforms.biomeTint.value.copy(biomeRidgeTarget);
    if (this.scene.fog instanceof Fog) this.scene.fog.color.copy(uniforms.horizon.value);
    this.ambient.color.setHex(0x748edb).lerp(biomeSkyTarget, day);
    this.ambient.groundColor.setHex(0x524568).lerp(biomeGroundTarget, day);
    this.ambient.intensity = 0.85 + 0.8 * day + (this.cinematic ? 0.25 * (1 - day) : 0);
    this.fill.intensity = 0.19 + 0.74 * day;
    this.sun.intensity = 3.18 * light;
    this.sun.color.copy(morning).lerp(noon, light);
    this.sun.visible = light > 0;
    const head = (1 - MathUtils.smoothstep(height, -0.14, 0.01)) * (this.cinematic ? 0.35 : 1);
    this.rover.setHeadlights(head);
    this.sunDirection.set(-0.77 * east, Math.max(0.16, height * 0.87), -0.46 * east).normalize();
    if (this.shadowCenter.distanceToSquared(anchor) > 0.25) this.shadowCenter.copy(anchor);
    this.sun.target.position.copy(this.shadowCenter);
    this.sun.position.copy(this.shadowCenter).addScaledVector(this.sunDirection, 30);
  }

  emitCombatEvents(events: readonly CombatEvent[]): void {
    this.combatFx.emit(events);
  }

  emitPickupBurst(x: number, y: number, z: number, kind: number): void {
    this.combatFx.spawnPickupBurst(x, y, z, kind);
  }

  emitRelayPulse(x: number, y: number, z: number): void {
    this.combatFx.spawnRelayPulse(x, y, z);
  }

  emitBossPhaseBurst(x: number, y: number, z: number, phase: number): void {
    this.combatFx.spawnBossPhaseBurst(x, y, z, phase);
  }

  emitFinaleBurst(x: number, y: number, z: number): void {
    this.combatFx.spawnFinaleBurst(x, y, z);
  }

  draw(rover: RoverState, dt: number, rocks: readonly Rock[], sites: readonly Resource[], collected: ReadonlySet<number>, repaired: ReadonlySet<string>, tick: number, combat?: CombatState, charging = false, weather?: WeatherState, modules?: InstalledModules, supplies?: SupplyState, bump = 0, cylinders: readonly SolidCylinder[] = []): void {
    if (this.activeCount !== repaired.size) {
      this.activeCount = repaired.size;
      this.relays.forEach((relay, i) => {
        const id = RELAYS[i].id;
        const active = repaired.has(id);
        if (active && !this.relayBeamProgress.has(id)) {
          this.relayBeamProgress.set(id, 0.05);
        }
        relay.traverse(part => {
          if (part.name === 'relay-sky-beam') part.visible = active;
          else if (part instanceof Mesh && part.material.isMeshBasicMaterial) part.material.color.setHex(active ? 0x66ffda : 0xff691b);
        });
      });
    }
    this.relays.forEach((relay, i) => {
      const id = RELAYS[i].id;
      const prog = this.relayBeamProgress.get(id);
      if (prog !== undefined && prog < 1) {
        const next = Math.min(1, prog + dt * 0.85);
        this.relayBeamProgress.set(id, next);
        const beam = relay.getObjectByName('relay-sky-beam');
        if (beam) {
          beam.scale.set(1, next, 1);
          beam.position.y = 15 + 24 * next;
        }
      }
    });
    for (const relay of this.relays) {
      const dx = relay.position.x - rover.x;
      const dz = relay.position.z - rover.z;
      relay.visible = dx * dx + dz * dz < (this.scene.fog instanceof Fog ? this.scene.fog.far + 16 : this.camera.far) ** 2;
    }
    const landmarkCullSq = (this.scene.fog instanceof Fog ? this.scene.fog.far + 45 : this.camera.far) ** 2;
    for (const lm of this.landmarks) {
      const dx = lm.position.x - rover.x;
      const dz = lm.position.z - rover.z;
      lm.visible = dx * dx + dz * dz < landmarkCullSq;
    }
    const structureCullSq = (this.scene.fog instanceof Fog ? this.scene.fog.far + 28 : this.camera.far) ** 2;
    for (const structure of this.structures) {
      const dx = structure.position.x - rover.x;
      const dz = structure.position.z - rover.z;
      structure.visible = dx * dx + dz * dz < structureCullSq;
    }
    this.props.update(rover.x, rover.z);
    if (supplies) this.props.syncCrates(supplies.openedCrates);
    if (combat) {
      const drawSq = DRAW_ENEMY_RANGE * DRAW_ENEMY_RANGE;
      for (const enemy of combat.enemies) {
        const model = this.drones.get(enemy.id);
        if (!model) continue;
        const dx = enemy.x - rover.x;
        const dz = enemy.z - rover.z;
        if (!enemy.alive || dx * dx + dz * dz > drawSq) {
          model.group.visible = false;
          continue;
        }
        model.sync(enemy, dt, this.camera.position, enemy.id === combat.turret.targetId, this.nightFactor);
      }
      this.rover.turret.sync(combat.turret.yaw, combat.turret.pitch, combat.turret.recoil);
      this.combatFx.emitDamagedSmoke(combat.enemies, dt);
      this.combatFx.update(combat.projectiles, dt, this.seed, this.nightFactor);
    }
    this.chargeTime += dt;
    this.resources.update(sites, collected, this.chargeTime);
    this.chunks.update(rover.x, rover.z, rover.yaw);
    this.rover.update(rover, this.seed, dt, bump);
    if (modules) this.rover.syncModules(modules);
    this.rover.setCharging(charging, this.chargeTime);
    const anchor = this.rover.group.position;
    const curBiome = biomeAt(anchor.x, anchor.z, this.seed);
    if (supplies && !this.cinematic) {
      this.combatFx.emitRoverDamageSmoke(anchor.x, anchor.y + 1.35, anchor.z, supplies.durability / maxDurabilityFor(supplies.upgrades), dt);
    }
    this.dust.update(rover, dt, curBiome);
    animateBiomeLandmarks(this.landmarks, this.chargeTime);
    this.updateLighting(tick, anchor);
    if (weather && this.scene.fog instanceof Fog) {
      const spec = WEATHER_SPECS[weather.kind];
      const fogScale = 1 - (1 - spec.fogScale) * weather.intensity;
      this.scene.fog.near = this.baseFogNear * fogScale;
      this.scene.fog.far = this.baseFogFar * fogScale;
      if (weather.intensity > 0.05) {
        biomeTemp.setHex(spec.colorHex);
        this.scene.fog.color.lerp(biomeTemp, weather.intensity * 0.45);
      }
      this.weatherFx.update(weather.kind, weather.intensity, anchor.x, anchor.y, anchor.z, dt, this.lowQuality, curBiome);
    }
    if (Math.abs(this.nightFactor - this.lastNightFactor) > 0.004) {
      this.lastNightFactor = this.nightFactor;
      this.resources.setNight(this.nightFactor);
    }
    this.props.setNight(this.nightFactor, this.chargeTime);
    if (supplies) {
      const mask =
        (supplies.terminalRead ? 1 : 0) |
        (supplies.wreckSalvaged ? 2 : 0) |
        (supplies.mineHarvested ? 4 : 0) |
        (supplies.kristalSolved ? 8 : 0) |
        (supplies.karaCoreFound ? 16 : 0) |
        (supplies.kuzeySynced ? 32 : 0) |
        (supplies.signalSent ? 64 : 0);
      if (mask !== this.lastStructureMask) {
        this.lastStructureMask = mask;
        syncStructureStates(this.structures, supplies);
      }
    }
    setStructureNight(this.structures, this.nightFactor, this.chargeTime, charging);

    if (this.cinematic) {
      this.menuTime += dt;
      if (!this.reduced) {
        this.orbitYaw = wrapAngle(0.95 + Math.sin(this.menuTime * 0.11) * 0.32);
        this.orbitPitch = 0.2 + Math.sin(this.menuTime * 0.17) * 0.035;
      }
    }
    this.settle = Math.max(0, this.settle - dt);
    const shift = this.cinematic && this.camera.aspect > 1.15 ? 0.2 : 0;
    this.menuShift += (shift - this.menuShift) * (this.firstFrame ? 1 : 1 - Math.exp(-3 * dt));
    if (this.menuShift > 0.0005) {
      this.camera.setViewOffset(this.viewWidth, this.viewHeight, -this.menuShift * this.viewWidth, 0, this.viewWidth, this.viewHeight);
    } else if (this.camera.view?.enabled) this.camera.clearViewOffset();
    const damping = this.firstFrame ? 1 : 1 - Math.exp(-(this.cinematic || this.settle > 0 ? 2.4 : 11) * dt);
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
    const limit = cameraLimit(this.cameraOrigin, this.desiredCamera, this.heightAt, rocks, this.relayBounds, this.cameraPadding, cylinders);
    const allowed = distanceToGoal * limit;
    const recovery = 1 - Math.exp(-5 * dt);
    this.cameraDistance = this.firstFrame || allowed < this.cameraDistance
      ? allowed
      : this.cameraDistance + (allowed - this.cameraDistance) * recovery;
    this.camera.position.lerpVectors(this.cameraOrigin, this.desiredCamera, this.cameraDistance / distanceToGoal);

    this.firstFrame = false;
    this.cameraTarget.lerp(this.desiredTarget, damping);
    if (this.shakeIntensity > 0.005) {
      this.shakeTime += dt * 42;
      this.camera.position.x += Math.sin(this.shakeTime * 1.1) * this.shakeIntensity;
      this.camera.position.y += Math.cos(this.shakeTime * 1.4) * this.shakeIntensity * 0.7;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.9);
    }
    this.camera.lookAt(this.cameraTarget);
    if (!this.reduced) {
      const speedRatio = this.cinematic ? 0 : Math.min(1, Math.abs(rover.speed) / 16);
      const targetFov = this.baseFov + speedRatio * 3.8;
      if (Math.abs(this.camera.fov - targetFov) > 0.04) {
        this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
        this.camera.updateProjectionMatrix();
      }
    }
    this.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }
}
