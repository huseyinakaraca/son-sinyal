import { RESOURCE_NAMES, purchaseModule, purchaseUpgrade, type SupplyState } from './game/supplies';
import { MAX_UPGRADE_LEVEL, MODULE_SPECS, UPGRADE_TRACKS } from './game/upgrades';

function costText(cost: readonly [number, number, number]): string {
  return cost.map((n, i) => (n ? `${n} ${RESOURCE_NAMES[i].toLowerCase()}` : '')).filter(Boolean).join(' + ');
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
    cargoEl.textContent = state.cargo.map((n, i) => `${RESOURCE_NAMES[i]} ${n}`).join(' · ');
    if (!atStation) {
      msgEl.classList.add('warning');
      msgEl.textContent = 'Önizleme · Yükseltme için Güvenli Servis İstasyonu’na git.';
    }
    listEl.innerHTML = '';

    const trackHeading = document.createElement('h3');
    trackHeading.className = 'upgrade-section-title';
    trackHeading.textContent = 'Sistem Yükseltmeleri';
    listEl.append(trackHeading);

    for (const track of UPGRADE_TRACKS) {
      const lv = state.upgrades[track.key];
      const maxed = lv >= MAX_UPGRADE_LEVEL;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = maxed || !atStation;
      const left = document.createElement('span');
      left.textContent = `${track.name} (Sv ${lv}/${MAX_UPGRADE_LEVEL})`;
      const small = document.createElement('small');
      small.textContent = maxed ? 'Maksimum seviye' : `${track.effect} · ${costText(track.costs[lv])}`;
      left.append(small);
      const right = document.createElement('strong');
      right.textContent = maxed ? 'MAKS' : atStation ? 'Geliştir' : 'İstasyon';
      btn.append(left, right);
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
      listEl.append(btn);
    }

    const modHeading = document.createElement('h3');
    modHeading.className = 'upgrade-section-title';
    modHeading.textContent = 'Modüler Ekipmanlar';
    listEl.append(modHeading);

    for (const mod of MODULE_SPECS) {
      const installed = state.modules[mod.key];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = installed || !atStation;
      const left = document.createElement('span');
      left.textContent = mod.name;
      const small = document.createElement('small');
      small.textContent = installed ? 'Takılı modül' : `${mod.effect} · ${costText(mod.cost)}`;
      left.append(small);
      const right = document.createElement('strong');
      right.textContent = installed ? 'TAKILI' : atStation ? 'Kur' : 'İstasyon';
      btn.append(left, right);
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
      listEl.append(btn);
    }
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
