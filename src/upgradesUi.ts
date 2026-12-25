import { RESOURCE_ICONS, UPGRADE_ICONS } from './icons';
import { RESOURCE_HINTS, RESOURCE_NAMES, purchaseModule, purchaseUpgrade, type SupplyState } from './game/supplies';
import {
  MAX_UPGRADE_LEVEL,
  MODULE_SPECS,
  UPGRADE_TRACKS,
  cargoCapacityFor,
  engineDrainMultiplier,
  maxDurabilityFor,
  maxEnergyFor,
  radarRangeFor,
  solarRateMultiplier,
  turretDamageBonus,
  type UpgradeKey,
} from './game/upgrades';
import { TURRET_CONFIG } from './game/combatConfig';

function costChips(state: SupplyState, cost: readonly [number, number, number]): string {
  return cost
    .map((req, i) => {
      if (!req) return '';
      const have = state.cargo[i];
      const miss = req - have;
      const cls = miss > 0 ? 'low' : 'ok';
      const missTag = miss > 0 ? ` <em>(-${miss})</em>` : '';
      return `<span class="cost-chip ${cls}">${RESOURCE_ICONS[i]} ${have}/${req}${missTag}</span>`;
    })
    .filter(Boolean)
    .join('');
}

function canAfford(state: SupplyState, cost: readonly [number, number, number]): boolean {
  return cost.every((n, i) => state.cargo[i] >= n);
}

function deficitText(state: SupplyState, cost: readonly [number, number, number]): string {
  const parts: string[] = [];
  cost.forEach((req, i) => {
    const miss = req - state.cargo[i];
    if (miss > 0) parts.push(`${miss} ${RESOURCE_NAMES[i].toLowerCase()}`);
  });
  return parts.length ? `Eksik: ${parts.join(', ')}` : '';
}

function statPreview(state: SupplyState, key: UpgradeKey): string {
  const lv = state.upgrades[key];
  if (lv >= MAX_UPGRADE_LEVEL) return 'Maksimum seviye';
  const next = { ...state.upgrades, [key]: lv + 1 };
  if (key === 'battery') return `${maxEnergyFor(state.upgrades, state.modules)} → ${maxEnergyFor(next, state.modules)} Enerji · Daha uzun yolculuk`;
  if (key === 'armor') return `${maxDurabilityFor(state.upgrades)} → ${maxDurabilityFor(next)} Zırh · Daha yüksek dayanım`;
  if (key === 'cargo') return `${cargoCapacityFor(state.upgrades)} → ${cargoCapacityFor(next)} Kargo · Daha az dönüş`;
  if (key === 'radar') return `${radarRangeFor(state.upgrades, state.modules)} → ${radarRangeFor(next, state.modules)} m · Erken tespit`;
  if (key === 'solar') return `%${Math.round(solarRateMultiplier(state.upgrades) * 100)} → %${Math.round(solarRateMultiplier(next) * 100)} · Hızlı gündüz şarjı`;
  if (key === 'engine') return `%${Math.round(engineDrainMultiplier(state.upgrades) * 100)} → %${Math.round(engineDrainMultiplier(next) * 100)} · Ekonomik sürüş`;
  const curDmg = TURRET_CONFIG.damage + turretDamageBonus(state.upgrades);
  const nxtDmg = TURRET_CONFIG.damage + turretDamageBonus(next);
  return `${curDmg} → ${nxtDmg} Hasar · -%12 enerji`;
}

export function setupUpgradesUi(
  state: SupplyState,
  clearInput: () => void,
  canOpen: () => boolean,
  onChanged: () => void,
  canPurchase: () => boolean = () => true,
  onPinStation?: () => void,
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
    msgEl.innerHTML = '';
    if (!atStation) {
      msgEl.classList.add('warning');
      const txt = document.createElement('span');
      txt.textContent = 'Önizleme · Satın almak için Güvenli Servis İstasyonu’na git.';
      msgEl.append(txt);
      if (onPinStation) {
        const pinBtn = document.createElement('button');
        pinBtn.type = 'button';
        pinBtn.className = 'pin-btn';
        pinBtn.textContent = 'İstasyonu İşaretle';
        pinBtn.addEventListener('click', () => {
          onPinStation();
          dialog.close();
        });
        msgEl.append(pinBtn);
      }
    } else {
      msgEl.classList.remove('warning');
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
      const def = !maxed ? deficitText(state, track.costs[lv]) : '';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upg-card';
      btn.disabled = maxed || !atStation;
      const pips = Array.from({ length: MAX_UPGRADE_LEVEL }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      const detailLine = maxed
        ? 'Maksimum seviye'
        : `${statPreview(state, track.key)}${def ? ` · ${def}` : ''}`;
      btn.innerHTML = `
        <span class="upg-ico">${UPGRADE_ICONS[track.key] ?? ''}</span>
        <span class="upg-info">
          <span class="upg-title">${track.name} <span class="lvl-pips" aria-label="Seviye ${lv}/${MAX_UPGRADE_LEVEL}">${pips}</span></span>
          <small>${detailLine}</small>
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

    const missingKinds = new Set<number>();
    for (const track of UPGRADE_TRACKS) {
      const lv = state.upgrades[track.key];
      if (lv >= MAX_UPGRADE_LEVEL) continue;
      track.costs[lv].forEach((req, i) => { if (state.cargo[i] < req) missingKinds.add(i); });
    }
    if (missingKinds.size) {
      const hintBox = document.createElement('p');
      hintBox.className = 'source-hint';
      hintBox.textContent = 'Nerede bulunur? ' + [...missingKinds].map(k => `${RESOURCE_NAMES[k]}: ${RESOURCE_HINTS[k]}`).join(' · ');
      listEl.append(hintBox);
    }

    const modHeading = document.createElement('h3');
    modHeading.className = 'upgrade-section-title';
    modHeading.textContent = 'Modüler Ekipmanlar';
    listEl.append(modHeading);

    const modGrid = document.createElement('div');
    modGrid.className = 'module-grid';
    for (const mod of MODULE_SPECS) {
      const installed = state.modules[mod.key];
      const affordable = !installed && canAfford(state, mod.cost);
      const def = !installed ? deficitText(state, mod.cost) : '';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mod-card${installed ? ' installed' : ''}`;
      btn.disabled = installed || !atStation;
      btn.innerHTML = `
        <div class="mod-top"><span class="upg-ico">${UPGRADE_ICONS[mod.key] ?? ''}</span><strong class="upg-action">${installed ? 'TAKILI' : !atStation ? 'İSTASYON' : affordable ? 'KUR' : 'EKSİK'}</strong></div>
        <span class="mod-name">${mod.name}</span>
        <small>${installed ? 'Araçta aktif' : `${mod.effect}${def ? ` · ${def}` : ''}`}</small>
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
