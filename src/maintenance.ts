import { RESOURCE_ICONS } from './icons';
import { RESOURCE_HINTS, RESOURCE_NAMES, SERVICES, capacityPercent, cargoCapacity, cargoSize, maintain, type SupplyState } from './game/supplies';
import { ENERGY_CONFIG } from './game/energyConfig';
import { maxDurabilityFor, maxEnergyFor } from './game/upgrades';

function deficitSummary(state: SupplyState, cost: readonly [number, number, number]): string {
  const parts: string[] = [];
  cost.forEach((req, kind) => {
    const miss = req - state.cargo[kind];
    if (miss > 0) parts.push(`${miss} ${RESOURCE_NAMES[kind].toLowerCase()}`);
  });
  return parts.length ? `Eksik: ${parts.join(', ')}` : '';
}

export function setupMaintenance(state: SupplyState, clearInput: () => void, save: () => void, allowed: () => boolean = () => true): HTMLDialogElement {
  const menu = document.querySelector<HTMLDialogElement>('#maintenance')!;
  const cargo = document.querySelector('#service-cargo')!;
  const meters = document.querySelector('#service-meters')!;
  const actions = document.querySelector('#service-actions')!;
  const message = document.querySelector('#service-message')!;

  const rows = SERVICES.map((service, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'svc-btn';
    const left = document.createElement('span');
    left.className = 'svc-left';
    const title = document.createElement('strong');
    title.className = 'svc-name';
    title.textContent = service.name;
    const preview = document.createElement('small');
    preview.className = 'svc-preview';
    const cost = document.createElement('small');
    cost.className = 'svc-cost';
    left.append(title, preview, cost);
    const badge = document.createElement('span');
    badge.className = 'svc-badge';
    button.append(left, badge);
    button.addEventListener('click', () => {
      const warning = maintain(state, index);
      message.classList.toggle('warning', Boolean(warning));
      message.textContent = warning || ['Araç zırhı onarıldı.', 'Batarya şarj edildi.', 'Kargo kapasitesi 24 birime çıktı.'][index];
      if (!warning) {
        button.classList.remove('flash-ok');
        void button.offsetWidth;
        button.classList.add('flash-ok');
        save();
        refresh();
      }
    });
    actions.append(button);
    return { button, preview, cost, badge };
  });

  function renderCostChips(costEl: HTMLElement, cost: readonly [number, number, number]): void {
    costEl.innerHTML = cost
      .map((req, kind) => {
        if (!req) return '';
        const have = state.cargo[kind];
        const miss = req - have;
        const cls = miss > 0 ? 'low' : 'ok';
        const missText = miss > 0 ? ` <em>(-${miss})</em>` : '';
        return `<span class="cost-chip ${cls}">${RESOURCE_ICONS[kind]} ${have}/${req} ${RESOURCE_NAMES[kind].toLowerCase()}${missText}</span>`;
      })
      .filter(Boolean)
      .join('');
  }

  function refresh(): void {
    const maxD = maxDurabilityFor(state.upgrades);
    const maxE = maxEnergyFor(state.upgrades, state.modules);
    const dFull = state.durability >= maxD - 0.5;
    const eFull = state.energy >= maxE - 0.5;
    const dPct = dFull ? 100 : Math.min(99, capacityPercent(state.durability, maxD));
    const ePct = eFull ? 100 : Math.min(99, capacityPercent(state.energy, maxE));
    const nextD = capacityPercent(Math.min(maxD, state.durability + 25), maxD);
    const nextE = capacityPercent(Math.min(maxE, state.energy + ENERGY_CONFIG.crystalGain), maxE);

    cargo.innerHTML = state.cargo
      .map((amount, kind) => `<span class="cargo-chip">${RESOURCE_ICONS[kind]} <b>${amount}</b> ${RESOURCE_NAMES[kind]}</span>`)
      .join('');
    meters.innerHTML = `
      <div class="svc-meter"><span>Enerji</span><strong>%${ePct} (${eFull ? maxE : Math.floor(state.energy)}/${maxE})</strong><div><i style="width:${ePct}%;background:#7de0d0"></i></div></div>
      <div class="svc-meter"><span>Zırh</span><strong>%${dPct} (${dFull ? maxD : Math.floor(state.durability)}/${maxD})</strong><div><i style="width:${dPct}%;background:#ffc77d"></i></div></div>
    `;

    const dDef = deficitSummary(state, SERVICES[0].cost);
    rows[0].preview.textContent = dFull ? 'Zırh tam kapasitede' : dDef ? `Etki: %${dPct} → %${nextD} · ${dDef}` : `Etki: %${dPct} → %${nextD}`;
    renderCostChips(rows[0].cost, SERVICES[0].cost);
    rows[0].badge.textContent = dFull ? 'TAM' : dDef ? 'YETERSİZ' : 'ONAR';
    rows[0].button.disabled = dFull || Boolean(dDef);

    const eDef = deficitSummary(state, SERVICES[1].cost);
    rows[1].preview.textContent = eFull ? 'Batarya tam kapasitede' : eDef ? `Etki: %${ePct} → %${nextE} · ${eDef}` : `Etki: %${ePct} → %${nextE}`;
    renderCostChips(rows[1].cost, SERVICES[1].cost);
    rows[1].badge.textContent = eFull ? 'TAM' : eDef ? 'YETERSİZ' : 'ŞARJ';
    rows[1].button.disabled = eFull || Boolean(eDef);

    const cDef = deficitSummary(state, SERVICES[2].cost);
    rows[2].preview.textContent = state.upgraded
      ? 'Kargo kapasitesi yükseltildi'
      : cDef
        ? `Kapasite: ${cargoSize(state)}/${cargoCapacity(state)} → 24 · ${cDef}`
        : `Kapasite: ${cargoSize(state)}/${cargoCapacity(state)} → 24`;
    renderCostChips(rows[2].cost, SERVICES[2].cost);
    rows[2].badge.textContent = state.upgraded ? 'TAMAM' : cDef ? 'YETERSİZ' : 'YÜKSELT';
    rows[2].button.disabled = state.upgraded || Boolean(cDef);

    const hintKinds = [0, 1, 2].filter(k =>
      (k === 0 && !dFull && state.cargo[0] < SERVICES[0].cost[0]) ||
      (k === 1 && !eFull && state.cargo[1] < SERVICES[1].cost[1]) ||
      (!state.upgraded && state.cargo[k] < SERVICES[2].cost[k]),
    );
    if (hintKinds.length && !message.textContent) {
      message.classList.remove('warning');
      message.textContent = 'Nerede bulunur? ' + hintKinds.map(k => `${RESOURCE_NAMES[k]}: ${RESOURCE_HINTS[k]}`).join(' · ');
    }
  }

  function toggle(): void {
    if (menu.open) {
      menu.close();
      return;
    }
    if (!allowed()) return;
    clearInput();
    message.textContent = '';
    refresh();
    menu.showModal();
  }

  document.querySelector('#maintenance-open')!.addEventListener('click', toggle);
  document.querySelector('#maintenance-close')!.addEventListener('click', () => menu.close());
  menu.addEventListener('close', clearInput);
  window.addEventListener('keydown', event => {
    if (event.code === 'KeyB' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) toggle();
  });
  return menu;
}
