import { describe, expect, it } from 'vitest';
import { Group, InstancedMesh, Matrix4, Vector3 } from 'three';
import { TerrainChunks } from '../../src/render/chunks';
import { NearbyObstacles, rocksInChunk } from '../../src/world/obstacles';
import { CHUNK_SIZE, DEFAULT_SEED, GRID_STEP, chunkCoordinate, groundHeight, terrainVertex } from '../../src/world/terrain';

describe('seeded terrain', () => {
  it('reproduces terrain for the same seed and changes with the seed', () => {
    const heights = (seed: number) => [terrainVertex(18, -36, seed), terrainVertex(-30, 60, seed)];
    expect(heights(DEFAULT_SEED)).toEqual(heights(DEFAULT_SEED));
    expect(heights(DEFAULT_SEED)).not.toEqual(heights(DEFAULT_SEED + 1));
  });

  it('samples both triangles on the same diagonal the renderer uses', () => {
    const seed = DEFAULT_SEED;
    const tl = terrainVertex(0, 0, seed);
    const tr = terrainVertex(GRID_STEP, 0, seed);
    const bl = terrainVertex(0, GRID_STEP, seed);
    const br = terrainVertex(GRID_STEP, GRID_STEP, seed);
    expect(groundHeight(GRID_STEP / 4, GRID_STEP / 4, seed)).toBeCloseTo(tl / 2 + tr / 4 + bl / 4, 10);
    expect(groundHeight(GRID_STEP * 0.75, GRID_STEP * 0.75, seed)).toBeCloseTo(br / 2 + tr / 4 + bl / 4, 10);
  });

  it('keeps heights continuous at positive and negative chunk boundaries', () => {
    expect(chunkCoordinate(-0.01)).toBe(-1);
    expect(chunkCoordinate(-CHUNK_SIZE)).toBe(-1);
    expect(chunkCoordinate(CHUNK_SIZE)).toBe(1);
    for (const x of [-CHUNK_SIZE, 0, CHUNK_SIZE]) {
      const edge = groundHeight(x, 4.7, DEFAULT_SEED);
      expect(groundHeight(x - 0.00001, 4.7, DEFAULT_SEED)).toBeCloseTo(edge, 4);
      expect(groundHeight(x + 0.00001, 4.7, DEFAULT_SEED)).toBeCloseTo(edge, 4);
    }
  });

  it('reuses chunk and rock meshes after driving across a boundary', () => {
    const group = new Group();
    const terrain = new TerrainChunks(group, DEFAULT_SEED, 1);
    terrain.update(1, 1);
    const objects = group.children.filter(child => child instanceof Group);
    const overlap = objects.find((chunk) => chunk.position.x === 0 && chunk.position.z === 0)!;
    const rocks = overlap.children.find((child) => child instanceof InstancedMesh);
    expect(rocks?.count).toBeGreaterThan(0);
    const placements = rocksInChunk(0, 0, DEFAULT_SEED);
    const matrix = new Matrix4();
    const position = new Vector3();
    expect(rocks?.count).toBe(placements.length);
    placements.forEach((rock, index) => {
      rocks?.getMatrixAt(index, matrix);
      position.setFromMatrixPosition(matrix);
      expect(position.x).toBeCloseTo(rock.x, 4);
      expect(position.y).toBeCloseTo(rock.y, 4);
      expect(position.z).toBeCloseTo(rock.z, 4);
    });

    terrain.update(-1, CHUNK_SIZE + 1);
    expect(group.children.filter(child => child instanceof Group)).toEqual(objects);
    expect(overlap.position.toArray()).toEqual([0, 0, 0]);
    const positions = new Set(objects.map(({ position }) => `${position.x},${position.z}`));
    expect(positions.size).toBe(9);
    expect(positions.has(`${-2 * CHUNK_SIZE},${2 * CHUNK_SIZE}`)).toBe(true);
  });

  it('loads rock colliders from both sides of a chunk seam', () => {
    const obstacles = new NearbyObstacles(DEFAULT_SEED);
    obstacles.update(CHUNK_SIZE - 0.1, 0);
    for (const rock of rocksInChunk(1, 0, DEFAULT_SEED)) expect(obstacles.rocks).toContainEqual(rock);
    obstacles.update(CHUNK_SIZE + 0.1, 0);
    for (const rock of rocksInChunk(0, 0, DEFAULT_SEED)) expect(obstacles.rocks).toContainEqual(rock);
  });
});
