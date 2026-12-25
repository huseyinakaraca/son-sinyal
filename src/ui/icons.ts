// Minimal inline procedural SVG icons (zero external assets).
function svg(body: string, size = 16): string {
  return `<svg class="ui-ico" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const RESOURCE_ICONS: readonly string[] = [
  // Metal: gear / nut
  svg('<circle cx="10" cy="10" r="3"/><path d="M10 2v3M10 15v3M2 10h3M15 10h3M4.3 4.3l2.1 2.1M13.6 13.6l2.1 2.1M15.7 4.3l-2.1 2.1M6.4 13.6l-2.1 2.1"/>', 14),
  // Energy crystal: faceted shard
  svg('<polygon points="10,2 15,7.5 10,18 5,7.5" fill="currentColor" fill-opacity="0.22"/><line x1="10" y1="2" x2="10" y2="18"/><line x1="5" y1="7.5" x2="15" y2="7.5"/>', 14),
  // Electronics: microchip
  svg('<rect x="6" y="6" width="8" height="8" rx="1" fill="currentColor" fill-opacity="0.18"/><path d="M8 2v4M12 2v4M8 14v4M12 14v4M2 8h4M2 12h4M14 8h4M14 12h4"/>', 14),
];

export const UPGRADE_ICONS: Record<string, string> = {
  battery: svg('<rect x="3" y="6" width="12" height="8" rx="1.2"/><path d="M15 8.5h2v3h-2M7 10h4M9 8v4"/>', 18),
  engine: svg('<path d="M4 13h12l-2-6H6l-2 6Z"/><circle cx="7" cy="14.5" r="1.5"/><circle cx="13" cy="14.5" r="1.5"/><path d="M8 7V5h4v2"/>', 18),
  armor: svg('<path d="M10 2.5 16 5v4.5c0 4-2.6 6.8-6 8-3.4-1.2-6-4-6-8V5l6-2.5Z" fill="currentColor" fill-opacity="0.14"/>', 18),
  cargo: svg('<path d="M3 6.5 10 3l7 3.5v7L10 17l-7-3.5v-7Z"/><path d="M3 6.5 10 10l7-3.5M10 10v7"/>', 18),
  radar: svg('<circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="3.5"/><path d="M10 10l5-5"/><circle cx="10" cy="10" r="0.8" fill="currentColor"/>', 18),
  solar: svg('<rect x="3" y="5" width="14" height="9" rx="0.8"/><path d="M3 9.5h14M7.7 5v9M12.3 5v9M10 14v3M7 17h6"/>', 18),
  turret: svg('<rect x="4" y="12" width="12" height="4" rx="1"/><path d="M7 12V8h6v4M13 8.5h5M13 10.5h4.2"/>', 18),
  auxBattery: svg('<rect x="2.5" y="5.5" width="13" height="9" rx="1"/><path d="M15.5 8.5H17v3h-1.5M9.5 7l-2.5 3.5h3L7.5 14"/>', 18),
  sideArmor: svg('<path d="M4 4h12v5c0 4-2.5 6.5-6 8-3.5-1.5-6-4-6-8V4Z"/><path d="M7 8h6M8 11.5h4"/>', 18),
  radarDish: svg('<path d="M5.5 14.5a6.5 6.5 0 0 1 9 0M3 12a10 10 0 0 1 14 0"/><circle cx="10" cy="15.5" r="1.4" fill="currentColor"/>', 18),
  nightVision: svg('<path d="M2 10s3.2-5 8-5 8 5 8 5-3.2 5-8 5-8-5-8-5Z"/><circle cx="10" cy="10" r="2.3" fill="currentColor" fill-opacity="0.3"/>', 18),
  envShield: svg('<path d="M10 2.5 16.5 6v8L10 17.5 3.5 14V6L10 2.5Z" fill="currentColor" fill-opacity="0.14"/><path d="M10 6v8M7 9l3-3 3 3"/>', 18),
};

export function createIconEl(markup: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = 'ico-wrap';
  span.innerHTML = markup;
  return span;
}
