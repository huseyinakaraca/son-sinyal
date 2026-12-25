import { BIOMES, MAP_RADIUS, biomeAt, biomeWeights } from '../world/biomes';
import { RELAYS } from '../world/obstacles';
import { structuresForSeed, type StructureKind } from '../world/structures';
import { groundHeight, trailCenter } from '../world/terrain';
import type { Pose } from '../game/drive';
import type { SupplyState } from '../game/supplies';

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

const BIOME_RGB: Record<keyof typeof BIOMES, [number, number, number]> = {
  kizil: [201, 120, 82],
  kristal: [126, 107, 196],
  kara: [78, 55, 51],
  kuzey: [153, 191, 214],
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
  const mapR = half - 18;
  let biomeCache: HTMLCanvasElement | null = null;

  const worldToCanvas = (x: number, z: number): [number, number] => [
    half + (x / MAP_RADIUS) * mapR,
    half + (z / MAP_RADIUS) * mapR,
  ];

  const canvasToWorld = (cx: number, cy: number): [number, number] => [
    ((cx - half) / mapR) * MAP_RADIUS,
    ((cy - half) / mapR) * MAP_RADIUS,
  ];

  function ensureBiomeCache(): HTMLCanvasElement {
    if (biomeCache) return biomeCache;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d')!;
    octx.save();
    octx.beginPath();
    octx.arc(half, half, mapR, 0, Math.PI * 2);
    octx.clip();

    const step = 2;
    const contourStep = 6;
    for (let py = 0; py < size; py += step) {
      for (let px = 0; px < size; px += step) {
        const [wx, wz] = canvasToWorld(px + step / 2, py + step / 2);
        const w = biomeWeights(wx, wz, seed);
        const h = groundHeight(wx, wz, seed);
        const hx = groundHeight(wx + 8, wz, seed);
        const hz = groundHeight(wx, wz + 8, seed);
        // Subtle NW hillshading + crisp elevation contour bands from real procedural terrain.
        const shade = Math.max(0.76, Math.min(1.22, 1 + ((h - hx) * 0.55 + (h - hz) * 0.55) * 0.14));
        const band = Math.floor(h / contourStep);
        const isContour = Math.floor(hx / contourStep) !== band || Math.floor(hz / contourStep) !== band;
        let r =
          BIOME_RGB.kizil[0] * w.kizil +
          BIOME_RGB.kristal[0] * w.kristal +
          BIOME_RGB.kara[0] * w.kara +
          BIOME_RGB.kuzey[0] * w.kuzey;
        let g =
          BIOME_RGB.kizil[1] * w.kizil +
          BIOME_RGB.kristal[1] * w.kristal +
          BIOME_RGB.kara[1] * w.kara +
          BIOME_RGB.kuzey[1] * w.kuzey;
        let b =
          BIOME_RGB.kizil[2] * w.kizil +
          BIOME_RGB.kristal[2] * w.kristal +
          BIOME_RGB.kara[2] * w.kara +
          BIOME_RGB.kuzey[2] * w.kuzey;
        const mult = isContour ? shade * 0.78 : shade;
        r = Math.min(255, Math.round(r * mult));
        g = Math.min(255, Math.round(g * mult));
        b = Math.min(255, Math.round(b * mult));
        octx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.88)`;
        octx.fillRect(px, py, step, step);
      }
    }

    // Subtle concentric range rings (200 m, 400 m).
    octx.strokeStyle = 'rgba(255, 240, 210, 0.18)';
    octx.lineWidth = 1;
    for (const meters of [200, 400]) {
      octx.beginPath();
      octx.arc(half, half, (meters / MAP_RADIUS) * mapR, 0, Math.PI * 2);
      octx.stroke();
    }

    // Procedural main road/trail curve.
    octx.strokeStyle = 'rgba(255, 232, 190, 0.52)';
    octx.lineWidth = 2;
    octx.setLineDash([4, 3]);
    octx.beginPath();
    for (let z = -MAP_RADIUS; z <= MAP_RADIUS; z += 16) {
      const [rx, ry] = worldToCanvas(trailCenter(z), z);
      if (z === -MAP_RADIUS) octx.moveTo(rx, ry);
      else octx.lineTo(rx, ry);
    }
    octx.stroke();
    octx.setLineDash([]);
    octx.restore();
    biomeCache = off;
    return off;
  }

  function draw(): void {
    const { pose, supplies, waypoint } = getSnapshot();
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(ensureBiomeCache(), 0, 0);

    // Frontier ring.
    ctx.strokeStyle = '#fde6c4aa';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(half, half, mapR, 0, Math.PI * 2);
    ctx.stroke();

    // North indicator & 200 m distance scale bar.
    ctx.fillStyle = '#ffc47a';
    ctx.font = 'bold 12.5px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('K ↑', half, 13);
    const scalePx = (200 / MAP_RADIUS) * mapR;
    ctx.strokeStyle = '#fcf4e5dd';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(14, size - 10);
    ctx.lineTo(14 + scalePx, size - 10);
    ctx.moveTo(14, size - 14);
    ctx.lineTo(14, size - 6);
    ctx.moveTo(14 + scalePx, size - 14);
    ctx.lineTo(14 + scalePx, size - 6);
    ctx.stroke();
    ctx.fillStyle = '#fcf4e5dd';
    ctx.font = 'bold 10.5px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('200 m', 14, size - 17);
    ctx.textAlign = 'start';

    // Relays (charge points when repaired).
    for (const relay of RELAYS) {
      const [x, y] = worldToCanvas(relay.x, relay.z);
      const active = supplies.repaired.has(relay.id);
      if (active) {
        ctx.strokeStyle = 'rgba(102, 255, 218, 0.38)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, 8.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = active ? '#66ffda' : '#ff9940';
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 5, y + 4);
      ctx.lineTo(x - 5, y + 4);
      ctx.closePath();
      ctx.fill();
    }

    // Structures (discovered shown vividly; service station always visible, signal center revealed after kuzey sync).
    for (const site of structuresForSeed(seed)) {
      const [x, y] = worldToCanvas(site.x, site.z);
      const known = supplies.discoveredSites.has(site.id) || site.kind === 'station' || (site.kind === 'signalCenter' && supplies.kuzeySynced);
      if (site.kind === 'station') {
        ctx.strokeStyle = 'rgba(102, 255, 218, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, 9.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = known ? SITE_COLORS[site.kind] : '#ffffff55';
      ctx.fillRect(x - 4, y - 4, 8, 8);
      if (known) {
        ctx.font = 'bold 11.5px system-ui, sans-serif';
        const label = site.name.split(' ')[0];
        const lx = site.kind === 'station' ? x + 9 : x + 7;
        const ly = site.kind === 'station' ? y - 6 : y + 3;
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#121d1be0';
        ctx.strokeText(label, lx, ly);
        ctx.fillStyle = '#fcf4e5';
        ctx.fillText(label, lx, ly);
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

    // Player marker with heading halo.
    const [px, py] = worldToCanvas(pose.x, pose.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-pose.yaw);
    ctx.fillStyle = '#12201d';
    ctx.beginPath();
    ctx.moveTo(0, -8.5);
    ctx.lineTo(6.5, 6.5);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6.5, 6.5);
    ctx.closePath();
    ctx.fill();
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

  // Distinguish intentional tap from touch drag/scroll so waypoints aren't placed accidentally.
  let downX = 0;
  let downY = 0;
  let pointerDown = false;
  canvas.addEventListener('pointerdown', event => {
    downX = event.clientX;
    downY = event.clientY;
    pointerDown = true;
  });
  canvas.addEventListener('pointerup', event => {
    if (!pointerDown) return;
    pointerDown = false;
    if (Math.hypot(event.clientX - downX, event.clientY - downY) > 8) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((event.clientX - rect.left) / rect.width) * size;
    const cy = ((event.clientY - rect.top) / rect.height) * size;
    let [wx, wz] = canvasToWorld(cx, cy);
    const dist = Math.hypot(wx, wz);
    if (dist > MAP_RADIUS) {
      const scale = MAP_RADIUS / dist;
      wx *= scale;
      wz *= scale;
    }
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
