import { Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createRoverState, DRIVE_STEP, WHEEL_RADIUS } from '../../src/game/drive';
import { RoverModel } from '../../src/render/rover';
import { DEFAULT_SEED, groundHeight } from '../../src/world/terrain';

describe.each([false, true])('rover geometry (compact = %s)', compact => {
  it('keeps six shared wheels on the rendered ground, including across a chunk boundary', () => {
    const model = new RoverModel(compact);
    const state = createRoverState({ x: 63.84, z: -47, yaw: 0.6 });
    const wheels: Mesh[] = [];
    model.group.traverse(part => {
      if (part instanceof Mesh && part.name === 'wheel') wheels.push(part);
    });
    expect(wheels).toHaveLength(6);
    expect(new Set(wheels.map(wheel => wheel.geometry)).size).toBe(1);

    for (const x of [63.84, 64.04]) {
      state.x = x;
      model.update(state, DEFAULT_SEED, DRIVE_STEP);
      for (const wheel of wheels) {
        const position = wheel.getWorldPosition(new Vector3());
        const ground = groundHeight(position.x, position.z, DEFAULT_SEED);
        expect(position.y - ground).toBeCloseTo(WHEEL_RADIUS, 5);
      }
    }
    expect(wheels.every(wheel => Math.abs(wheel.rotation.x) > 0.01)).toBe(true);
  });
});
