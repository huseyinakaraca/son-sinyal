import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import type { CombatEvent, Projectile } from '../game/combat';
import { MAX_PROJECTILES } from '../game/combatConfig';
import { groundHeight } from '../world/terrain';

const MAX_DEBRIS = 96;
const MAX_FLASHES = 32;
const MAX_SMOKE = 48;

interface DebrisParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scale: number;
  life: number;
  maxLife: number;
  color: Color;
}

interface FlashParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  scaleStart: number;
  scaleEnd: number;
  life: number;
  maxLife: number;
  color: Color;
}

const PLAYER_BOLT = new Color(0x73faff);
const ENEMY_BOLT = new Color(0xff5a2c);
const ENEMY_BOLT_NIGHT = new Color(0xff2e14).multiplyScalar(2.1);
const ENEMY_BOLT_TEMP = new Color();
const PLAYER_FLASH = new Color(0x88ffff);
const HIT_FLASH = new Color(0xffb454);
const SHIELD_FLASH = new Color(0x66e8ff);
const CRIT_FLASH = new Color(0xffdf55);
const RELAY_WAVE = new Color(0x66ffda);
const BLAST_FLASH = new Color(0xff6b28);
const PICKUP_COLORS = [new Color(0xe3ded3), new Color(0x7de0d0), new Color(0xd2a1ff)];
const SMOKE_COLOR = new Color(0x2a2d30);
const DEBRIS_COLORS = [new Color(0x343d42), new Color(0x505f65), new Color(0xff6616), new Color(0x778384)];
const FORWARD = new Vector3(0, 0, 1);

export class CombatFx {
  readonly group = new Group();
  private readonly bolts: InstancedMesh;
  private readonly debrisMesh: InstancedMesh;
  private readonly flashMesh: InstancedMesh;
  private readonly smokeMesh: InstancedMesh;
  private readonly debris: DebrisParticle[];
  private readonly flashes: FlashParticle[];
  private readonly smoke: FlashParticle[];
  private readonly dummy = new Object3D();
  private readonly dir = new Vector3();
  private readonly quat = new Quaternion();
  private debrisCursor = 0;
  private prevBolts = 0;
  private prevDebris = 0;
  private prevFlashes = 0;
  private prevSmoke = 0;
  private flashCursor = 0;
  private smokeCursor = 0;
  private smokeTimer = 0;
  private roverSmokeTimer = 0;
  private debrisSeed = 1337;

  constructor() {
    const boltGeo = new BoxGeometry(0.10, 0.10, 1.85);
    const boltMat = new MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      blending: AdditiveBlending,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.bolts = new InstancedMesh(boltGeo, boltMat, MAX_PROJECTILES);
    this.bolts.instanceMatrix.setUsage(DynamicDrawUsage);
    this.bolts.frustumCulled = false;
    this.bolts.count = 0;
    this.bolts.visible = false;

    const shardGeo = new BoxGeometry(0.24, 0.12, 0.34);
    const shardMat = new MeshStandardMaterial({ roughness: 0.72, metalness: 0.3, flatShading: true });
    this.debrisMesh = new InstancedMesh(shardGeo, shardMat, MAX_DEBRIS);
    this.debrisMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.count = 0;
    this.debrisMesh.visible = false;

    const flashGeo = new SphereGeometry(0.5, 8, 6);
    const flashMat = new MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      blending: AdditiveBlending,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.flashMesh = new InstancedMesh(flashGeo, flashMat, MAX_FLASHES);
    this.flashMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.flashMesh.frustumCulled = false;
    this.flashMesh.count = 0;
    this.flashMesh.visible = false;

    this.debris = Array.from({ length: MAX_DEBRIS }, () => ({
      active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, scale: 1, life: 0, maxLife: 1, color: new Color(),
    }));
    this.flashes = Array.from({ length: MAX_FLASHES }, () => ({
      active: false, x: 0, y: 0, z: 0, scaleStart: 0.3, scaleEnd: 1, life: 0, maxLife: 0.2, color: new Color(),
    }));
    const smokeGeo = new SphereGeometry(0.32, 6, 5);
    const smokeMat = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.smokeMesh = new InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE);
    this.smokeMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.smokeMesh.frustumCulled = false;
    this.smokeMesh.count = 0;
    this.smokeMesh.visible = false;
    this.smoke = Array.from({ length: MAX_SMOKE }, () => ({
      active: false, x: 0, y: 0, z: 0, scaleStart: 0.4, scaleEnd: 1.8, life: 0, maxLife: 0.9, color: new Color(SMOKE_COLOR),
    }));

