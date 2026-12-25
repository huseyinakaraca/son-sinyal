import { AdditiveBlending, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, SphereGeometry, type Vector3 } from 'three';
import type { Enemy } from '../game/combat';
import { groundHeight } from '../world/terrain';
import { Parts, paint as p, type Point } from './parts';

export type DroneKind = 'scout' | 'guardian' | 'boss';

interface RotorSpec {
  at: Point;
  radius: number;
  blades: number;
  direction: 1 | -1;
}

interface DroneBuild {
  hull: Parts;
  lights: Parts;
  pods: Mesh[];
  rotors: RotorSpec[];
}

const TURN = Math.PI * 2;

// A flat ring with a rim. Rings are listed from the outer wall over the rim to the inner wall.
function duct(parts: Parts, [x, y, z]: Point, outer: number, inner: number, height: number): void {
  const sides = 14;
  const ring = (radius: number, level: number): Point[] => Array.from({ length: sides }, (_, i): Point => {
    const a = i * TURN / sides;
    return [x + Math.cos(a) * radius, y + level, z + Math.sin(a) * radius];
  });
  parts.loft([p.graphite, p.alloy, p.joint], [
    ring(outer, -height / 2), ring(outer, height / 2), ring(inner, height / 2), ring(inner, -height / 2),
  ], false);
}

function rotorMesh({ radius, blades }: RotorSpec): Mesh {
  const rotor = new Parts();
  rotor.tube(p.black, [0, -0.03, 0], [0, 0.05, 0], radius * 0.2, radius * 0.15, 8);
  for (let i = 0; i < blades; i++) {
    const a = i * TURN / blades;
    rotor.box(p.alloy, [Math.cos(a) * radius * 0.52, 0.01, Math.sin(a) * radius * 0.52],
      [radius * 0.92, 0.012, radius * 0.2], [0, -a, 0]);
    rotor.box(p.oxide, [Math.cos(a) * radius * 0.93, 0.012, Math.sin(a) * radius * 0.93],
      [radius * 0.12, 0.014, radius * 0.2], [0, -a, 0]);
  }
  return rotor.mesh();
}

function buildScout(): DroneBuild {
  const hull = new Parts();
  const lights = new Parts();
  const rotors: RotorSpec[] = [];
  hull.armor(0, [p.graphite, p.steel, p.joint], [
    [-0.15, 0.1, -0.3, 0.24, 0.05],
    [-0.05, 0.2, -0.48, 0.36, 0.1],
    [0.1, 0.19, -0.4, 0.32, 0.1],
    [0.19, 0.09, -0.18, 0.2, 0.05],
  ]);
  hull.box(p.alloy, [0, 0.205, 0.02], [0.2, 0.02, 0.3]);
  hull.tube(p.black, [0, 0.02, -0.4], [0, 0.02, -0.56], 0.1, 0.075, 8);
  lights.tube(p.red, [0, 0.02, -0.555], [0, 0.02, -0.578], 0.055, 0.055, 8);
  hull.box(p.black, [0, 0.04, 0.36], [0.2, 0.08, 0.03]);
  lights.box(p.red, [0, 0.04, 0.376], [0.14, 0.025, 0.01]);
  hull.tube(p.steel, [0, -0.12, -0.1], [0, -0.22, -0.1], 0.05, 0.04, 6);
  hull.tube(p.graphite, [0, -0.22, -0.1], [0, -0.22, -0.26], 0.07, 0.06, 8);
  lights.tube(p.red, [0, -0.22, -0.26], [0, -0.22, -0.278], 0.04, 0.04, 8);
  hull.tube(p.graphite, [0, 0.19, 0.25], [0, 0.5, 0.34], 0.012, 0.006, 4);
  lights.tube(p.red, [0, 0.5, 0.34], [0, 0.53, 0.345], 0.02, 0.02, 5);
  for (const s of [-1, 1]) {
    lights.box(p.red, [s * 0.205, -0.03, -0.18], [0.012, 0.04, 0.22]);
    hull.tube(p.steel, [s * 0.14, -0.1, -0.08], [s * 0.24, -0.28, -0.12], 0.014, 0.014, 4);
    hull.tube(p.steel, [s * 0.14, -0.1, 0.2], [s * 0.24, -0.28, 0.24], 0.014, 0.014, 4);
    hull.tube(p.graphite, [s * 0.24, -0.28, -0.2], [s * 0.24, -0.28, 0.3], 0.013, 0.013, 4);
    for (const d of [-1, 1]) {
      const pod: Point = [s * 0.52, 0.07, d * 0.4];
      hull.tube(p.steel, [s * 0.14, 0.03, d * 0.12], pod, 0.032, 0.025, 6);
      hull.tube(p.joint, [pod[0], -0.02, pod[2]], [pod[0], 0.06, pod[2]], 0.07, 0.06, 8);
      hull.tube(p.joint, [pod[0] - 0.18, 0.07, pod[2]], [pod[0] + 0.18, 0.07, pod[2]], 0.012, 0.012, 4);
      duct(hull, pod, 0.2, 0.17, 0.05);
      lights.box(p.red, [pod[0] + s * 0.2, 0.075, pod[2]], [0.02, 0.03, 0.05]);
      rotors.push({ at: [pod[0], 0.095, pod[2]], radius: 0.16, blades: 3, direction: s * d > 0 ? 1 : -1 });
    }
  }
  return { hull, lights, pods: [], rotors };
}

