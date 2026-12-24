import { RESOURCE_ICONS, UPGRADE_ICONS } from './icons';
import { RESOURCE_NAMES, purchaseModule, purchaseUpgrade, type SupplyState } from './game/supplies';
import { MAX_UPGRADE_LEVEL, MODULE_SPECS, UPGRADE_TRACKS } from './game/upgrades';

function costChips(state: SupplyState, cost: readonly [number, number, number]): string {
  return cost
    .map((n, i) => {
      if (!n) return '';
      const ok = state.cargo[i] >= n;
      return `<span class="cost-chip ${ok ? 'ok' : 'low'}">${RESOURCE_ICONS[i]} ${n}</span>`;
    })
    .filter(Boolean)
    .join('');
}

function canAfford(state: SupplyState, cost: readonly [number, number, number]): boolean {
  return cost.every((n, i) => state.cargo[i] >= n);
}

export function setupUpgradesUi(
  state: SupplyState,
  clearInput: () => void,
  canOpen: () => boolean,
  onChanged: () => void,
  canPurchase: () => boolean = () => true,
): HTMLDialogElement {
  const dialog = document.querySelector<HTMLDialogElement>('#upgrades-dialog')!;
  const cargoEl = document.querySelector<HTMLElement>('#upgrades-cargo')!;
  const listEl = document.querySelector<HTMLElement>('#upgrades-list')!;
  const msgEl = document.querySelector<HTMLElement>('#upgrades-message')!;

  function render(): void {
    const atStation = canPurchase();
    cargoEl.innerHTML = state.cargo
      .map((n, i) => `<span class="cargo-chip">${RESOURCE_ICONS[i]} <b>${n}</b> ${RESOURCE_NAMES[i]}</span>`)
      .join('');
    if (!atStation) {
      msgEl.classList.add('warning');
      msgEl.textContent = 'Önizleme · Yükseltme için Güvenli Servis İstasyonu’na git.';
    }
    listEl.innerHTML = '';

    const trackHeading = document.createElement('h3');
    trackHeading.className = 'upgrade-section-title';
    trackHeading.textContent = 'Sistem Yükseltmeleri';
    listEl.append(trackHeading);

    const trackGrid = document.createElement('div');
    trackGrid.className = 'upgrade-grid';
    for (const track of UPGRADE_TRACKS) {
      const lv = state.upgrades[track.key];
      const maxed = lv >= MAX_UPGRADE_LEVEL;
      const affordable = !maxed && canAfford(state, track.costs[lv]);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upg-card';
      btn.disabled = maxed || !atStation;
      const pips = Array.from({ length: MAX_UPGRADE_LEVEL }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      btn.innerHTML = `
        <span class="upg-ico">${UPGRADE_ICONS[track.key] ?? ''}</span>
        <span class="upg-info">
          <span class="upg-title">${track.name} <span class="lvl-pips" aria-label="Seviye ${lv}/${MAX_UPGRADE_LEVEL}">${pips}</span></span>
          <small>${maxed ? 'Maksimum seviye' : track.effect}</small>
          ${maxed ? '' : `<span class="cost-row">${costChips(state, track.costs[lv])}</span>`}
        </span>
        <strong class="upg-action">${maxed ? 'MAKS' : !atStation ? 'İSTASYON' : affordable ? 'GELİŞTİR' : 'EKSİK'}</strong>
      `;
      btn.addEventListener('click', () => {
        if (!canPurchase()) return;
        const err = purchaseUpgrade(state, track.key);
        msgEl.classList.toggle('warning', Boolean(err));
        msgEl.textContent = err || `${track.name} geliştirildi.`;
        if (!err) {
          onChanged();
          render();
        }
      });
      trackGrid.append(btn);
    }
    listEl.append(trackGrid);

    const modHeading = document.createElement('h3');
    modHeading.className = 'upgrade-section-title';
    modHeading.textContent = 'Modüler Ekipmanlar';
    listEl.append(modHeading);

    const modGrid = document.createElement('div');
    modGrid.className = 'module-grid';
    for (const mod of MODULE_SPECS) {
      const installed = state.modules[mod.key];
      const affordable = !installed && canAfford(state, mod.cost);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mod-card${installed ? ' installed' : ''}`;
      btn.disabled = installed || !atStation;
      btn.innerHTML = `
        <div class="mod-top"><span class="upg-ico">${UPGRADE_ICONS[mod.key] ?? ''}</span><strong class="upg-action">${installed ? 'TAKILI' : !atStation ? 'İSTASYON' : affordable ? 'KUR' : 'EKSİK'}</strong></div>
        <span class="mod-name">${mod.name}</span>
        <small>${installed ? 'Araçta aktif' : mod.effect}</small>
        ${installed ? '' : `<span class="cost-row">${costChips(state, mod.cost)}</span>`}
      `;
      btn.addEventListener('click', () => {
        if (!canPurchase()) return;
        const err = purchaseModule(state, mod.key);
        msgEl.classList.toggle('warning', Boolean(err));
        msgEl.textContent = err || `${mod.name} kuruldu.`;
        if (!err) {
          onChanged();
          render();
        }
      });
      modGrid.append(btn);
    }
    listEl.append(modGrid);
  }

  function toggle(): void {
    if (dialog.open) {
      dialog.close();
      return;
    }
    if (!canOpen()) return;
    clearInput();
    msgEl.textContent = '';
    render();
    dialog.showModal();
  }

  document.querySelector('#upgrades-open')!.addEventListener('click', toggle);
  document.querySelector('#upgrades-close')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', clearInput);
  window.addEventListener('keydown', event => {
    if (event.code === 'KeyU' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) toggle();
  });

  return dialog;
}