    this.group.add(this.bolts, this.debrisMesh, this.flashMesh, this.smokeMesh);
  }

  private rand(): number {
    let x = this.debrisSeed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.debrisSeed = x >>> 0;
    return this.debrisSeed / 4_294_967_296;
  }

  private spawnFlash(x: number, y: number, z: number, start: number, end: number, duration: number, color: Color): void {
    const f = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % MAX_FLASHES;
    f.active = true;
    f.x = x;
    f.y = y;
    f.z = z;
    f.scaleStart = start;
    f.scaleEnd = end;
    f.life = duration;
    f.maxLife = duration;
    f.color.copy(color);
  }

  private spawnDebris(x: number, y: number, z: number, count: number, power: number): void {
    for (let i = 0; i < count; i++) {
      const idx = this.debrisCursor;
      this.debrisCursor = (this.debrisCursor + 1) % MAX_DEBRIS;
      const d = this.debris[idx];
      const angle = this.rand() * Math.PI * 2;
      const speed = (2 + this.rand() * 7) * power;
      d.active = true;
      d.x = x + (this.rand() - 0.5) * 0.4;
      d.y = y + (this.rand() - 0.5) * 0.4;
      d.z = z + (this.rand() - 0.5) * 0.4;
      d.vx = Math.cos(angle) * speed;
      d.vy = (2.5 + this.rand() * 6.5) * power;
      d.vz = Math.sin(angle) * speed;
      d.rx = this.rand() * Math.PI;
      d.ry = this.rand() * Math.PI;
      d.rz = this.rand() * Math.PI;
      d.vrx = (this.rand() - 0.5) * 14;
      d.vry = (this.rand() - 0.5) * 14;
      d.scale = (0.55 + this.rand() * 1.1) * (power > 1.1 ? 1.25 : 0.75);
      d.life = 0.75 + this.rand() * 0.9;
      d.maxLife = d.life;
      d.color.copy(DEBRIS_COLORS[i % DEBRIS_COLORS.length]);
    }
  }

  spawnPickupBurst(x: number, y: number, z: number, kind: number): void {
    const color = PICKUP_COLORS[kind % PICKUP_COLORS.length];
    this.spawnFlash(x, y + 0.55, z, 0.25, 1.45, 0.32, color);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + this.rand() * 0.4;
      const idx = this.smokeCursor;
      this.smokeCursor = (this.smokeCursor + 1) % MAX_SMOKE;
      const s = this.smoke[idx];
      s.active = true;
      s.x = x + Math.cos(a) * 0.35;
      s.y = y + 0.45 + this.rand() * 0.25;
      s.z = z + Math.sin(a) * 0.35;
      s.scaleStart = 0.25;
      s.scaleEnd = 0.04;
      s.life = 0.48;
      s.maxLife = 0.48;
      s.color.copy(color);
    }
  }

  spawnRelayPulse(x: number, y: number, z: number): void {
    this.spawnFlash(x, y + 2.2, z, 0.8, 12.5, 0.72, RELAY_WAVE);
    this.spawnFlash(x, y + 6.5, z, 0.5, 7.2, 0.58, PLAYER_FLASH);
  }

  spawnBossPhaseBurst(x: number, y: number, z: number, phase: number): void {
    const color = phase >= 3 ? ENEMY_BOLT : SHIELD_FLASH;
    this.spawnFlash(x, y, z, 1.1, 8.8, 0.56, color);
    this.spawnFlash(x, y, z, 0.6, 5.4, 0.34, CRIT_FLASH);
    this.spawnDebris(x, y, z, 10, 1.1);
  }

  spawnFinaleBurst(x: number, y: number, z: number): void {
    this.spawnFlash(x, y + 2.4, z, 1.0, 16.0, 0.95, RELAY_WAVE);
    this.spawnFlash(x, y + 7.5, z, 0.8, 11.0, 0.78, CRIT_FLASH);
    this.spawnFlash(x, y + 12.0, z, 0.6, 9.0, 0.72, PLAYER_FLASH);
  }

  emitRoverDamageSmoke(x: number, y: number, z: number, durabilityRatio: number, dt: number): void {
    if (durabilityRatio >= 0.35 || durabilityRatio <= 0) return;
    this.roverSmokeTimer -= dt;
    if (this.roverSmokeTimer > 0) return;
    this.roverSmokeTimer = durabilityRatio < 0.18 ? 0.14 : 0.28;
    const idx = this.smokeCursor;
    this.smokeCursor = (this.smokeCursor + 1) % MAX_SMOKE;
    const s = this.smoke[idx];
    s.active = true;
    s.x = x + (this.rand() - 0.5) * 0.5;
    s.y = y + this.rand() * 0.2;
    s.z = z + (this.rand() - 0.5) * 0.5;
    s.scaleStart = 0.3;
    s.scaleEnd = 1.2;
    s.life = 0.75;
    s.maxLife = 0.75;
    s.color.copy(this.rand() < (durabilityRatio < 0.2 ? 0.28 : 0.12) ? BLAST_FLASH : SMOKE_COLOR);
  }

  emitDamagedSmoke(enemies: readonly { alive: boolean; x: number; y: number; z: number; hp: number; maxHp: number; kind: string }[], dt: number): void {
    this.smokeTimer -= dt;
    if (this.smokeTimer > 0) return;
    this.smokeTimer = 0.14;
    for (const e of enemies) {
      if (!e.alive || e.hp / e.maxHp > 0.55) continue;
      const idx = this.smokeCursor;
      this.smokeCursor = (this.smokeCursor + 1) % MAX_SMOKE;
      const s = this.smoke[idx];
      s.active = true;
      s.x = e.x + (this.rand() - 0.5) * 0.7;
      s.y = e.y + 0.3 + this.rand() * 0.4;
      s.z = e.z + (this.rand() - 0.5) * 0.7;
      s.scaleStart = e.kind === 'boss' ? 0.85 : 0.42;
      s.scaleEnd = e.kind === 'boss' ? 2.6 : 1.4;
      s.life = 0.85;
      s.maxLife = 0.85;
      s.color.copy(this.rand() < 0.22 ? BLAST_FLASH : SMOKE_COLOR);
    }
  }

  emit(events: readonly CombatEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'shot') {
        this.spawnFlash(
          ev.x, ev.y, ev.z,
          ev.fromPlayer ? 0.52 : 0.38,
          ev.fromPlayer ? 0.08 : 0.06,
          0.1,
          ev.fromPlayer ? PLAYER_FLASH : ENEMY_BOLT,
        );
      } else if (ev.type === 'hit') {
        const flashColor = ev.isPlayer
          ? ENEMY_BOLT
          : ev.hitKind === 'shield'
            ? SHIELD_FLASH
            : ev.hitKind === 'crit'
              ? CRIT_FLASH
              : HIT_FLASH;
        const endScale = ev.hitKind === 'crit' ? 1.85 : ev.hitKind === 'shield' ? 1.55 : 1.25;
        this.spawnFlash(ev.x, ev.y, ev.z, 0.38, endScale, ev.hitKind === 'crit' ? 0.22 : 0.17, flashColor);
        this.spawnDebris(ev.x, ev.y, ev.z, ev.isPlayer ? 5 : ev.hitKind === 'crit' ? 6 : 4, ev.hitKind === 'crit' ? 1.05 : 0.75);
      } else if (ev.type === 'destroyed') {
        const isBoss = ev.kind === 'boss';
        const big = ev.kind === 'guardian' || isBoss;
        this.spawnFlash(ev.x, ev.y, ev.z, isBoss ? 1.4 : 0.9, isBoss ? 8.2 : big ? 5.2 : 3.2, isBoss ? 0.65 : big ? 0.42 : 0.3, BLAST_FLASH);
        this.spawnFlash(ev.x, ev.y, ev.z, isBoss ? 1.0 : 0.6, isBoss ? 5.0 : big ? 3.0 : 1.9, isBoss ? 0.38 : 0.2, HIT_FLASH);
        if (isBoss) this.spawnFlash(ev.x, ev.y, ev.z, 0.8, 9.5, 0.5, PLAYER_FLASH);
        this.spawnDebris(ev.x, ev.y, ev.z, isBoss ? 28 : big ? 16 : 10, isBoss ? 1.65 : big ? 1.3 : 1.0);
      }
    }
  }

  update(projectiles: readonly Projectile[], dt: number, seed: number, nightFactor = 0): void {
    let boltCount = 0;
    ENEMY_BOLT_TEMP.copy(ENEMY_BOLT).lerp(ENEMY_BOLT_NIGHT, nightFactor);
    const enemyScale = 1.35 + nightFactor * 0.4;
    for (const p of projectiles) {
      if (!p.active) continue;
      this.dir.set(p.vx, p.vy, p.vz).normalize();
      this.quat.setFromUnitVectors(FORWARD, this.dir);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.quaternion.copy(this.quat);
      this.dummy.scale.set(
        p.fromPlayer ? 1 : enemyScale,
        p.fromPlayer ? 1 : enemyScale,
        p.fromPlayer ? 1.1 : 1.0 + nightFactor * 0.35,
      );
      this.dummy.updateMatrix();
      this.bolts.setMatrixAt(boltCount, this.dummy.matrix);
      this.bolts.setColorAt(boltCount, p.fromPlayer ? PLAYER_BOLT : ENEMY_BOLT_TEMP);
      boltCount++;
    }
    this.bolts.count = boltCount;
    this.bolts.visible = boltCount > 0;
    if (boltCount > 0 || this.prevBolts > 0) {
      this.bolts.instanceMatrix.needsUpdate = true;
      if (this.bolts.instanceColor) this.bolts.instanceColor.needsUpdate = true;
    }
    this.prevBolts = boltCount;

    let debrisCount = 0;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = this.debris[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        continue;
      }
      d.vy -= 14.5 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      const floor = groundHeight(d.x, d.z, seed) + 0.08;
      if (d.y < floor) {
        d.y = floor;
        d.vy = Math.abs(d.vy) * 0.35;
        d.vx *= 0.65;
        d.vz *= 0.65;
      }
      d.rx += d.vrx * dt;
      d.ry += d.vry * dt;
      const shrink = Math.min(1, d.life / 0.35) * d.scale;
      this.dummy.position.set(d.x, d.y, d.z);
      this.dummy.rotation.set(d.rx, d.ry, d.rz);
      this.dummy.scale.setScalar(shrink);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(debrisCount, this.dummy.matrix);
      this.debrisMesh.setColorAt(debrisCount, d.color);
      debrisCount++;
    }
    this.debrisMesh.count = debrisCount;
    this.debrisMesh.visible = debrisCount > 0;
    if (debrisCount > 0 || this.prevDebris > 0) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
      if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    }
    this.prevDebris = debrisCount;

    let flashCount = 0;
    for (let i = 0; i < MAX_FLASHES; i++) {
      const f = this.flashes[i];
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        continue;
      }
      const t = 1 - f.life / f.maxLife;
      const s = f.scaleStart + (f.scaleEnd - f.scaleStart) * t;
      this.dummy.position.set(f.x, f.y, f.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix();
      this.flashMesh.setMatrixAt(flashCount, this.dummy.matrix);
      this.flashMesh.setColorAt(flashCount, f.color);
      flashCount++;
    }
    this.flashMesh.count = flashCount;
    this.flashMesh.visible = flashCount > 0;
    if (flashCount > 0 || this.prevFlashes > 0) {
      this.flashMesh.instanceMatrix.needsUpdate = true;
      if (this.flashMesh.instanceColor) this.flashMesh.instanceColor.needsUpdate = true;
    }
    this.prevFlashes = flashCount;

    let smokeCount = 0;
    for (let i = 0; i < MAX_SMOKE; i++) {
      const s = this.smoke[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      s.y += dt * 1.45;
      const t = 1 - s.life / s.maxLife;
      const sc = s.scaleStart + (s.scaleEnd - s.scaleStart) * t;
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(smokeCount, this.dummy.matrix);
      this.smokeMesh.setColorAt(smokeCount, s.color);
      smokeCount++;
    }
    this.smokeMesh.count = smokeCount;
    this.smokeMesh.visible = smokeCount > 0;
    if (smokeCount > 0 || this.prevSmoke > 0) {
      this.smokeMesh.instanceMatrix.needsUpdate = true;
      if (this.smokeMesh.instanceColor) this.smokeMesh.instanceColor.needsUpdate = true;
    }
    this.prevSmoke = smokeCount;
  }
}