function weaponModule(side: number, lights: Parts): Mesh {
  const x = side * 1.1;
  const pod = new Parts();
  pod.box(p.steel, [side * 0.92, -0.14, -0.3], [0.32, 0.1, 0.5]);
  pod.armor(x, [p.graphite, p.steel, p.joint], [
    [-0.4, 0.12, -0.7, 0.35, 0.05],
    [-0.28, 0.17, -0.85, 0.5, 0.07],
    [-0.1, 0.16, -0.8, 0.45, 0.07],
    [-0.02, 0.09, -0.5, 0.3, 0.04],
  ]);
  pod.box(p.alloy, [x, -0.2, 0.52], [0.26, 0.22, 0.3]);
  pod.tube(p.steel, [x, -0.24, -0.9], [x, -0.24, -1.35], 0.095, 0.085, 8);
  pod.tube(p.black, [x, -0.24, -0.85], [x, -0.24, -1.85], 0.055, 0.05, 8);
  pod.tube(p.alloy, [x, -0.24, -1.68], [x, -0.24, -1.88], 0.085, 0.085, 8);
  for (const z of [-1.1, -1.25]) pod.tube(p.joint, [x, -0.24, z], [x, -0.24, z - 0.03], 0.105, 0.105, 8);
  lights.tube(p.red, [x, -0.24, -1.875], [x, -0.24, -1.893], 0.05, 0.05, 8);
  lights.box(p.red, [x + side * 0.172, -0.2, -0.2], [0.012, 0.05, 0.4]);
  const mesh = pod.mesh();
  mesh.name = 'weapon-module';
  return mesh;
}

