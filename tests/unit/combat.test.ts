import { describe, expect, it } from 'vitest';
import { createCombatState, hasLineOfSight, resetCombatThreat, stepCombat } from '../../src/game/combat';
import {
  DEFENSE_MISSION,
  ENEMY_CONFIG,
  ENEMY_SPAWNS,
  SAFE_ZONE,
  TURRET_CONFIG,
} from '../../src/game/combatConfig';
import { DRIVE_STEP } from '../../src/game/drive';
import { claimDefenseReward, defenseProgress, isDefenseUnlocked } from '../../src/game/mission';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { CARGO_CAPACITY, cargoSize, createSupplies, grantResource, recoverRoverSupplies } from '../../src/game/supplies';
import { RELAYS } from '../../src/world/obstacles';
import { DEFAULT_SEED, groundHeight } from '../../src/world/terrain';

function memoryStorage() {
  let raw = '';
  return {
    getItem: () => raw,
    setItem: (_k: string, v: string) => { raw = v; },
  };
}

describe('enemy combat config & spawns', () => {
  it('places all functional patrol spawns outside the safe zone', () => {
    expect(ENEMY_SPAWNS.length).toBeGreaterThanOrEqual(4);
    for (const spawn of ENEMY_SPAWNS) {
      expect(Math.hypot(spawn.homeX - SAFE_ZONE.x, spawn.homeZ - SAFE_ZONE.z)).toBeGreaterThan(SAFE_ZONE.radius + 10);
    }
  });

  it('differentiates Scout and Guardian stats clearly', () => {
    expect(ENEMY_CONFIG.scout.speed).toBeGreaterThan(ENEMY_CONFIG.guardian.speed);
    expect(ENEMY_CONFIG.scout.maxHp).toBeLessThan(ENEMY_CONFIG.guardian.maxHp);
    expect(ENEMY_CONFIG.scout.damage).toBeLessThan(ENEMY_CONFIG.guardian.damage);
  });
});

describe('enemy AI state transitions & safe zone', () => {
  it('transitions patrol -> alert -> chase -> attack -> return and protects the safe zone', () => {
    const combat = createCombatState(DEFAULT_SEED);
    const scout = combat.enemies.find(e => e.kind === 'scout')!;
    scout.x = 0;
    scout.z = -90;
    scout.y = groundHeight(scout.x, scout.z, DEFAULT_SEED) + ENEMY_CONFIG.scout.hoverHeight;
    scout.homeX = 0;
    scout.homeZ = -90;

    const supplies = createSupplies();
    expect(scout.ai).toBe('patrol');

    // Bring rover into detect range (38m) but outside attack range (26m).
    const rover = { x: 0, z: -58, yaw: 0 };
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP);
    expect(scout.ai).toBe('alert');

    // Wait out the alert timer -> chase/attack.
    for (let i = 0; i < 65; i++) {
      stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    }
    expect(scout.ai === 'chase' || scout.ai === 'attack').toBe(true);

    // Move rover inside attack range -> attack.
    rover.z = scout.z + 18;
    for (let i = 0; i < 20; i++) {
      stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP);
    }
    expect(scout.ai).toBe('attack');

    // Retreat into safe zone -> enemy immediately returns and never enters safe zone.
    rover.x = 0;
    rover.z = 0;
    for (let i = 0; i < 120; i++) {
      stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP);
      expect(Math.hypot(scout.x - SAFE_ZONE.x, scout.z - SAFE_ZONE.z)).toBeGreaterThanOrEqual(SAFE_ZONE.radius);
    }
    expect(scout.ai === 'return' || scout.ai === 'patrol').toBe(true);
  });
});

