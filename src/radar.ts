import type { Pose } from './game/drive';
import type { Enemy } from './game/combat';
import {
  bearingTo, defenseProgress, distanceTo, explorationProgress,
  isDefenseUnlocked, isExplorationUnlocked, nearestRelay, nearestStructure,
  DISCOVERY_RANGE, REPAIR_RANGE,
} from './game/mission';
import { currentStoryStep, storySteps } from './game/story';
import type { Resource, SupplyState } from './game/supplies';
import { RELAYS } from './world/obstacles';
import { CRATE_INTERACT_RANGE, cratesForSeed, nearestUnopenedCrate } from './world/crates';
import { structuresForSeed, type StructureKind } from './world/structures';

const RANGE = 60;
const COLORS = ['#e3ded3', '#7de0d0', '#d2a1ff'];
const SITE_COLORS: Record<StructureKind, string> = {
  station: '#66ffda',
  research: '#6ecbff',
  wreck: '#ffb84d',
  mine: '#c892ff',
  crystalLab: '#b47eff',
  lavaCore: '#ff6e30',
  northStation: '#a8e9ff',
  signalCenter: '#fff08a',
};
const cardinal = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];

export class Radar {
  private readonly context = document.querySelector<HTMLCanvasElement>('#radar')!.getContext('2d')!;
  private readonly objective = document.querySelector('#objective')!;
  private readonly location = document.querySelector<HTMLElement>('#relay-location')!;
  private readonly target = document.querySelector('#relay-name')!;
  private readonly progress = document.querySelector('#relay-progress')!;
  readonly button = document.querySelector<HTMLButtonElement>('#repair')!;
  readonly siteButton = document.querySelector<HTMLButtonElement>('#site-action')!;
  private readonly proximity = document.querySelector<HTMLElement>('#landmark-proximity')!;
  private readonly hint = document.querySelector<HTMLElement>('#repair-hint')!;

