import {
  BoxGeometry, CylinderGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Vector3,
} from 'three';
import { FRONT_AXLE, REAR_AXLE, HALF_TRACK, WHEEL_RADIUS, wrapAngle, type RoverState } from '../game/drive';
import { groundHeight } from '../world/terrain';
import { RELAY_BASE } from '../world/obstacles';

const cube = new BoxGeometry();
const cylinder = new CylinderGeometry(1, 1, 1, 10);
const ivory = new MeshStandardMaterial({ color: 0xe9dcc1, roughness: 0.73 });
const frame = new MeshStandardMaterial({ color: 0x333b3e, roughness: 0.84 });
const glass = new MeshStandardMaterial({ color: 0x19565a, metalness: 0.2, roughness: 0.22 });
const orange = new MeshStandardMaterial({ color: 0xe77630, roughness: 0.68 });
const rubber = new MeshStandardMaterial({ color: 0x242526, roughness: 1 });
const tread = new MeshStandardMaterial({ color: 0x303030, roughness: 1 });
const headlamp = new MeshStandardMaterial({ color: 0xffeeb0, emissive: 0xffb751, emissiveIntensity: 0.65 });
const tailLamp = new MeshStandardMaterial({ color: 0xec5b30, emissive: 0xe83d13, emissiveIntensity: 0.45 });
const beacon = new MeshStandardMaterial({ color: 0x7bd6b4, emissive: 0x47f7b0, emissiveIntensity: 1.6 });

function box(parent: Group, material: MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number): Mesh {
  const panel = new Mesh(cube, material);
  panel.position.set(x, y, z);
  panel.scale.set(w, h, d);
  parent.add(panel);
  return panel;
}

export class RoverModel {
  readonly group = new Group();
  private readonly body = new Group();
  private readonly wheels: {
    mount: Group;
    pivot: Group;
    spindle: Group;
    right: number;
    back: number;
    x: number;
    z: number;
    ground: number;
  }[] = [];
  private firstFrame = true;

  constructor() {
    this.group.add(this.body);
    box(this.body, frame, 0, 0.67, 0, 1.86, 0.44, 3.48);
    box(this.body, ivory, 0, 1.0, -0.14, 1.94, 0.42, 3.13);
    box(this.body, ivory, 0, 1.28, -0.82, 1.74, 0.24, 1.15);
    box(this.body, glass, 0, 1.54, -0.32, 1.62, 0.43, 1.28);
    box(this.body, ivory, 0, 1.81, -0.24, 1.66, 0.19, 1.37);
    box(this.body, orange, 0, 1.93, -0.25, 0.32, 0.04, 1.3);
    box(this.body, frame, 0, 0.73, -1.82, 1.83, 0.23, 0.19);
    box(this.body, frame, 0, 0.73, 1.79, 1.87, 0.25, 0.22);
    box(this.body, orange, 0, 1.09, 1.45, 1.35, 0.23, 0.21);
    box(this.body, frame, 0, 1.24, 0.97, 1.59, 0.13, 0.91);
    box(this.body, glass, 0, 1.38, 0.97, 1.33, 0.18, 0.69);
    box(this.body, ivory, 0.59, 1.82, 1.13, 0.06, 0.87, 0.06).rotation.z = -0.16;
    box(this.body, beacon, 0.66, 2.25, 1.13, 0.1, 0.1, 0.1);
    box(this.body, ivory, -0.54, 2.01, -0.3, 0.42, 0.12, 0.25);

    for (const side of [-1, 1]) {
      box(this.body, headlamp, side * 0.68, 1.04, -1.74, 0.32, 0.14, 0.08);
      box(this.body, tailLamp, side * 0.69, 0.97, 1.68, 0.24, 0.12, 0.1);
      box(this.body, orange, side * 1.02, 0.94, 0.04, 0.14, 0.22, 0.79);
      for (const axle of [FRONT_AXLE, REAR_AXLE]) {
        const mount = new Group();
        const pivot = new Group();
        const spindle = new Group();
        const tire = new Mesh(cylinder, rubber);
        tire.rotation.z = Math.PI / 2;
        tire.scale.set(WHEEL_RADIUS, 0.44, WHEEL_RADIUS);
        const hub = new Mesh(cylinder, frame);
        hub.rotation.z = Math.PI / 2;
        hub.scale.set(0.29, 0.08, 0.29);
        hub.position.x = side * 0.23;
        const ribs = new InstancedMesh(cube, tread, 5);
        const rib = new Object3D();
        rib.scale.set(0.38, 0.035, 0.106);
        for (let i = 0; i < ribs.count; i++) {
          const angle = i * Math.PI * 2 / ribs.count;
          rib.rotation.x = angle;
          rib.position.set(0, Math.cos(angle) * 0.538, Math.sin(angle) * 0.538);
          rib.updateMatrix();
          ribs.setMatrixAt(i, rib.matrix);
        }
        spindle.add(tire, hub, ribs);
        pivot.add(spindle);
        mount.add(pivot);
        this.group.add(mount);
        this.wheels.push({ mount, pivot, spindle, right: side * HALF_TRACK, back: axle, x: NaN, z: NaN, ground: 0 });
      }
    }
    this.group.traverse((part) => {
      if (part instanceof Mesh) part.castShadow = true;
    });
  }

