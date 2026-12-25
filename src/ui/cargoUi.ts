import { RESOURCE_ICONS } from './icons';
import { RESOURCE_NAMES, cargoCapacity, cargoSize, discardResource, type SupplyState } from '../game/supplies';

export function setupCargoUi(
  state: SupplyState,
  clearInput: () => void,
  canOpen: () => boolean,
  onChanged: () => void,
): HTMLDialogElement {
  const dialog = document.querySelector<HTMLDialogElement>('#cargo-dialog')!;
  const summaryEl = document.querySelector<HTMLElement>('#cargo-summary')!;
  const listEl = document.querySelector<HTMLElement>('#cargo-list')!;
  const discardBtn = document.querySelector<HTMLButtonElement>('#cargo-discard-btn')!;
  const confirmBox = document.querySelector<HTMLElement>('#cargo-confirm-box')!;
  const confirmText = document.querySelector<HTMLElement>('#cargo-confirm-text')!;
  const confirmYes = document.querySelector<HTMLButtonElement>('#cargo-confirm-yes')!;
  const confirmNo = document.querySelector<HTMLButtonElement>('#cargo-confirm-no')!;
  const messageEl = document.querySelector<HTMLElement>('#cargo-message')!;

  const selected = [0, 0, 0];
  let confirming = false;

  const clampSelection = () => {
    for (let k = 0; k < RESOURCE_NAMES.length; k++) {
      selected[k] = Math.max(0, Math.min(Math.max(0, state.cargo[k]), Math.floor(selected[k])));
    }
  };

  const totalSelected = () => selected[0] + selected[1] + selected[2];

  const render = () => {
    clampSelection();
    const cur = cargoSize(state);
    const cap = cargoCapacity(state);
    const dropCount = totalSelected();
    summaryEl.textContent = dropCount > 0
      ? `Kapasite: ${cur}/${cap} → ${Math.max(0, cur - dropCount)}/${cap}`
      : `Kapasite: ${cur}/${cap}`;

    listEl.innerHTML = '';
    for (let kind = 0; kind < RESOURCE_NAMES.length; kind++) {
      const have = Math.max(0, state.cargo[kind]);
      const sel = selected[kind];
      const row = document.createElement('div');
      row.className = 'cargo-row';

      const meta = document.createElement('div');
      meta.className = 'cargo-meta';
      meta.innerHTML = `<span class="cargo-ico">${RESOURCE_ICONS[kind]}</span><span><strong>${RESOURCE_NAMES[kind]}</strong><small>Mevcut: ${have}</small></span>`;

      const stepper = document.createElement('div');
      stepper.className = 'cargo-stepper';

      const minus = document.createElement('button');
      minus.type = 'button';
      minus.textContent = '−';
      minus.setAttribute('aria-label', `${RESOURCE_NAMES[kind]} azalt`);
      minus.disabled = sel <= 0 || confirming;
      minus.addEventListener('click', () => {
        selected[kind] = Math.max(0, selected[kind] - 1);
        messageEl.textContent = '';
        render();
      });

      const qty = document.createElement('span');
      qty.className = 'cargo-qty';
      qty.textContent = String(sel);

      const plus = document.createElement('button');
      plus.type = 'button';
      plus.textContent = '+';
      plus.setAttribute('aria-label', `${RESOURCE_NAMES[kind]} artır`);
      plus.disabled = sel >= have || confirming;
      plus.addEventListener('click', () => {
        selected[kind] = Math.min(have, selected[kind] + 1);
        messageEl.textContent = '';
        render();
      });

      const all = document.createElement('button');
      all.type = 'button';
      all.className = 'cargo-all';
      all.textContent = 'Tümü';
      all.disabled = have <= 0 || sel >= have || confirming;
      all.addEventListener('click', () => {
        selected[kind] = have;
        messageEl.textContent = '';
        render();
      });

      stepper.append(minus, qty, plus, all);
      row.append(meta, stepper);
      listEl.append(row);
    }

    discardBtn.hidden = confirming;
    discardBtn.disabled = dropCount <= 0;
    confirmBox.hidden = !confirming;
    if (confirming) {
      const parts = RESOURCE_NAMES
        .map((name, k) => (selected[k] > 0 ? `${selected[k]} ${name.toLowerCase()}` : ''))
        .filter(Boolean);
      confirmText.textContent = `Kalıcı olarak silinecek: ${parts.join(', ')}.`;
    }
  };

  const reset = () => {
    selected[0] = 0;
    selected[1] = 0;
    selected[2] = 0;
    confirming = false;
  };

  const open = (focusKind?: number) => {
    if (dialog.open) return;
    if (!canOpen()) return;
    clearInput();
    reset();
    messageEl.textContent = '';
    if (focusKind !== undefined && focusKind >= 0 && focusKind < RESOURCE_NAMES.length && state.cargo[focusKind] > 0) {
      selected[focusKind] = 1;
    }
    render();
    dialog.showModal();
  };

  discardBtn.addEventListener('click', () => {
    if (totalSelected() <= 0) return;
    confirming = true;
    render();
  });

  confirmNo.addEventListener('click', () => {
    confirming = false;
    render();
  });

  confirmYes.addEventListener('click', () => {
    if (!confirming || totalSelected() <= 0) return;
    confirming = false;
    let total = 0;
    for (let k = 0; k < RESOURCE_NAMES.length; k++) {
      if (selected[k] > 0) total += discardResource(state, k, selected[k]);
    }
    reset();
    messageEl.textContent = total > 0 ? `${total} birim kaynak atıldı.` : '';
    if (total > 0) onChanged();
    render();
  });

  document.querySelectorAll<HTMLButtonElement>('.tray-cell[data-cargo-open]').forEach(btn => {
    btn.addEventListener('click', () => {
      const kind = Number(btn.dataset.cargoOpen);
      open(Number.isInteger(kind) ? kind : undefined);
    });
  });
  document.querySelector('#cargo-close')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    reset();
    clearInput();
  });

  return dialog;
}
