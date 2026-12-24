import { RESOURCE_NAMES, SERVICES, capacityPercent, cargoCapacity, cargoSize, maintain, type SupplyState } from './game/supplies';
import { maxDurabilityFor, maxEnergyFor } from './game/upgrades';

export function setupMaintenance(state: SupplyState, clearInput: () => void, save: () => void, allowed: () => boolean = () => true): HTMLDialogElement {
  const menu = document.querySelector<HTMLDialogElement>('#maintenance')!;
  const cargo = document.querySelector('#service-cargo')!;
  const actions = document.querySelector('#service-actions')!;
  const message = document.querySelector('#service-message')!;

  const rows = SERVICES.map((service, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    const title = document.createElement('span');
    const cost = document.createElement('small');
    const level = document.createElement('strong');
    title.textContent = service.name;
    cost.textContent = service.cost.map((amount, kind) =>
      amount ? amount + ' ' + RESOURCE_NAMES[kind].toLowerCase() : '').filter(Boolean).join(' + ');
    title.append(cost);
    button.append(title, level);
    button.addEventListener('click', () => {
      const warning = maintain(state, index);
      message.classList.toggle('warning', Boolean(warning));
      message.textContent = warning || ['Araç onarıldı.', 'Enerji şarj edildi.', 'Kargo kapasitesi 24 birime çıktı.'][index];
      if (!warning) {
        save();
        refresh();
      }
    });
    actions.append(button);
    return { button, level };
  });

  function refresh(): void {
    const maxD = maxDurabilityFor(state.upgrades);
    const maxE = maxEnergyFor(state.upgrades, state.modules);
    cargo.textContent = state.cargo.map((amount, kind) => RESOURCE_NAMES[kind] + ' ' + amount).join(' · ');
    rows[0].level.textContent = '%' + capacityPercent(state.durability, maxD);
    rows[0].button.disabled = state.durability >= maxD || state.cargo[0] < SERVICES[0].cost[0];
    rows[1].level.textContent = '%' + capacityPercent(state.energy, maxE);
    rows[1].button.disabled = state.energy >= maxE || state.cargo[1] < SERVICES[1].cost[1];
    rows[2].level.textContent = state.upgraded ? 'Yükseltildi' : cargoSize(state) + '/' + cargoCapacity(state);
    rows[2].button.disabled = state.upgraded || state.cargo[0] < SERVICES[2].cost[0] || state.cargo[2] < SERVICES[2].cost[2];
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
