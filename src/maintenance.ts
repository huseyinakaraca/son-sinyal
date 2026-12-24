import { RESOURCE_ICONS } from './icons';
import { RESOURCE_NAMES, SERVICES, capacityPercent, cargoCapacity, cargoSize, maintain, type SupplyState } from './game/supplies';
import { ENERGY_CONFIG } from './game/energyConfig';
import { maxDurabilityFor, maxEnergyFor } from './game/upgrades';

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
    service.cost.forEach((amount, kind) => {
      if (!amount) return;
      const chip = document.createElement('span');
      chip.className = 'cost-chip';
      chip.innerHTML = `${RESOURCE_ICONS[kind]} ${amount} ${RESOURCE_NAMES[kind].toLowerCase()}`;
      cost.append(chip);
    });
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
    return { button, preview, badge };
  });

  function refresh(): void {
    const maxD = maxDurabilityFor(state.upgrades);
    const maxE = maxEnergyFor(state.upgrades, state.modules);
    const dPct = capacityPercent(state.durability, maxD);
    const ePct = capacityPercent(state.energy, maxE);
    const nextD = capacityPercent(Math.min(maxD, state.durability + 25), maxD);
    const nextE = capacityPercent(Math.min(maxE, state.energy + ENERGY_CONFIG.crystalGain), maxE);

    cargo.innerHTML = state.cargo
      .map((amount, kind) => `<span class="cargo-chip">${RESOURCE_ICONS[kind]} <b>${amount}</b> ${RESOURCE_NAMES[kind]}</span>`)
      .join('');
    meters.innerHTML = `
      <div class="svc-meter"><span>Enerji</span><strong>%${ePct}</strong><div><i style="width:${ePct}%;background:#7de0d0"></i></div></div>
      <div class="svc-meter"><span>Dayanıklılık</span><strong>%${dPct}</strong><div><i style="width:${dPct}%;background:#ffc77d"></i></div></div>
    `;

    const dFull = state.durability >= maxD;
    const dLack = state.cargo[0] < SERVICES[0].cost[0];
    rows[0].preview.textContent = dFull ? 'Zırh tam kapasitede' : `Etki: %${dPct} → %${nextD}`;
    rows[0].badge.textContent = dFull ? 'DOLU' : dLack ? 'YETERSİZ' : 'ONAR';
    rows[0].button.disabled = dFull || dLack;

    const eFull = state.energy >= maxE;
    const eLack = state.cargo[1] < SERVICES[1].cost[1];
    rows[1].preview.textContent = eFull ? 'Batarya tam kapasitede' : `Etki: %${ePct} → %${nextE}`;
    rows[1].badge.textContent = eFull ? 'DOLU' : eLack ? 'YETERSİZ' : 'ŞARJ';
    rows[1].button.disabled = eFull || eLack;

    const cLack = state.cargo[0] < SERVICES[2].cost[0] || state.cargo[2] < SERVICES[2].cost[2];
    rows[2].preview.textContent = state.upgraded ? 'Kargo yükseltildi' : `Mevcut: ${cargoSize(state)}/${cargoCapacity(state)} → 24`;
    rows[2].badge.textContent = state.upgraded ? 'TAMAM' : cLack ? 'YETERSİZ' : 'YÜKSELT';
    rows[2].button.disabled = state.upgraded || cLack;
  }

  function toggle(): void {
    if (menu.open) {
      menu.close();
      return;
    }
    if (!allowed()) return;
    clearInput();
    refresh();
    message.textContent = '';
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