  update(rover: RoverState, seed: number, dt: number): void {
    const { x, z, yaw, speed, steering, acceleration, yawRate } = rover;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const centerHeight = groundHeight(x, z, seed);
    let front = 0;
    let rear = 0;
    let left = 0;
    let right = 0;
    for (const wheel of this.wheels) {
      const wheelX = x + wheel.right * cos + wheel.back * sin;
      const wheelZ = z - wheel.right * sin + wheel.back * cos;
      const height = groundHeight(wheelX, wheelZ, seed);
      const frontWheel = wheel.back === FRONT_AXLE;
      const angle = frontWheel ? steering : 0;
      const wheelYaw = yaw + angle;
      if (!this.firstFrame) {
        const travel = -(wheelX - wheel.x) * Math.sin(wheelYaw) - (wheelZ - wheel.z) * Math.cos(wheelYaw);
        const distance = Math.hypot(travel, height - wheel.ground) * Math.sign(travel);
        wheel.spindle.rotation.x = wrapAngle(wheel.spindle.rotation.x - distance / WHEEL_RADIUS);
      }
      wheel.x = wheelX;
      wheel.z = wheelZ;
      wheel.ground = height;
      wheel.mount.position.set(wheel.right, height + WHEEL_RADIUS - centerHeight, wheel.back);
      wheel.pivot.rotation.y = angle;
      if (frontWheel) front += height;
      else rear += height;
      if (wheel.right < 0) left += height;
      else right += height;
    }

    const pitch = Math.atan2(front - rear, 2 * (REAR_AXLE - FRONT_AXLE));
    const roll = Math.atan2(right - left, 4 * HALF_TRACK);
    const blend = this.firstFrame ? 1 : 1 - Math.exp(-12 * dt);
    const loadPitch = Math.max(-0.12, Math.min(0.095, acceleration * 0.009));
    const loadRoll = Math.max(-0.12, Math.min(0.12, -yawRate * speed * 0.015));
    const bodyHeight = Math.max((front + rear) / 4 - centerHeight, -0.18);
    this.body.position.y += (bodyHeight - this.body.position.y) * blend;
    this.body.rotation.x += (pitch + loadPitch - this.body.rotation.x) * blend;
    this.body.rotation.z += (roll + loadRoll - this.body.rotation.z) * blend;
    this.group.position.set(x, centerHeight, z);
    this.group.rotation.y = yaw;
    this.firstFrame = false;
  }
}

export function createRelay(seed: number): Group {
  const tower = new Group();
  const { x, z, halfWidth, halfDepth } = RELAY_BASE;
  tower.position.set(x, groundHeight(x, z, seed), z);
  box(tower, frame, 0, 0.68, 0, halfWidth * 2, 1.9, halfDepth * 2);
  box(tower, ivory, 0, 1.95, 0, 5.8, 0.8, 4.3);
  box(tower, orange, 0, 2.65, 0, 1.65, 0.6, 1.65);
  box(tower, frame, 0, 8.1, 0, 0.62, 11, 0.62);
  const up = new Vector3(0, 1, 0);
  for (const side of [-1, 1]) {
    const base = new Vector3(side * 2.65, 2.32, 0.75);
    const top = new Vector3(side * 0.18, 10.2, 0);
    const midpoint = base.clone().lerp(top, 0.5);
    const beam = box(tower, frame, midpoint.x, midpoint.y, midpoint.z, 0.29, top.distanceTo(base), 0.33);
    beam.quaternion.setFromUnitVectors(up, top.sub(base).normalize());
  }
  box(tower, ivory, 0, 11.6, 0, 4.8, 0.22, 0.36);
  box(tower, orange, -1.9, 11.6, 0, 0.18, 1.75, 0.21);
  box(tower, orange, 1.9, 11.6, 0, 0.18, 1.75, 0.21);
  box(tower, beacon, 0, 13.8, 0, 0.53, 0.39, 0.53);
  return tower;
}
