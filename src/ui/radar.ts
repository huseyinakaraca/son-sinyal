import type { Pose } from '../game/drive';
import type { Enemy } from '../game/combat';
import {
  bearingTo, defenseProgress, distanceTo, explorationProgress,
  isDefenseUnlocked, isExplorationUnlocked, nearestRelay, nearestStructure,
  terminalButtonLabel, DISCOVERY_RANGE, REPAIR_RANGE,
} from '../game/mission';
import { currentStoryStep, storySteps } from '../game/story';
import type { Resource, SupplyState } from '../game/supplies';
import { RELAYS } from '../world/obstacles';
import { CRATE_INTERACT_RANGE, cratesForSeed, nearestUnopenedCrate } from '../world/crates';
import { LORE_LOGS, structuresForSeed, type StructureKind } from '../world/structures';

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
const REL_ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
const CARD_LABELS: ReadonlyArray<readonly [string, number, string]> = [
  ['K', 0, '#ffc47a'],
  ['D', Math.PI * 0.5, '#b6d5cd'],
  ['G', Math.PI, '#b6d5cd'],
  ['B', -Math.PI * 0.5, '#b6d5cd'],
];

function relativeCue(poseYaw: number, dx: number, dz: number): string {
  const worldBearing = Math.atan2(dx, -dz);
  const rel = ((worldBearing + poseYaw) * 180 / Math.PI + 540) % 360 - 180;
  const idx = (Math.round(rel / 45) + 8) % 8;
  const arrow = REL_ARROWS[idx];
  return Math.abs(rel) > 115 ? `${arrow} Arkanda` : arrow;
}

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
  private readonly rangeLabel = document.querySelector<HTMLElement>('.scan span');
  private readonly sweepGradient: CanvasGradient;
  private lastSiteHtml = '';
  private lastRangeText = -1;

  constructor(private readonly isTouch = false) {
    this.sweepGradient = this.context.createRadialGradient(0, 0, 4, 0, 0, 45);
    this.sweepGradient.addColorStop(0, '#7de0d028');
    this.sweepGradient.addColorStop(1, '#7de0d004');
    this.button.innerHTML = isTouch ? 'Onar' : 'Onar <kbd>E</kbd>';
  }

  update(pose: Pose, state: SupplyState, sites: readonly Resource[], enemies: readonly Enemy[] = [], seed = 2038, rangeScale = 1, sweepAngle = 0): void {
    const activeRange = RANGE * Math.max(0.35, rangeScale);
    const roundedRange = Math.round(activeRange);
    if (this.rangeLabel && roundedRange !== this.lastRangeText) {
      this.lastRangeText = roundedRange;
      this.rangeLabel.textContent = `${roundedRange} m`;
    }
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
    const allStorySteps = storySteps(state);
    const storyDoneCount = allStorySteps.filter(s => s.done).length;
    const storyAllDone = storyDoneCount === allStorySteps.length;
    const showStory = explorationUnlocked && state.explorationRewarded;
    if (showStory) {
      const goal = storyStep.targetId ? worldSites.find(s => s.id === storyStep.targetId) : undefined;
      this.objective.textContent = storyAllDone ? 'Ana hikâye ✓' : 'Ana hikâye';
      this.progress.textContent = `${storyDoneCount}/8`;
      this.target.textContent = storyAllDone ? 'Son sinyal gönderildi' : storyStep.title;
      this.location.hidden = storyAllDone || !goal;
      if (!storyAllDone && goal) {
        const d = Math.hypot(goal.x - pose.x, goal.z - pose.z);
        const degrees = (Math.round(Math.atan2(goal.x - pose.x, pose.z - pose.z) * 180 / Math.PI) + 360) % 360;
        const direction = cardinal[Math.round(degrees / 45) % 8];
        this.location.textContent = `${Math.round(d)} m · ${direction} ${degrees}° · ${relativeCue(pose.yaw, goal.x - pose.x, goal.z - pose.z)}`;
      }
      this.hint.hidden = storyAllDone;
      this.hint.textContent = storyStep.id === 8
        ? (this.isTouch ? 'Final Muhafızını yen ve sinyali gönder' : 'Final Muhafızını yen ve E ile gönder')
        : (this.isTouch ? 'Harita ve Görevler' : 'Harita (M) ve Görevler (J)');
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
        this.location.textContent = `${Math.round(d)} m · ${direction} ${degrees}° · ${relativeCue(pose.yaw, goal.x - pose.x, goal.z - pose.z)}`;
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
        this.location.textContent = `${Math.round(distance)} m · ${direction} ${degrees}° · ${relativeCue(pose.yaw, relay.x - pose.x, relay.z - pose.z)}`;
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
    const isResearchDone = canInteractSite && closestSite.structure.kind === 'research' && state.readLogs.size >= LORE_LOGS.length;
    this.siteButton.hidden = (!canInteractSite && !canOpenCrate) || isResearchDone;
    if (canOpenCrate) {
      const html = this.isTouch ? 'Kasayı aç' : 'Kasayı aç <kbd>E</kbd>';
      if (html !== this.lastSiteHtml) {
        this.lastSiteHtml = html;
        this.siteButton.innerHTML = html;
      }
    } else if (canInteractSite) {
      const k = closestSite.structure.kind;
      if (k === 'research') {
        const termLabel = terminalButtonLabel(state.readLogs.size, LORE_LOGS.length);
        if (termLabel === null) {
          this.siteButton.hidden = true;
        } else {
          const html = this.isTouch ? termLabel : `${termLabel} <kbd>E</kbd>`;
          if (html !== this.lastSiteHtml) {
            this.lastSiteHtml = html;
            this.siteButton.innerHTML = html;
          }
        }
      } else {
        const label = k === 'wreck' ? (state.wreckSalvaged ? 'Enkaz incelendi' : 'Modülü al')
          : k === 'mine' ? (state.mineHarvested ? 'Maden incelendi' : 'Kaynak çıkar')
          : k === 'crystalLab' ? (state.kristalSolved ? 'Dengelendi' : 'Enerjiyi dengele')
          : k === 'lavaCore' ? (state.karaCoreFound ? 'Alındı' : 'Çekirdeği al')
          : k === 'northStation' ? (state.kuzeySynced ? 'Senkronlandı' : 'Veriyi senkronla')
          : k === 'signalCenter' ? (state.signalSent ? 'Sinyal aktif' : 'Son sinyali gönder')
          : 'Servis aç';
        const html = this.isTouch ? label : `${label} <kbd>E</kbd>`;
        if (html !== this.lastSiteHtml) {
          this.lastSiteHtml = html;
          this.siteButton.innerHTML = html;
        }
      }
    }

    this.button.hidden = !near;
    this.button.disabled = !ready;

    const ctx = this.context;
    const sin = Math.sin(pose.yaw);
    const cos = Math.cos(pose.yaw);
    ctx.setTransform(2.4, 0, 0, 2.4, 120, 120);
    ctx.clearRect(-50, -50, 100, 100);
    // Subtle dark cockpit disk + rotating radar sweep wedge.
    ctx.fillStyle = '#0c1a18b8';
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.rotate(sweepAngle);
    ctx.fillStyle = this.sweepGradient;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 45, -0.55, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7de0d066';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(45, 0);
    ctx.stroke();
    ctx.restore();

    ctx.lineWidth = 0.65;
    ctx.strokeStyle = '#8adbc544';
    for (const radius of [22.5, 45]) {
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

    // Rotating cardinal labels (K / D / G / B) around outer rim.
    ctx.font = 'bold 6.8px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [label, angle, color] of CARD_LABELS) {
      const a = angle + pose.yaw;
      const lx = Math.sin(a) * 41.5;
      const ly = -Math.cos(a) * 41.5;
      ctx.fillStyle = color;
      ctx.fillText(label, lx, ly);
    }

    // Distinct shape per resource kind: square (Metal), diamond (Crystal), circle (Electronics).
    for (const site of sites) {
      const dx = site.x - pose.x;
      const dz = site.z - pose.z;
      if (dx * dx + dz * dz > activeRange ** 2 || state.collected.has(site.id)) continue;
      const x = (dx * cos - dz * sin) * 45 / activeRange;
      const y = (dz * cos + dx * sin) * 45 / activeRange;
      ctx.fillStyle = COLORS[site.kind];
      if (site.kind === 1) {
        ctx.beginPath();
        ctx.moveTo(x, y - 2.6);
        ctx.lineTo(x + 2.3, y);
        ctx.lineTo(x, y + 2.6);
        ctx.lineTo(x - 2.3, y);
        ctx.closePath();
        ctx.fill();
      } else if (site.kind === 2) {
        ctx.beginPath();
        ctx.arc(x, y, 2.0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(x - 1.75, y - 1.75, 3.5, 3.5);
      }
    }
    for (const tower of RELAYS) {
      const d = distanceTo(pose, tower);
      if (d > activeRange && tower !== relay) continue;
      const angle = Math.atan2(tower.x - pose.x, pose.z - tower.z) + pose.yaw;
      ctx.save();
      ctx.rotate(angle);
      // Keep the marker clear of the player arrow while parked at the foundation.
      ctx.translate(0, -Math.max(11, Math.min(44, d * 45 / activeRange)));
      ctx.fillStyle = state.repaired.has(tower.id) ? '#74ffcd' : '#ffad55';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(4, 3);
      ctx.lineTo(0, d > activeRange ? 1 : 5);
      ctx.lineTo(-4, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const activeGoalId = showStory && !storyAllDone
      ? storyStep.targetId
      : explorationUnlocked && !state.explorationRewarded
        ? explorationProgress(state).targetId
        : undefined;
    for (const crate of cratesForSeed(seed)) {
      if (state.openedCrates.has(crate.id)) continue;
      const dx = crate.x - pose.x;
      const dz = crate.z - pose.z;
      if (dx * dx + dz * dz > activeRange ** 2) continue;
      const x = (dx * cos - dz * sin) * 45 / activeRange;
      const y = (dz * cos + dx * sin) * 45 / activeRange;
      ctx.fillStyle = '#66ffda';
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    for (const site of worldSites) {
      const dx = site.x - pose.x;
      const dz = site.z - pose.z;
      const d = Math.hypot(dx, dz);
      const isExpGoal = activeGoalId === site.id;
      if (d > activeRange && !isExpGoal) continue;
      if (!state.discoveredSites.has(site.id) && !isExpGoal) continue;
      const color = SITE_COLORS[site.kind];
      if (d > activeRange && isExpGoal) {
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
      const x = (dx * cos - dz * sin) * 45 / activeRange;
      const y = (dz * cos + dx * sin) * 45 / activeRange;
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
      if (d > activeRange) continue;
      const x = (dx * cos - dz * sin) * 45 / activeRange;
      const y = (dz * cos + dx * sin) * 45 / activeRange;
      const size = enemy.kind === 'boss' ? 4.8 : enemy.kind === 'guardian' ? 3.8 : 2.8;
      if (enemy.kind === 'boss') {
        ctx.strokeStyle = enemy.shieldActive ? '#66e8ffaa' : '#ff4b3ebb';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, size + 2.4 + Math.sin(sweepAngle * 3) * 0.8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = enemy.kind === 'boss' && enemy.vulnerableTimer > 0 ? '#ffd866' : '#ff4b3e';
      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size * 0.9, y + size * 0.8);
      ctx.lineTo(x, y + size * 0.35);
      ctx.lineTo(x - size * 0.9, y + size * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    if (defenseUnlocked && !state.defenseRewarded && nearestEnemy && nearestEnemyDist > activeRange) {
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
