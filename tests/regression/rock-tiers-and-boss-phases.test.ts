import { describe, expect, it } from 'vitest';
import { createCombatState, stepCombat } from '../../src/game/combat';
import { DRIVE_STEP, TOP_SPEED, applySoftRockContacts, createRoverState, stepDrive } from '../../src/game/drive';
import { createSupplies } from '../../src/game/supplies';
import { createBiomeLandmarks } from '../../src/render/landmarks';
import { EM_ANOMALIES, biomeEmAnomaly } from '../../src/world/biomes';
import { MEDIUM_ROCK_SIZE, NearbyObstacles, SMALL_ROCK_SIZE, type Rock } from '../../src/world/obstacles';
import { DEFAULT_SEED, groundHeight } from '../../src/world/terrain';

describe('v0.11.0 player feedback & gameplay quality', () => {
  it('allows driving smoothly over small rocks, drags mildly on medium rocks, and stops only on large rocks', () => {
    const obstacles = new NearbyObstacles(DEFAULT_SEED);
    obstacles.update(0, 0);
    // Every soft rock is excluded from solid footprints, every large rock stays solid.
    for (const sr of obstacles.softRocks) {
      expect(sr.size).toBeLessThan(MEDIUM_ROCK_SIZE);
      expect(obstacles.footprints).not.toContain(sr);
    }

    const smallRock: Rock = { x: 0, z: -2, y: 0, size: SMALL_ROCK_SIZE - 0.2, slot: 0, radius: 0.7 };
    const medRock: Rock = { x: 0, z: -2, y: 0, size: SMALL_ROCK_SIZE + 0.1, slot: 1, radius: 1.2 };
    const roverSmall = { ...createRoverState({ x: 0, z: -2, yaw: 0 }), speed: TOP_SPEED };
    const roverMed = { ...createRoverState({ x: 0, z: -2, yaw: 0 }), speed: TOP_SPEED };
    const bumpSmall = applySoftRockContacts(roverSmall, [smallRock], DRIVE_STEP);
    const bumpMed = applySoftRockContacts(roverMed, [medRock], DRIVE_STEP);
    expect(bumpSmall).toBeGreaterThan(0);
    expect(bumpMed).toBeGreaterThan(bumpSmall);
    expect(roverSmall.speed).toBeGreaterThan(roverMed.speed);
    expect(roverSmall.speed).toBeGreaterThan(TOP_SPEED * 0.99);

    // Large rock still blocks solidly in stepDrive.
    const roverLarge = { ...createRoverState({ x: 0, z: 0, yaw: 0 }), speed: TOP_SPEED };
    const largeFootprint = [{ x: 0, z: -8, radius: 1.8 }];
    for (let i = 0; i < 120; i++) stepDrive(roverLarge, { throttle: 1, steer: 0 }, DRIVE_STEP, largeFootprint);
    expect(roverLarge.speed).toBeLessThan(0.2);
    expect(roverLarge.z).toBeGreaterThan(-6);
  });

  it('transitions Final Guardian boss across 3 tactical phases with shield and vulnerable core multipliers', () => {
    const combat = createCombatState(DEFAULT_SEED);
    const boss = combat.enemies.find(e => e.id === 'boss-1')!;
    boss.x = 0;
    boss.z = -58;
    boss.y = groundHeight(0, -58, DEFAULT_SEED) + 3.5;
    boss.homeX = 0;
    boss.homeZ = -58;
    boss.yaw = Math.PI;
    boss.ai = 'attack';
    expect(boss.maxHp).toBe(540);
    expect(boss.phase).toBe(1);

    const rover = { x: 0, z: -36, yaw: 0 };
    const supplies = createSupplies(100, 100);

    // Drop HP below 66% -> Phase 2 triggers with active shield.
    boss.hp = boss.maxHp * 0.6;
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(boss.phase).toBe(2);
    expect(boss.shieldActive).toBe(true);
    expect(combat.events.some(e => e.type === 'phase' && e.phase === 2)).toBe(true);

    // Shield reduces incoming damage to 15%.
    const hpBeforeShieldHit = boss.hp;
    combat.projectiles[0] = {
      active: true, fromPlayer: true,
      x: boss.x, y: boss.y, z: boss.z + 0.1,
      vx: 0, vy: 0, vz: -20, damage: 100, life: 1,
    };
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(hpBeforeShieldHit - boss.hp).toBeCloseTo(15, 1);

    // Vulnerable core amplifies incoming damage in Phase 3 to 200%.
    boss.hp = boss.maxHp * 0.3;
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(boss.phase).toBe(3);
    boss.shieldActive = false;
    boss.vulnerableTimer = 2.0;
    const hpBeforeVulnHit = boss.hp;
    combat.projectiles[0] = {
      active: true, fromPlayer: true,
      x: boss.x, y: boss.y, z: boss.z + 0.1,
      vx: 0, vy: 0, vz: -20, damage: 50, life: 1,
    };
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(hpBeforeVulnHit - boss.hp).toBeCloseTo(100, 1);
  });

  it('builds monumental landmarks for all 4 biomes and computes Kristal EM anomaly strength', () => {
    const landmarks = createBiomeLandmarks(DEFAULT_SEED);
    expect(landmarks.some(l => l.name.startsWith('landmark-arch-'))).toBe(true);
    expect(landmarks.some(l => l.name.startsWith('landmark-crystal-'))).toBe(true);
    expect(landmarks.some(l => l.name.startsWith('landmark-em-'))).toBe(true);
    expect(landmarks.some(l => l.name.startsWith('landmark-basalt-'))).toBe(true);
    expect(landmarks.some(l => l.name.startsWith('landmark-ice-'))).toBe(true);

    expect(biomeEmAnomaly(0, 0, DEFAULT_SEED)).toBe(0);
    const p = EM_ANOMALIES[0];
    expect(biomeEmAnomaly(p.x, p.z, DEFAULT_SEED)).toBeGreaterThan(0.5);
  });
});