  update(pose: Pose, state: SupplyState, sites: readonly Resource[], enemies: readonly Enemy[] = [], seed = 2038, rangeScale = 1): void {
    const activeRange = RANGE * Math.max(0.35, rangeScale);
    const relay = nearestRelay(pose, state);
    const distance = relay ? distanceTo(pose, relay) : Infinity;
    const ready = state.cargo[0] > 0 && state.cargo[2] > 0;
    const near = distance <= REPAIR_RANGE;
    const count = state.repaired.size;
    const defenseUnlocked = isDefenseUnlocked(state);
    const explorationUnlocked = isExplorationUnlocked(state);
    const defense = defenseProgress(state);
    const worldSites = structuresForSeed(seed);
    const closestSite = nearestStructure(pose, seed);

    const storyStep = currentStoryStep(state);
    const storyDoneCount = storySteps(state).filter(s => s.done).length;
    const showStory = explorationUnlocked && state.explorationRewarded;
    if (showStory) {
      const goal = storyStep.targetId ? worldSites.find(s => s.id === storyStep.targetId) : undefined;
      this.objective.textContent = state.signalSent ? 'Ana hikâye ✓' : 'Ana hikâye';
      this.progress.textContent = `${storyDoneCount}/8`;
      this.target.textContent = state.signalSent ? 'Son sinyal gönderildi' : storyStep.title;
      this.location.hidden = state.signalSent || !goal;
      if (!state.signalSent && goal) {
        const d = Math.hypot(goal.x - pose.x, goal.z - pose.z);
        const degrees = (Math.round(Math.atan2(goal.x - pose.x, pose.z - pose.z) * 180 / Math.PI) + 360) % 360;
        const direction = cardinal[Math.round(degrees / 45) % 8];
        this.location.textContent = `${Math.round(d)} m · ${direction} ${degrees}°`;
      }
      this.hint.hidden = state.signalSent;
      this.hint.textContent = storyStep.id === 8 ? 'Final Muhafızını yen ve E ile gönder' : 'Harita (M) ve Görevler (J)';
    } else if (explorationUnlocked) {
      const exp = explorationProgress(state);
      const goal = worldSites.find(s => s.id === exp.targetId);
      this.objective.textContent = exp.complete ? 'Keşif görevi ✓' : 'Keşif görevi';
      this.progress.textContent = `${exp.completedSteps}/4`;
      this.target.textContent = exp.complete ? 'Bölge keşfi tamamlandı' : exp.label;
      this.location.hidden = exp.complete || !goal;
      if (!exp.complete && goal) {
        const d = Math.hypot(goal.x - pose.x, goal.z - pose.z);
        const degrees = (Math.round(Math.atan2(goal.x - pose.x, pose.z - goal.z) * 180 / Math.PI) + 360) % 360;
        const direction = cardinal[Math.round(degrees / 45) % 8];
        this.location.textContent = `${Math.round(d)} m · ${direction} ${degrees}°`;
      }
      this.hint.hidden = exp.complete;
      this.hint.textContent = 'Ödül: 3 metal, 3 kristal, 2 elektronik';
    } else if (defenseUnlocked) {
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

    const nearCrate = nearestUnopenedCrate(pose.x, pose.z, seed, state.openedCrates);
    const canOpenCrate = !near && nearCrate !== undefined && nearCrate.distance <= CRATE_INTERACT_RANGE;
    const nearSite = closestSite.distance <= closestSite.structure.discoverRange;
    this.proximity.hidden = !nearSite && !canOpenCrate;
    if (canOpenCrate) {
      this.proximity.textContent = `Erzak Kasası\u00A0·\u00A0${Math.round(nearCrate.distance)}\u00A0m`;
    } else if (nearSite) {
      this.proximity.textContent = `${closestSite.structure.name}\u00A0·\u00A0${Math.round(closestSite.distance)}\u00A0m`;
    }
    const canInteractSite = !near && closestSite.distance <= closestSite.structure.interactRange;
    this.siteButton.hidden = !canInteractSite && !canOpenCrate;
    if (canOpenCrate) {
      this.siteButton.innerHTML = 'Kasayı aç <kbd>E</kbd>';
    } else if (canInteractSite) {
      const k = closestSite.structure.kind;
      const label = k === 'research' ? 'Terminal oku'
        : k === 'wreck' ? (state.wreckSalvaged ? 'Enkaz incelendi' : 'Modülü al')
        : k === 'mine' ? (state.mineHarvested ? 'Maden incelendi' : 'Kaynak çıkar')
        : k === 'crystalLab' ? (state.kristalSolved ? 'Dengelendi' : 'Enerjiyi dengele')
        : k === 'lavaCore' ? (state.karaCoreFound ? 'Alındı' : 'Çekirdeği al')
        : k === 'northStation' ? (state.kuzeySynced ? 'Senkronlandı' : 'Veriyi senkronla')
        : k === 'signalCenter' ? (state.signalSent ? 'Sinyal aktif' : 'Son sinyali gönder')
        : 'Servis aç';
      this.siteButton.innerHTML = `${label} <kbd>E</kbd>`;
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
      if (dx * dx + dz * dz > activeRange ** 2 || state.collected.has(site.id)) continue;
      const x = (dx * cos - dz * sin) * 45 / activeRange;
      const y = (dz * cos + dx * sin) * 45 / activeRange;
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
    const activeGoalId = showStory && !state.signalSent
      ? storyStep.targetId
      : explorationUnlocked && !state.explorationRewarded
        ? explorationProgress(state).targetId
        : undefined;
    for (const crate of cratesForSeed(seed)) {
      if (state.openedCrates.has(crate.id)) continue;
      const dx = crate.x - pose.x;
      const dz = crate.z - pose.z;
      if (dx * dx + dz * dz > RANGE ** 2) continue;
      const x = (dx * cos - dz * sin) * 45 / RANGE;
      const y = (dz * cos + dx * sin) * 45 / RANGE;
      ctx.fillStyle = '#66ffda';
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    for (const site of worldSites) {
      const dx = site.x - pose.x;
      const dz = site.z - pose.z;
      const d = Math.hypot(dx, dz);
      const isExpGoal = activeGoalId === site.id;
      if (d > RANGE && !isExpGoal) continue;
      if (!state.discoveredSites.has(site.id) && !isExpGoal) continue;
      const color = SITE_COLORS[site.kind];
      if (d > RANGE && isExpGoal) {
        const angle = Math.atan2(dx, -dz) + pose.yaw;
        ctx.save();
        ctx.rotate(angle);
        ctx.translate(0, -44);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(4, 3);
        ctx.lineTo(0, 1);
        ctx.lineTo(-4, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        continue;
      }
      const x = (dx * cos - dz * sin) * 45 / RANGE;
      const y = (dz * cos + dx * sin) * 45 / RANGE;
      ctx.fillStyle = color;
      if (site.kind === 'station') {
        ctx.fillRect(x - 1.4, y - 4, 2.8, 8);
        ctx.fillRect(x - 4, y - 1.4, 8, 2.8);
      } else if (site.kind === 'research') {
        ctx.fillRect(x - 3.2, y - 3.2, 6.4, 6.4);
      } else if (site.kind === 'wreck') {
        ctx.beginPath();
        ctx.moveTo(x, y - 4.2);
        ctx.lineTo(x + 4.2, y);
        ctx.lineTo(x, y + 4.2);
        ctx.lineTo(x - 4.2, y);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(x, y - 4.2);
        ctx.lineTo(x + 4, y + 3.4);
        ctx.lineTo(x - 4, y + 3.4);
        ctx.closePath();
        ctx.fill();
      }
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
      const size = enemy.kind === 'boss' ? 5.2 : enemy.kind === 'guardian' ? 4.2 : 2.8;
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