function buildGuardian(): DroneBuild {
  const hull = new Parts();
  const lights = new Parts();
  const rotors: RotorSpec[] = [];
  hull.armor(0, [p.graphite, p.steel, p.joint], [
    [-0.42, 0.5, -0.95, 0.85, 0.2],
    [-0.12, 0.82, -1.25, 1.08, 0.3],
    [0.28, 0.86, -1.12, 1, 0.3],
    [0.58, 0.6, -0.8, 0.78, 0.22],
  ]);
  hull.armor(0, [p.joint, p.steel, p.alloy], [
    [0.56, 0.5, -0.6, 0.62, 0.16],
    [0.7, 0.46, -0.5, 0.55, 0.14],
    [0.76, 0.24, -0.3, 0.35, 0.1],
  ]);
  hull.box(p.steel, [0, 0.02, -1.28], [1, 0.42, 0.1], [-0.3, 0, 0]);
  lights.box(p.red, [0, 0.15, -1.355], [0.78, 0.07, 0.02], [-0.3, 0, 0]);
  hull.tube(p.black, [0, -0.1, -1.15], [0, -0.1, -1.33], 0.17, 0.14, 10);
  lights.tube(p.red, [0, -0.1, -1.33], [0, -0.1, -1.356], 0.1, 0.1, 10);
  hull.tube(p.joint, [0, 0.74, -0.2], [0, 0.84, -0.2], 0.2, 0.15, 10);
  lights.tube(p.red, [0, 0.84, -0.2], [0, 0.862, -0.2], 0.09, 0.09, 10);
  hull.box(p.black, [0, 0.05, 1.06], [0.7, 0.32, 0.1]);
  lights.box(p.red, [0, 0.05, 1.115], [0.5, 0.06, 0.012]);
  hull.tube(p.graphite, [0.4, 0.74, 0.25], [0.45, 1.45, 0.45], 0.025, 0.012, 5);
  lights.tube(p.red, [0.45, 1.45, 0.45], [0.455, 1.5, 0.455], 0.035, 0.035, 6);
  const pods: Mesh[] = [];
  for (const s of [-1, 1]) {
    hull.box(p.steel, [s * 0.92, 0.05, 0], [0.1, 0.38, 1.5]);
    for (let i = 0; i < 3; i++) hull.box(p.joint, [s * 0.98, 0.05, -0.5 + i * 0.5], [0.03, 0.3, 0.1]);
    lights.box(p.red, [s * 0.975, 0.12, 0.45], [0.012, 0.05, 0.5]);
    hull.tube(p.graphite, [s * 0.52, -0.38, -0.6], [s * 0.52, -0.72, -0.6], 0.04, 0.04, 6);
    hull.tube(p.graphite, [s * 0.52, -0.38, 0.55], [s * 0.52, -0.72, 0.55], 0.04, 0.04, 6);
    hull.tube(p.steel, [s * 0.52, -0.72, -0.95], [s * 0.52, -0.72, 0.85], 0.04, 0.04, 6);
    for (const d of [-1, 1]) {
      const pod: Point = [s * 1.45, 0.42, d * 0.95];
      hull.tube(p.steel, [s * 0.75, 0.3, d * 0.55], [pod[0], 0.4, pod[2]], 0.09, 0.07, 6);
      hull.tube(p.graphite, [s * 0.8, 0.05, d * 0.5], [pod[0] - s * 0.2, 0.36, pod[2]], 0.05, 0.04, 6);
      hull.tube(p.joint, [pod[0], 0.28, pod[2]], [pod[0], 0.45, pod[2]], 0.14, 0.12, 8);
      hull.tube(p.joint, [pod[0] - 0.5, 0.42, pod[2]], [pod[0] + 0.5, 0.42, pod[2]], 0.02, 0.02, 4);
      duct(hull, pod, 0.52, 0.45, 0.1);
      lights.box(p.red, [pod[0] + s * 0.54, 0.42, pod[2]], [0.03, 0.05, 0.12]);
      rotors.push({ at: [pod[0], 0.46, pod[2]], radius: 0.44, blades: 4, direction: s * d > 0 ? 1 : -1 });
    }
    pods.push(weaponModule(s, lights));
  }
  return { hull, lights, pods, rotors };
}

function buildBoss(): DroneBuild {
  const hull = new Parts();
  const lights = new Parts();
  const rotors: RotorSpec[] = [];
  // Heavy angular command dreadnought hull.
  hull.armor(0, [p.graphite, 0x262133, p.joint], [
    [-0.6, 0.9, -1.6, 1.5, 0.35],
    [-0.15, 1.45, -2.0, 1.8, 0.45],
    [0.45, 1.55, -1.8, 1.65, 0.45],
    [0.95, 1.0, -1.2, 1.25, 0.35],
  ]);
  // Dorsal shield emitter crown.
  hull.tube(p.graphite, [0, 0.92, 0], [0, 1.38, 0], 0.92, 0.65, 8);
  hull.tube(p.orange, [0, 1.38, 0], [0, 1.56, 0], 0.72, 0.56, 8);
  lights.tube(0xff3a2e, [0, 1.56, 0], [0, 1.78, 0], 0.48, 0.24, 8);
  // Swept command visor & violet-crimson core eyes.
  hull.box(p.black, [0, 0.22, -2.02], [1.9, 0.48, 0.16]);
  lights.box(0xff3524, [0, 0.22, -2.12], [1.55, 0.14, 0.04]);
  lights.box(0xc968ff, [0, 0.44, -2.08], [0.72, 0.07, 0.04]);
  // 6 heavy ducted rotors (front, mid, rear flanks).
  const pods: Mesh[] = [];
  for (const s of [-1, 1]) {
    hull.box(p.steel, [s * 1.65, 0.2, -0.1], [0.75, 0.34, 2.5]);
    hull.box(p.orange, [s * 1.98, 0.2, -0.1], [0.1, 0.2, 1.9]);
    for (const d of [-1.4, 0, 1.4]) {
      const pod: Point = [s * 2.25, 0.52, d];
      hull.tube(p.steel, [s * 1.3, 0.3, d * 0.65], pod, 0.12, 0.09, 6);
      duct(hull, pod, 0.62, 0.53, 0.14);
      lights.box(0xff3524, [pod[0] + s * 0.64, 0.52, pod[2]], [0.04, 0.08, 0.16]);
      rotors.push({ at: [pod[0], 0.56, pod[2]], radius: 0.5, blades: 4, direction: s * (d >= 0 ? 1 : -1) > 0 ? 1 : -1 });
    }
    const w = weaponModule(s, lights);
    w.scale.setScalar(1.38);
    w.position.set(s * 0.06, -0.08, -0.18);
    pods.push(w);
  }
  return { hull, lights, pods, rotors };
}