describe('turret targeting, firing, LOS and energy', () => {
  it('alternates twin barrels, enforces cooldown, consumes energy and respects LOS obstacles', () => {
    const combat = createCombatState(DEFAULT_SEED);
    const scout = combat.enemies[0];
    scout.x = 0;
    scout.z = -62;
    scout.y = groundHeight(0, -62, DEFAULT_SEED) + 2.1;
    scout.homeX = 0;
    scout.homeZ = -62;

    const rover = { x: 0, z: -42, yaw: 0 };
    const supplies = createSupplies(100, 100);

    // Aim turret toward enemy with auto-defense disabled to test manual firing.
    for (let i = 0; i < 30; i++) {
      stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    }
    expect(combat.turret.targetId).toBe(scout.id);

    // First shot fires barrel 0 and drains energyCost.
    const fired1 = stepCombat(combat, rover, supplies, true, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(fired1).toBe(true);
    expect(supplies.energy).toBeCloseTo(100 - TURRET_CONFIG.energyCost, 4);
    expect(combat.turret.nextBarrel).toBe(1);
    expect(combat.turret.recoil[0]).toBe(1);
    expect(combat.turret.muzzleFlash[0]).toBe(1);

    // Immediately next tick is blocked by cooldown.
    const firedImmediate = stepCombat(combat, rover, supplies, true, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(firedImmediate).toBe(false);

    // After cooldown expires, fires barrel 1.
    for (let i = 0; i < Math.ceil(TURRET_CONFIG.fireCooldown / DRIVE_STEP); i++) {
      stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    }
    const fired2 = stepCombat(combat, rover, supplies, true, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(fired2).toBe(true);
    expect(combat.turret.nextBarrel).toBe(0);
    expect(combat.turret.recoil[1]).toBe(1);

    // Cannot fire with insufficient energy.
    supplies.energy = TURRET_CONFIG.energyCost - 0.1;
    for (let i = 0; i < 30; i++) {
      stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    }
    expect(stepCombat(combat, rover, supplies, true, [], DEFAULT_SEED, DRIVE_STEP, false)).toBe(false);

    // Rock blocks line of sight.
    const blockingRock = {
      x: 0,
      z: -52,
      y: groundHeight(0, -52, DEFAULT_SEED) + 1.5,
      size: 4,
      radius: 3.5,
      slot: 0,
    };
    const from = { x: 0, y: groundHeight(0, -42, DEFAULT_SEED) + TURRET_CONFIG.mountY, z: -42 };
    const to = { x: scout.x, y: scout.y, z: scout.z };
    expect(hasLineOfSight(from, to, DEFAULT_SEED, [])).toBe(true);
    expect(hasLineOfSight(from, to, DEFAULT_SEED, [blockingRock])).toBe(false);

    // Relay blocks line of sight.
    const relay = RELAYS[0];
    const rBase = groundHeight(relay.x, relay.z, DEFAULT_SEED);
    expect(hasLineOfSight(
      { x: relay.x - 12, y: rBase + 3, z: relay.z },
      { x: relay.x + 12, y: rBase + 3, z: relay.z },
      DEFAULT_SEED,
      [],
    )).toBe(false);
  });
});

describe('damage, loot, cargo capacity and emergency recovery', () => {
  it('destroys enemies, awards loot respecting cargo capacity, and damages player', () => {
    const combat = createCombatState(DEFAULT_SEED);
    const scout = combat.enemies.find(e => e.kind === 'scout')!;
    scout.x = 0;
    scout.z = -56;
    scout.y = groundHeight(0, -56, DEFAULT_SEED) + 2.1;
    scout.homeX = 0;
    scout.homeZ = -56;
    scout.hp = 10;

    const rover = { x: 0, z: -42, yaw: 0 };
    const supplies = createSupplies(100, 100);
    let destroyed = false;
    for (let i = 0; i < 60; i++) {
      stepCombat(combat, rover, supplies, true, [], DEFAULT_SEED, DRIVE_STEP);
      if (combat.events.some(e => e.type === 'destroyed' && e.enemyId === scout.id)) {
        destroyed = true;
        break;
      }
    }
    expect(destroyed).toBe(true);
    expect(scout.alive).toBe(false);
    expect(supplies.defeated.has(scout.id)).toBe(true);
    expect(cargoSize(supplies)).toBe(1);
    expect(supplies.earned.reduce((a, b) => a + b, 0)).toBe(1);

    // Full cargo prevents extra loot from overflowing.
    const full = createSupplies(100, 100, Array.from({ length: CARGO_CAPACITY }, (_, i) => i));
    expect(grantResource(full, 0, 2)).toBe(0);
    expect(cargoSize(full)).toBe(CARGO_CAPACITY);

    // Incoming enemy projectile reduces player durability.
    const p = combat.projectiles[0];
    p.active = true;
    p.fromPlayer = false;
    p.x = rover.x;
    p.y = groundHeight(rover.x, rover.z, DEFAULT_SEED) + 1.2;
    p.z = rover.z;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.damage = 25;
    p.life = 1;
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP);
    expect(supplies.durability).toBe(75);
  });

  it('recovers disabled rover without erasing cargo or mission progress', () => {
    const combat = createCombatState(DEFAULT_SEED);
    combat.enemies[0].ai = 'attack';
    combat.projectiles[0].active = true;
    const supplies = createSupplies(5, 0, [0, 1, 2], [RELAYS[0].id]);
    supplies.defeated.add('scout-1');
    recoverRoverSupplies(supplies);
    resetCombatThreat(combat);

    expect(supplies.durability).toBe(45);
    expect(supplies.energy).toBe(40);
    expect(supplies.repaired.has(RELAYS[0].id)).toBe(true);
    expect(supplies.defeated.has('scout-1')).toBe(true);
    expect(combat.projectiles.some(p => p.active)).toBe(false);
    expect(combat.enemies[0].ai).toBe('return');
  });
});

describe('defense mission & backward-compatible save', () => {
  it('unlocks after 3 relays including legacy saves, grants reward once, and persists across reload', () => {
    const store = memoryStorage();
    // Simulate a legacy v4 save that finished all 3 relays before v0.4.0.
    store.setItem('', JSON.stringify({
      version: 4,
      seed: DEFAULT_SEED,
      x: 10,
      z: -20,
      yaw: 0,
      energy: 80,
      durability: 90,
      collected: [0, 2, 3, 5, 6, 8],
      discovered: true,
      repaired: RELAYS.map(r => r.id),
      spent: [0, 0, 0],
      upgraded: false,
      tick: 1200,
    }));

    const loaded = readCheckpoint(store);
    expect(isDefenseUnlocked(loaded.supplies)).toBe(true);
    expect(loaded.supplies.defenseRewarded).toBe(false);
    expect(defenseProgress(loaded.supplies).complete).toBe(false);

    // Defeat 3 Scouts and 1 Guardian.
    loaded.supplies.defeated.add('scout-1');
    loaded.supplies.defeated.add('scout-2');
    loaded.supplies.defeated.add('scout-3');
    loaded.supplies.defeated.add('guardian-1');
    expect(defenseProgress(loaded.supplies).complete).toBe(true);

    const reward = claimDefenseReward(loaded.supplies);
    expect(reward).toEqual([...DEFENSE_MISSION.reward]);
    expect(loaded.supplies.defenseRewarded).toBe(true);
    expect(cargoSize(loaded.supplies)).toBe(DEFENSE_MISSION.reward[0] + DEFENSE_MISSION.reward[1] + DEFENSE_MISSION.reward[2]);

    // Reload: cannot claim reward a second time.
    writeCheckpoint(store, loaded.seed, loaded, loaded.supplies, loaded.tick);
    const reloaded = readCheckpoint(store);
    expect(reloaded.supplies.defenseRewarded).toBe(true);
    expect(reloaded.supplies.defeated.size).toBe(4);
    expect(reloaded.supplies.cargo).toEqual([...DEFENSE_MISSION.reward]);
    expect(claimDefenseReward(reloaded.supplies)).toBeUndefined();
  });
});

describe('v0.4.1 auto-defense, lead targeting and reaction timing', () => {
  it('uses 0.8 energy per shot and automatically engages aggressive drones when enabled', () => {
    expect(TURRET_CONFIG.energyCost).toBe(0.8);
    const combat = createCombatState(DEFAULT_SEED);
    const scout = combat.enemies[0];
    scout.x = 0;
    scout.z = -62;
    scout.y = groundHeight(0, -62, DEFAULT_SEED) + 2.1;
    scout.homeX = 0;
    scout.homeZ = -62;
    scout.ai = 'chase';

    const rover = { x: 0, z: -42, yaw: 0 };
    const supplies = createSupplies(100, 100);

    // Auto-defense OFF: does not fire without manual input.
    let firedOff = false;
    for (let i = 0; i < 30; i++) {
      if (stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false)) firedOff = true;
    }
    expect(firedOff).toBe(false);
    expect(supplies.energy).toBe(100);

    // Manual fire still works when auto-defense is OFF.
    expect(stepCombat(combat, rover, supplies, true, [], DEFAULT_SEED, DRIVE_STEP, false)).toBe(true);
    expect(supplies.energy).toBeCloseTo(99.2, 4);

    // Wait out cooldown, then auto-defense ON fires without Space.
    let autoFired = false;
    for (let i = 0; i < 40; i++) {
      if (stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, true)) {
        autoFired = true;
        break;
      }
    }
    expect(autoFired).toBe(true);
    expect(supplies.energy).toBeCloseTo(98.4, 4);
  });

  it('hits a close downhill moving Scout reliably with lead prediction and shot depression', () => {
    const combat = createCombatState(DEFAULT_SEED);
    const scout = combat.enemies[0];
    scout.x = 2;
    scout.z = -50;
    scout.y = groundHeight(2, -50, DEFAULT_SEED) - 0.5;
    scout.homeX = 2;
    scout.homeZ = -50;
    scout.vx = 4;
    scout.vz = 0;
    scout.ai = 'attack';
    scout.fireCooldown = 10;

    const rover = { x: 0, z: -42, yaw: 0 };
    const supplies = createSupplies(100, 100);
    const startHp = scout.hp;

    for (let i = 0; i < 60; i++) {
      stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, true);
      if (scout.hp < startHp) break;
    }
    expect(scout.hp).toBeLessThan(startHp);
  });

  it('gives the player reaction time before an aggroed drone fires its first shot', () => {
    const combat = createCombatState(DEFAULT_SEED);
    const scout = combat.enemies[0];
    scout.x = 0;
    scout.z = -60;
    scout.y = groundHeight(0, -60, DEFAULT_SEED) + 2.1;
    scout.homeX = 0;
    scout.homeZ = -60;
    scout.fireCooldown = 0;

    const rover = { x: 0, z: -42, yaw: 0 };
    const supplies = createSupplies(100, 100);
    let enemyShotAt = -1;
    for (let i = 0; i < 120; i++) {
      stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
      if (combat.events.some(e => e.type === 'shot' && !e.fromPlayer)) {
        enemyShotAt = i * DRIVE_STEP;
        break;
      }
    }
    expect(enemyShotAt).toBeGreaterThanOrEqual(ENEMY_CONFIG.scout.alertDuration + ENEMY_CONFIG.scout.attackWarmup - 0.05);
  });

  it('populates biome drone patrols and drives Final Guardian 2-phase shield & 3-bolt salvo', () => {
    expect(ENEMY_SPAWNS.some(s => s.id === 'scout-kristal')).toBe(true);
    expect(ENEMY_SPAWNS.some(s => s.id === 'guardian-kara')).toBe(true);
    expect(ENEMY_SPAWNS.some(s => s.id === 'scout-kuzey')).toBe(true);

    const combat = createCombatState(DEFAULT_SEED);
    const boss = combat.enemies.find(e => e.id === 'boss-1')!;
    boss.x = 0;
    boss.z = -62;
    boss.y = groundHeight(0, -62, DEFAULT_SEED) + 3.4;
    boss.homeX = 0;
    boss.homeZ = -62;
    boss.ai = 'attack';
    boss.hp = boss.maxHp * 0.45;
    boss.shieldTimer = 0.01;
    boss.fireCooldown = 0;

    const rover = { x: 0, z: -40, yaw: 0 };
    const supplies = createSupplies(100, 100);
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(boss.phase).toBe(2);
    expect(boss.shieldActive).toBe(true);
    expect(combat.projectiles.filter(p => p.active && !p.fromPlayer).length).toBeGreaterThanOrEqual(3);
  });
});
