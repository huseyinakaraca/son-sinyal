import { Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { RoverModel } from '../../src/render/rover';
import { TURRET_PITCH, TurretModel } from '../../src/render/turret';

function meshes(root: TurretModel['group']): Mesh[] {
  const found: Mesh[] = [];
  root.traverse(part => {
    if (part instanceof Mesh) found.push(part);
  });
  return found;
}

describe('roof turret model', () => {
  it('is mounted on the existing defense-mount with separate yaw and pitch parts', () => {
    const rover = new RoverModel();
    const mount = rover.group.getObjectByName('defense-mount')!;
    expect(rover.turret.group.parent).toBe(mount);
    expect(rover.turret.pitch.parent).toBe(rover.turret.yaw);
    expect(rover.turret.yaw.parent).toBe(rover.turret.group);
    const turret = new TurretModel();
    turret.aim(1.2, 0.4);
    expect(turret.yaw.rotation.y).toBe(1.2);
    expect(turret.yaw.rotation.x).toBe(0);
    expect(turret.pitch.rotation.x).toBe(0.4);
    expect(turret.pitch.rotation.y).toBe(0);
    turret.aim(0, 5);
    expect(turret.pitch.rotation.x).toBe(TURRET_PITCH.max);
    turret.aim(0, -5);
    expect(turret.pitch.rotation.x).toBe(TURRET_PITCH.min);
  });

  it('has twin barrels on the elevating part and a turquoise-only sensor', () => {
    const turret = new TurretModel();
    const barrels = meshes(turret.group).filter(mesh => mesh.name === 'turret-barrel');
    expect(barrels).toHaveLength(2);
    for (const barrel of barrels) expect(barrel.parent).toBe(turret.pitch);
    const lamps = meshes(turret.group).filter(mesh => !mesh.castShadow);
    expect(lamps).toHaveLength(2);
    for (const lamp of lamps) {
      const colors = lamp.geometry.getAttribute('color');
      expect(colors.count).toBeGreaterThan(0);
      for (let i = 0; i < colors.count; i++) {
        expect(colors.getY(i)).toBeGreaterThan(colors.getX(i) * 3);
        expect(colors.getZ(i)).toBeGreaterThan(colors.getX(i) * 3);
      }
    }
  });

  it('keeps its full swept envelope clear of the radar, antenna and roof hardware', () => {
    const rover = new RoverModel();
    const mount = rover.group.getObjectByName('defense-mount')!;
    const hull: Mesh[] = mount.parent!.children.filter((part): part is Mesh => part instanceof Mesh);
    const reach = new Map<number, number>();
    const turret = new TurretModel();
    const point = new Vector3();
    for (const pitch of [TURRET_PITCH.min, 0.25, TURRET_PITCH.max]) {
      turret.aim(0, pitch);
      turret.group.updateMatrixWorld(true);
      for (const mesh of meshes(turret.group)) {
        const positions = mesh.geometry.getAttribute('position');
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
          const band = Math.floor(point.y / 0.05);
          reach.set(band, Math.max(reach.get(band) ?? 0, Math.hypot(point.x, point.z)));
        }
      }
    }
    expect(Math.max(...reach.values())).toBeLessThan(0.56);
    for (const mesh of hull) {
      const positions = mesh.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).sub(mount.position);
        if (point.y <= 0.01) continue;
        const band = Math.floor(point.y / 0.05);
        for (const near of [band - 1, band, band + 1]) {
          expect(Math.hypot(point.x, point.z)).toBeGreaterThan((reach.get(near) ?? 0) + 0.03);
        }
      }
    }
  });
});