const SPECS = {
  scout: { build: buildScout, spin: 46, bob: 0.07, rate: 1.7, sway: 0.05, pulse: 4.2, hover: 1.9 },
  guardian: { build: buildGuardian, spin: 27, bob: 0.045, rate: 1.1, sway: 0.022, pulse: 2.3, hover: 2.15 },
  boss: { build: buildBoss, spin: 34, bob: 0.08, rate: 1.2, sway: 0.03, pulse: 3.8, hover: 3.4 },
} as const;

const BAR_BG_GEO = new PlaneGeometry(1.65, 0.2);
const BAR_FILL_GEO = new PlaneGeometry(1.53, 0.12);
const BAR_BG_MAT = new MeshBasicMaterial({ color: 0x0c1415, transparent: true, opacity: 0.9, depthTest: false });
const RETICLE_GEO = new RingGeometry(0.98, 1.09, 4);
const GLOW_GEO = new SphereGeometry(1.05, 10, 8);
const BAR_GREEN = new Color(0x7de0d0);
const BAR_RED = new Color(0xff4c39);

export class DroneModel {
  readonly group = new Group();
  readonly rotors: Mesh[] = [];
  readonly weapons: Mesh[] = [];
  readonly body = new Group();
  private readonly lamps = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private readonly healthGroup = new Group();
  private readonly healthFill: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly reticle: Mesh<RingGeometry, MeshBasicMaterial>;
  private readonly nightGlow: Mesh<SphereGeometry, MeshBasicMaterial>;
  private readonly shieldBubble?: Mesh<SphereGeometry, MeshBasicMaterial>;
  private readonly barColor = new Color();
  private readonly directions: number[] = [];
  private time = 0;

