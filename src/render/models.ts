import {
  BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Vector3,
} from 'three';
import type { RoverState } from '../game/drive';
import { groundHeight, trailCenter } from '../world/terrain';

const cube = new BoxGeometry();
const cylinder = new CylinderGeometry(1, 1, 1, 10);
const ivory = new MeshStandardMaterial({ color: 0xe9dcc1, roughness: 0.73 });
const frame = new MeshStandardMaterial({ color: 0x333b3e, roughness: 0.84 });
const glass = new MeshStandardMaterial({ color: 0x19565a, metalness: 0.2, roughness: 0.22 });
const orange = new MeshStandardMaterial({ color: 0xe77630, roughness: 0.68 });
const rubber = new MeshStandardMaterial({ color: 0x242526, roughness: 1 });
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
  private readonly wheels: Group[] = [];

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
      for (const axle of [-1.1, 1.08]) {
        const wheel = new Group();
        wheel.position.set(side * 1.12, 0.56, axle);
        const tire = new Mesh(cylinder, rubber);
        tire.rotation.z = Math.PI / 2;
        tire.scale.set(0.56, 0.44, 0.56);
        const hub = new Mesh(cylinder, frame);
        hub.rotation.z = Math.PI / 2;
        hub.scale.set(0.29, 0.08, 0.29);
        hub.position.x = side * 0.23;
        wheel.add(tire, hub);
        this.body.add(wheel);
        this.wheels.push(wheel);
      }
    }
    this.group.traverse((part) => {
      if (part instanceof Mesh) part.castShadow = true;
    });
  }

  update(rover: RoverState, seed: number, dt: number): void {
    const { x, z, yaw, speed } = rover;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const height = (right: number, back: number) => groundHeight(x + right * cos + back * sin, z - right * sin + back * cos, seed);
    const frontLeft = height(-1.12, -1.1);
    const frontRight = height(1.12, -1.1);
    const rearLeft = height(-1.12, 1.08);
    const rearRight = height(1.12, 1.08);
    const pitch = Math.atan2(rearLeft + rearRight - frontLeft - frontRight, 4.36);
    const roll = Math.atan2(frontRight + rearRight - frontLeft - rearLeft, 4.48);
    this.group.position.set(x, (frontLeft + frontRight + rearLeft + rearRight) / 4, z);
    this.group.rotation.y = yaw;
    this.body.rotation.set(-pitch, 0, roll);
    for (const wheel of this.wheels) wheel.rotation.x -= speed * dt / 0.56;
  }
}

export function createRelay(seed: number): Group {
  const tower = new Group();
  const z = -105;
  const x = trailCenter(z) + 7;
  tower.position.set(x, groundHeight(x, z, seed), z);
  box(tower, frame, 0, 0.68, 0, 6.8, 1.9, 5.3);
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
