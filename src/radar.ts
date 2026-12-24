import type { Pose } from './game/drive';
import type { Enemy } from './game/combat';
import { bearingTo, defenseProgress, distanceTo, isDefenseUnlocked, nearestRelay, DISCOVERY_RANGE, REPAIR_RANGE } from './game/mission';
import type { Resource, SupplyState } from './game/supplies';
import { RELAYS } from './world/obstacles';

const RANGE = 60;
const COLORS = ['#e3ded3', '#7de0d0', '#d2a1ff'];
const cardinal = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];

export class Radar {
  private readonly context = document.querySelector<HTMLCanvasElement>('#radar')!.getContext('2d')!;
  private readonly objective = document.querySelector('#objective')!;
  private readonly location = document.querySelector<HTMLElement>('#relay-location')!;
  private readonly target = document.querySelector('#relay-name')!;
  private readonly progress = document.querySelector('#relay-progress')!;
  readonly button = document.querySelector<HTMLButtonElement>('#repair')!;
  private readonly hint = document.querySelector<HTMLElement>('#repair-hint')!;

  update(pose: Pose, state: SupplyState, sites: readonly Resource[], enemies: readonly Enemy[] = []): void {
    const relay = nearestRelay(pose, state);
    const distance = relay ? distanceTo(pose, relay) : Infinity;
    const ready = state.cargo[0] > 0 && state.cargo[2] > 0;
    const near = distance <= REPAIR_RANGE;
    const count = state.repaired.size;
    const defenseUnlocked = isDefenseUnlocked(state);
    const defense = defenseProgress(state);
    if (defenseUnlocked) {
      this.objective.textContent = state.defenseRewarded ? 'Savunma görevi ✓' : 'Savunma görevi';
      this.progress.textContent = `${defense.scouts}/${defense.scoutsTarget} · ${defense.guardians}/${defense.guardiansTarget}`;
      this.target.textContent = state.defenseRewarded ? 'Bölge güvende' : 'Dronları etkisiz hale getir';
      this.location.hidden = state.defenseRewarded;
      if (!state.defenseRewarded) {
        this.location.textContent = `Gözcü ${defense.scouts}/${defense.scoutsTarget} · Muhafız ${defense.guardians}/${defense.guardiansTarget}`;
      }
      this.hint.hidden = state.defenseRewarded;
      this.hint.textContent = 'Ödül: 3 metal, 2 kristal, 2 elektronik';
    } else {
      this.objective.textContent = count ? 'İlk sinyal ✓' : state.discovered ? 'İlk sinyal · Onar' : 'İlk sinyal · Keşfet';
      this.progress.textContent = count + '/' + RELAYS.length;
      this.target.textContent = relay?.name ?? 'Tüm kuleler aktif';
      this.location.hidden = !relay;
      if (relay) {
        const degrees = bearingTo(pose, relay);
        const direction = cardinal[Math.round(degrees / 45) % 8];
        this.location.textContent = Math.round(distance) + ' m · ' + direction + ' ' + degrees + '°';
      }
      this.hint.hidden = !relay;
      this.hint.textContent = !ready || near ? '1 metal + 1 elektronik parça'
        : !state.discovered ? `${DISCOVERY_RANGE} m içinde keşfet` : `${REPAIR_RANGE} m içinde onar`;
    }
    this.button.hidden = !near;
    this.button.disabled = !ready;

    const ctx = this.context;
    const sin = Math.sin(pose.yaw);
    const cos = Math.cos(pose.yaw);
    ctx.setTransform(2, 0, 0, 2, 100, 100);
    ctx.clearRect(-50, -50, 100, 100);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = '#a4dfc261';
    for (const radius of [22, 45]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-45, 0);
    ctx.lineTo(45, 0);
    ctx.moveTo(0, -45);
    ctx.lineTo(0, 45);
    ctx.stroke();
    for (const site of sites) {
      const dx = site.x - pose.x;
      const dz = site.z - pose.z;
      if (dx * dx + dz * dz > RANGE ** 2 || state.collected.has(site.id)) continue;
      const x = (dx * cos - dz * sin) * 45 / RANGE;
      const y = (dz * cos + dx * sin) * 45 / RANGE;
      ctx.fillStyle = COLORS[site.kind];
      ctx.fillRect(x - 1.75, y - 1.75, 3.5, 3.5);
    }
    for (const tower of RELAYS) {
      const d = distanceTo(pose, tower);
      if (d > RANGE && tower !== relay) continue;
      const angle = Math.atan2(tower.x - pose.x, pose.z - tower.z) + pose.yaw;
      ctx.save();
      ctx.rotate(angle);
      // Keep the marker clear of the player arrow while parked at the foundation.
      ctx.translate(0, -Math.max(11, Math.min(44, d * 45 / RANGE)));
      ctx.fillStyle = state.repaired.has(tower.id) ? '#74ffcd' : '#ffad55';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(4, 3);
      ctx.lineTo(0, d > RANGE ? 1 : 5);
      ctx.lineTo(-4, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    let nearestEnemy: Enemy | undefined;
    let nearestEnemyDist = Infinity;
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      const dx = enemy.x - pose.x;
      const dz = enemy.z - pose.z;
      const d = Math.hypot(dx, dz);
      if (d < nearestEnemyDist) {
        nearestEnemyDist = d;
        nearestEnemy = enemy;
      }
      if (d > RANGE) continue;
      const x = (dx * cos - dz * sin) * 45 / RANGE;
      const y = (dz * cos + dx * sin) * 45 / RANGE;
      const size = enemy.kind === 'guardian' ? 4.2 : 2.8;
      ctx.fillStyle = '#ff4b3e';
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    if (defenseUnlocked && !state.defenseRewarded && nearestEnemy && nearestEnemyDist > RANGE) {
      const angle = Math.atan2(nearestEnemy.x - pose.x, pose.z - nearestEnemy.z) + pose.yaw;
      ctx.save();
      ctx.rotate(angle);
      ctx.translate(0, -44);
      ctx.fillStyle = '#ff4b3e';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(4, 3);
      ctx.lineTo(0, 1);
      ctx.lineTo(-4, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#fff8e4';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.5, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-3.5, 4);
    ctx.fill();
  }
}
