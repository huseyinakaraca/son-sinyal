import { Color, Group, InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createCombatState, stepCombat } from '../../src/game/combat';
import { DRIVE_STEP } from '../../src/game/drive';
import { isAtServiceStation } from '../../src/game/mission';
import { currentStoryStep, sideQuests } from '../../src/game/story';
import { shelterStatus } from '../../src/game/weather';
import { capacityPercent, createSupplies } from '../../src/game/supplies';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { TerrainChunks } from '../../src/render/chunks';
import { biomeWeights } from '../../src/world/biomes';
import { structuresForSeed } from '../../src/world/structures';
import { DEFAULT_SEED, groundHeight } from '../../src/world/terrain';

describe('v0.9.1 critical regression fixes', () => {
  it('writes rock matrices and colors to matching valid indices across biomes', () => {
    const group = new Group();
    const terrain = new TerrainChunks(group, DEFAULT_SEED, 0);
    // Test Kızıl Düzlük, Kristal Havzası and Kara Vadi chunks.
    for (const [x, z] of [[0, 0], [400, 0], [0, 380]]) {
      terrain.update(x, z);
      const chunkGroup = group.children.find(c => c instanceof Group)!;
      const rocks = chunkGroup.children.find(c => c instanceof InstancedMesh) as InstancedMesh;
      expect(rocks.count).toBeGreaterThan(0);
      const mat = new Matrix4();
      const pos = new Vector3();
      const color = new Color();
      for (let i = 0; i < rocks.count; i++) {
        rocks.getMatrixAt(i, mat);
        pos.setFromMatrixPosition(mat);
        expect(Number.isFinite(pos.x)).toBe(true);
        expect(Number.isFinite(pos.y)).toBe(true);
        expect(Number.isFinite(pos.z)).toBe(true);
        rocks.getColorAt(i, color);
        // None of the assigned colors should remain uninitialized black (0,0,0).
        expect(color.r + color.g + color.b).toBeGreaterThan(0.05);
      }
    }
  });

  it('computes energy and durability percentages against upgraded maximum capacity', () => {
    expect(capacityPercent(100, 100)).toBe(100);
    expect(capacityPercent(175, 175)).toBe(100);
    expect(capacityPercent(105, 210)).toBe(50);
    expect(capacityPercent(0, 175)).toBe(0);
    expect(capacityPercent(250, 210)).toBe(100);
  });

  it('fires Final Guardian boss alternatingly from left and right scaled weapon pods', () => {
    const combat = createCombatState(DEFAULT_SEED);
    const boss = combat.enemies.find(e => e.id === 'boss-1')!;
    boss.x = 0;
    boss.z = -60;
    boss.y = groundHeight(0, -60, DEFAULT_SEED) + 3.4;
    boss.homeX = 0;
    boss.homeZ = -60;
    boss.yaw = Math.PI; // Facing +Z toward rover
    boss.ai = 'attack';
    boss.fireCooldown = 0;

    const rover = { x: 0, z: -40, yaw: 0 };
    const supplies = createSupplies(100, 100);

    const shotXs: number[] = [];
    for (let i = 0; i < 200; i++) {
      stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
      for (const ev of combat.events) {
        if (ev.type === 'shot' && !ev.fromPlayer) shotXs.push(ev.x);
      }
      if (shotXs.length >= 2) break;
    }
    expect(shotXs.length).toBeGreaterThanOrEqual(2);
    expect(Math.abs(shotXs[0] - boss.x)).toBeGreaterThan(1.0);
    expect(Math.abs(shotXs[1] - boss.x)).toBeGreaterThan(1.0);
    expect(Math.sign(shotXs[0] - boss.x)).toBe(-Math.sign(shotXs[1] - boss.x));
  });

  it('restricts upgrades to the Service Station proximity', () => {
    const station = structuresForSeed(DEFAULT_SEED).find(s => s.kind === 'station')!;
    expect(isAtServiceStation({ x: station.x, z: station.z + 5, yaw: 0 }, DEFAULT_SEED)).toBe(true);
    expect(isAtServiceStation({ x: station.x + 40, z: station.z + 40, yaw: 0 }, DEFAULT_SEED)).toBe(false);
  });

  it('advances story guidance cleanly through steps 4–8 after explorationRewarded', () => {
    const state = createSupplies();
    state.repaired.add('kizil');
    state.repaired.add('kuzey');
    state.repaired.add('guney');
    state.defenseRewarded = true;
    state.terminalRead = true;
    state.wreckSalvaged = true;
    state.mineHarvested = true;
    state.explorationRewarded = true;
    expect(currentStoryStep(state).targetId).toBe('kristal-1');
    state.kristalSolved = true;
    expect(currentStoryStep(state).targetId).toBe('kara-1');
    state.karaCoreFound = true;
    expect(currentStoryStep(state).targetId).toBe('kuzey-1');
    state.kuzeySynced = true;
    expect(currentStoryStep(state).targetId).toBe('sinyal-merkezi');
  });

  it('distinguishes physical structure shelter from open safe zone and reports side quest progress', () => {
    const station = structuresForSeed(DEFAULT_SEED).find(s => s.kind === 'station')!;
    expect(shelterStatus({ x: station.x, z: station.z + 5, yaw: 0 }, DEFAULT_SEED)).toBe('structure');
    expect(shelterStatus({ x: 0, z: 0, yaw: 0 }, DEFAULT_SEED)).toBe('safezone');
    expect(shelterStatus({ x: 180, z: 0, yaw: 0 }, DEFAULT_SEED)).toBe('none');

    const state = createSupplies(100, 100, [0, 1, 2]);
    const salvager = sideQuests(state).find(q => q.id === 'salvager')!;
    expect(salvager.progress).toBe(3);
    expect(salvager.target).toBe(10);
  });

  it('transitions biome weights smoothly across old 96 m grid boundaries without jumps', () => {
    for (const z of [95.5, 96.5, 191.5, 192.5, 287.5]) {
      const a = biomeWeights(275, z - 0.5, DEFAULT_SEED);
      const b = biomeWeights(275, z + 0.5, DEFAULT_SEED);
      expect(Math.abs(a.kristal - b.kristal)).toBeLessThan(0.02);
      expect(Math.abs(a.kizil - b.kizil)).toBeLessThan(0.02);
    }
  });

  it('persists map waypoints across save/load and defaults older saves to null', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    };
    const supplies = createSupplies();
    writeCheckpoint(storage, DEFAULT_SEED, { x: 10, z: -20, yaw: 0 }, supplies, 1000, { x: 245.5, z: -310.25 });
    const loaded = readCheckpoint(storage);
    expect(loaded.waypoint).toEqual({ x: 245.5, z: -310.25 });

    // Older v4 save without waypoint field stays backward compatible.
    const raw = JSON.parse(store.get('son-sinyal:checkpoint')!);
    delete raw.waypoint;
    store.set('son-sinyal:checkpoint', JSON.stringify(raw));
    expect(readCheckpoint(storage).waypoint).toBeNull();
  });
});
