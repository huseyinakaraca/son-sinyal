import { BIOMES, MAP_RADIUS, biomeAt } from './world/biomes';
import { RELAYS } from './world/obstacles';
import { structuresForSeed, type StructureKind } from './world/structures';
import type { Pose } from './game/drive';
import type { SupplyState } from './game/supplies';

export interface Waypoint {
  x: number;
  z: number;
  label: string;
}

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

export function setupWorldMap(
  seed: number,
  clearInput: () => void,
  canOpen: () => boolean,
  getSnapshot: () => { pose: Pose; supplies: SupplyState; waypoint: Waypoint | null },
  setWaypoint: (wp: Waypoint | null) => void,
) {
  const dialog = document.querySelector<HTMLDialogElement>('#map-dialog')!;
  const canvas = document.querySelector<HTMLCanvasElement>('#world-map-canvas')!;
  const ctx = canvas.getContext('2d')!;
  const info = document.querySelector<HTMLElement>('#map-info')!;
  const clearBtn = document.querySelector<HTMLButtonElement>('#map-clear-wp')!;
  const size = canvas.width;
  const half = size / 2;
  let biomeCache: HTMLCanvasElement | null = null;

  const worldToCanvas = (x: number, z: number): [number, number] => [
    half + (x / MAP_RADIUS) * (half - 16),
    half + (z / MAP_RADIUS) * (half - 16),
  ];

  const canvasToWorld = (cx: number, cy: number): [number, number] => [
    ((cx - half) / (half - 16)) * MAP_RADIUS,
    ((cy - half) / (half - 16)) * MAP_RADIUS,
  ];

  function ensureBiomeCache(): HTMLCanvasElement {
    if (biomeCache) return biomeCache;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d')!;
    const step = 4;
    for (let py = 0; py < size; py += step) {
      for (let px = 0; px < size; px += step) {
        const [wx, wz] = canvasToWorld(px + step / 2, py + step / 2);
        const id = biomeAt(wx, wz, seed);
        octx.fillStyle = BIOMES[id].mapColor;
        octx.globalAlpha = Math.hypot(wx, wz) > MAP_RADIUS ? 0.22 : 0.78;
        octx.fillRect(px, py, step, step);
      }
    }
    octx.globalAlpha = 1;
    biomeCache = off;
    return off;
  }

  function draw(): void {
    const { pose, supplies, waypoint } = getSnapshot();
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(ensureBiomeCache(), 0, 0);

    // Frontier ring.
    ctx.strokeStyle = '#fde6c488';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(half, half, half - 16, 0, Math.PI * 2);
    ctx.stroke();

    // Relays (charge points when repaired).
    for (const relay of RELAYS) {
      const [x, y] = worldToCanvas(relay.x, relay.z);
      const active = supplies.repaired.has(relay.id);
      ctx.fillStyle = active ? '#66ffda' : '#ff9940';
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 5, y + 4);
      ctx.lineTo(x - 5, y + 4);
      ctx.closePath();
      ctx.fill();
    }

    // Structures (discovered shown vividly; service station always visible).
    for (const site of structuresForSeed(seed)) {
      const [x, y] = worldToCanvas(site.x, site.z);
      const known = supplies.discoveredSites.has(site.id) || site.kind === 'station' || site.kind === 'signalCenter';
      ctx.fillStyle = known ? SITE_COLORS[site.kind] : '#ffffff55';
      ctx.fillRect(x - 4, y - 4, 8, 8);
      if (known) {
        ctx.font = '10px system-ui, sans-serif';
        ctx.fillStyle = '#fcf4e5';
        ctx.fillText(site.name.split(' ')[0], x + 7, y + 3);
      }
    }

    // Pinned waypoint.
    if (waypoint) {
      const [x, y] = worldToCanvas(waypoint.x, waypoint.z);
      ctx.strokeStyle = '#fff08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff08a';
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player marker.
    const [px, py] = worldToCanvas(pose.x, pose.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-pose.yaw);
    ctx.fillStyle = '#fff8e4';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const current = BIOMES[biomeAt(pose.x, pose.z, seed)];
    info.textContent = waypoint
      ? `Bölge: ${current.name} · Hedef: X ${Math.round(waypoint.x)}, Z ${Math.round(waypoint.z)}`
      : `Bölge: ${current.name} · İşaret koymak için haritaya dokun`;
    clearBtn.hidden = !waypoint;
  }

  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    const cx = ((event.clientX - rect.left) / rect.width) * size;
    const cy = ((event.clientY - rect.top) / rect.height) * size;
    const [wx, wz] = canvasToWorld(cx, cy);
    setWaypoint({ x: wx, z: wz, label: 'İşaret' });
    draw();
  });

  clearBtn.addEventListener('click', () => {
    setWaypoint(null);
    draw();
  });

  function toggle(): void {
    if (dialog.open) {
      dialog.close();
      return;
    }
    if (!canOpen()) return;
    clearInput();
    draw();
    dialog.showModal();
  }

  document.querySelector('#map-open')!.addEventListener('click', toggle);
  document.querySelector('#map-close')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', clearInput);
  window.addEventListener('keydown', event => {
    if (event.code === 'KeyM' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) toggle();
  });

  return dialog;
}