  constructor(readonly kind: DroneKind, private readonly phase = 0) {
    const { hull, lights, pods, rotors } = SPECS[kind].build();
    this.body.add(hull.mesh(), new Mesh(lights.geometry(), this.lamps), ...pods);
    this.weapons.push(...pods);
    for (const spec of rotors) {
      const rotor = rotorMesh(spec);
      rotor.position.set(...spec.at);
      rotor.rotation.y = spec.direction * spec.blades;
      this.body.add(rotor);
      this.rotors.push(rotor);
      this.directions.push(spec.direction);
    }
    const bg = new Mesh(BAR_BG_GEO, BAR_BG_MAT);
    bg.renderOrder = 5;
    this.healthFill = new Mesh(
      BAR_FILL_GEO,
      new MeshBasicMaterial({ color: 0xff4c39, toneMapped: false, depthTest: false }),
    );
    this.healthFill.position.z = 0.01;
    this.healthFill.renderOrder = 6;
    this.healthGroup.add(bg, this.healthFill);
    this.healthGroup.position.y = kind === 'boss' ? 2.65 : kind === 'guardian' ? 2.0 : 1.15;
    this.healthGroup.scale.setScalar(0.001);
    this.healthGroup.visible = false;

    this.reticle = new Mesh(
      RETICLE_GEO,
      new MeshBasicMaterial({ color: 0x73faff, toneMapped: false, transparent: true, opacity: 0.92, depthTest: false }),
    );
    this.reticle.renderOrder = 5;
    this.reticle.scale.setScalar(0.001);
    this.reticle.visible = false;

    this.nightGlow = new Mesh(
      GLOW_GEO,
      new MeshBasicMaterial({
        color: 0xff2b1a,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.nightGlow.scale.setScalar(0.001);
    this.nightGlow.visible = false;

    this.group.add(this.body, this.nightGlow, this.reticle, this.healthGroup);
    if (kind === 'boss') {
      this.shieldBubble = new Mesh(
        new SphereGeometry(3.2, 16, 12),
        new MeshBasicMaterial({
          color: 0x66e8ff,
          toneMapped: false,
          transparent: true,
          opacity: 0.22,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      );
      this.shieldBubble.visible = false;
      this.group.add(this.shieldBubble);
    }
  }

  place(x: number, z: number, yaw: number, seed: number): void {
    this.group.position.set(x, groundHeight(x, z, seed) + SPECS[this.kind].hover, z);
    this.group.rotation.y = yaw;
  }

  update(dt: number): void {
    const spec = SPECS[this.kind];
    this.time += dt;
    const t = this.time + this.phase;
    // Slow hover drift, a faint motor buzz and out-of-phase tilt keep the airframe from looking pinned.
    this.body.position.y = Math.sin(t * spec.rate) * spec.bob + Math.sin(t * 61) * 0.003;
    this.body.rotation.x = Math.sin(t * 0.8 + 1) * spec.sway;
    this.body.rotation.z = Math.sin(t * 0.65) * spec.sway;
    this.rotors.forEach((rotor, i) => {
      rotor.rotation.y = (rotor.rotation.y + this.directions[i] * spec.spin * dt) % TURN;
    });
    this.lamps.color.setScalar(0.78 + 0.32 * (0.5 + 0.5 * Math.sin(t * spec.pulse)));
  }

  sync(enemy: Enemy, dt: number, cameraPos: Vector3, isTargeted = false, nightFactor = 0): void {
    this.group.visible = enemy.alive;
    if (!enemy.alive) return;
    this.group.position.set(enemy.x, enemy.y, enemy.z);
    this.group.rotation.y = enemy.yaw;
    this.update(dt);
    const nightBoost = 1 + nightFactor * 1.15;
    if (enemy.hitFlash > 0) {
      this.lamps.color.setRGB(1.8 + enemy.hitFlash * 2.2, 1.0 * enemy.hitFlash, 1.0 * enemy.hitFlash);
    } else if (enemy.vulnerableTimer > 0) {
      const gp = 1.6 + Math.sin(this.time * 12) * 0.6;
      this.lamps.color.setRGB(gp * 1.4, gp, 0.25);
    } else if (enemy.telegraphTimer > 0) {
      this.lamps.color.setRGB(2.6, 1.4, 0.35);
    } else {
      this.lamps.color.multiplyScalar(nightBoost);
    }
    if (this.shieldBubble) {
      this.shieldBubble.visible = enemy.shieldActive;
      if (enemy.shieldActive) {
        this.shieldBubble.rotation.y += dt * 0.9;
        this.shieldBubble.material.opacity = 0.16 + 0.1 * Math.sin(this.time * 9);
      }
    }
    this.nightGlow.visible = nightFactor > 0.08;
    if (this.nightGlow.visible) {
      this.nightGlow.scale.setScalar(this.kind === 'boss' ? 2.85 : this.kind === 'guardian' ? 1.7 : 0.9);
      const pulse = 0.78 + 0.22 * Math.sin((this.time + this.phase) * SPECS[this.kind].pulse);
      this.nightGlow.material.opacity = nightFactor * 0.2 * pulse;
    }
    this.reticle.visible = isTargeted;
    if (isTargeted) {
      const baseScale = this.kind === 'boss' ? 3.1 : this.kind === 'guardian' ? 2.1 : 1.08;
      const pulse = 1 + 0.06 * Math.sin(this.time * 8);
      this.reticle.scale.setScalar(baseScale * pulse);
      this.reticle.lookAt(cameraPos);
      this.reticle.rotation.z += dt * 1.2;
    }
    const ratio = enemy.hp / enemy.maxHp;
    const showBar = isTargeted || ratio < 0.999;
    this.healthGroup.visible = showBar;
    if (showBar) {
      this.healthGroup.scale.setScalar(this.kind === 'boss' ? 1.85 : this.kind === 'guardian' ? 1.55 : 0.95);
      const clamped = Math.max(0.02, ratio);
      this.healthFill.scale.x = clamped;
      this.healthFill.position.x = (clamped - 1) * 0.765;
      this.barColor.copy(BAR_RED).lerp(BAR_GREEN, Math.max(0, (ratio - 0.35) / 0.65));
      this.healthFill.material.color.copy(this.barColor);
      this.healthGroup.lookAt(cameraPos);
    }
  }
}

// Harmless display models beside the launch trail; they have no collision, radar mark or behaviour.
export function createSampleDrones(seed: number): DroneModel[] {
  const scout = new DroneModel('scout', 0.6);
  scout.place(6.5, -14, 0.5, seed);
  const guardian = new DroneModel('guardian', 2.1);
  guardian.place(-8.5, -25, -0.4, seed);
  return [scout, guardian];
}
