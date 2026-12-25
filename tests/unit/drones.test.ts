import { Box3, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DroneModel, createSampleDrones } from '../../src/render/drones';
import { DEFAULT_SEED, groundHeight } from '../../src/world/terrain';

const size = (drone: DroneModel) => new Box3().setFromObject(drone.group).getSize(new Vector3());

describe('enemy drone models', () => {
  it('builds a small scout and a larger armoured guardian with two weapon modules', () => {
    const scout = new DroneModel('scout');
    const guardian = new DroneModel('guardian');
    expect(scout.rotors).toHaveLength(4);
    expect(guardian.rotors).toHaveLength(4);
    expect(scout.weapons).toHaveLength(0);
    expect(guardian.weapons).toHaveLength(2);
    const [small, large] = [size(scout), size(guardian)];
    expect(large.x).toBeGreaterThan(small.x * 2);
    expect(large.z).toBeGreaterThan(small.z * 2);
    expect(small.x).toBeLessThan(1.6);
  });

  it('uses only red for emissive lamps', () => {
    for (const kind of ['scout', 'guardian'] as const) {
      const lamps = new DroneModel(kind).body.children.find(part => part instanceof Mesh && !part.castShadow) as Mesh;
      const colors = lamps.geometry.getAttribute('color');
      expect(colors.count).toBeGreaterThan(0);
      for (let i = 0; i < colors.count; i++) {
        expect(colors.getX(i)).toBeGreaterThan(colors.getY(i) * 5);
        expect(colors.getX(i)).toBeGreaterThan(colors.getZ(i) * 5);
      }
    }
  });

  it('hovers within a small range while the rotors counter-rotate', () => {
    const drone = new DroneModel('guardian');
    const first = drone.rotors.map(rotor => rotor.rotation.y);
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < 600; i++) {
      drone.update(1 / 60);
      low = Math.min(low, drone.body.position.y);
      high = Math.max(high, drone.body.position.y);
    }
    expect(high - low).toBeGreaterThan(0.04);
    expect(Math.max(Math.abs(low), Math.abs(high))).toBeLessThan(0.06);
    expect(drone.rotors.some(rotor => rotor.rotation.y !== first[drone.rotors.indexOf(rotor)])).toBe(true);
    const fresh = new DroneModel('scout');
    const [a, b] = fresh.rotors.map(rotor => rotor.rotation.y);
    fresh.update(1 / 60);
    expect(Math.sign(fresh.rotors[0].rotation.y - a)).toBe(-Math.sign(fresh.rotors[1].rotation.y - b));
  });

  it('places two display samples above the launch area terrain', () => {
    const samples = createSampleDrones(DEFAULT_SEED);
    expect(samples.map(drone => drone.kind)).toEqual(['scout', 'guardian']);
    for (const { group } of samples) {
      expect(Math.hypot(group.position.x, group.position.z)).toBeLessThan(40);
      expect(group.position.y - groundHeight(group.position.x, group.position.z, DEFAULT_SEED)).toBeGreaterThan(1.5);
    }
  });
});
