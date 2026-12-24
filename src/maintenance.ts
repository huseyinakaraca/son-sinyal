import { RESOURCE_NAMES, SERVICES, cargoCapacity, cargoSize, maintain, type SupplyState } from './game/supplies';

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
    cargo.textContent = state.cargo.map((amount, kind) => RESOURCE_NAMES[kind] + ' ' + amount).join(' · ');
    rows[0].level.textContent = '%' + Math.ceil(state.durability);
    rows[1].level.textContent = '%' + Math.ceil(state.energy);
    rows[2].level.textContent = state.upgraded ? 'Yükseltildi' : cargoSize(state) + '/' + cargoCapacity(state);
    rows[2].button.disabled = state.upgraded;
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
