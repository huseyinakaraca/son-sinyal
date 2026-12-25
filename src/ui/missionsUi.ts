import { RESOURCE_ICONS } from './icons';
import { getRadioBroadcast, getRadioText } from '../game/radio';
import { claimSideQuestReward, currentStoryStep, evaluateAchievements, sideQuests, storySteps } from '../game/story';
import { RESOURCE_NAMES, type SupplyState } from '../game/supplies';
import { LORE_LOGS } from '../world/structures';

export function setupMissionsUi(
  state: SupplyState,
  clearInput: () => void,
  canOpen: () => boolean,
  onChanged: () => void,
  onPinObjective?: () => void,
  unreadRadio: Set<string> = new Set(),
  isTouch = false,
): HTMLDialogElement {
  const dialog = document.querySelector<HTMLDialogElement>('#missions-dialog')!;
  const body = document.querySelector<HTMLElement>('#missions-body')!;
  const msg = document.querySelector<HTMLElement>('#missions-message')!;

  function render(): void {
    body.innerHTML = '';

    const storyHeading = document.createElement('h3');
    storyHeading.textContent = 'Ana Hikâye';
    body.append(storyHeading);

    const activeStep = currentStoryStep(state);
    const storyList = document.createElement('ul');
    storyList.className = 'mission-list';
    for (const step of storySteps(state)) {
      const li = document.createElement('li');
      const isCurrent = !step.done && step.id === activeStep.id;
      li.className = step.done ? 'done' : isCurrent ? 'active' : 'locked';
      const badge = step.done ? 'TAMAMLANDI' : isCurrent ? 'AKTİF' : 'KİLİTLİ';
      li.innerHTML = `<span class="step-label"><b>${step.id}.</b> ${step.title}</span><span class="step-badge">${badge}</span>`;
      if (isCurrent && onPinObjective) {
        const pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'pin-btn inline-pin';
        pin.textContent = 'İşaretle';
        pin.addEventListener('click', () => {
          onPinObjective();
          dialog.close();
        });
        li.append(pin);
      }
      storyList.append(li);
    }
    body.append(storyList);

    const sideHeading = document.createElement('h3');
    sideHeading.textContent = 'Yan Görevler';
    body.append(sideHeading);
    for (const quest of sideQuests(state)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = !quest.ready || quest.claimed;
      btn.className = `side-quest-btn${quest.claimed ? ' claimed' : quest.ready ? ' ready' : ''}`;
      const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100));
      const rewardHtml = quest.reward
        .map((n, i) => (n ? `<span class="cost-chip ok">${RESOURCE_ICONS[i]} +${n} ${RESOURCE_NAMES[i].toLowerCase()}</span>` : ''))
        .join('');
      btn.innerHTML = `
        <span class="sq-left">
          <span class="sq-title">${quest.title} <em>${quest.progress}/${quest.target}</em></span>
          <small>${quest.description}</small>
          <span class="sq-bar"><i style="width:${pct}%"></i></span>
          <span class="cost-row">${rewardHtml}</span>
        </span>
        <strong>${quest.claimed ? 'ALINDI' : quest.ready ? 'ÖDÜL HAZIR' : 'SÜRÜYOR'}</strong>
      `;
      btn.addEventListener('click', () => {
        const reward = claimSideQuestReward(state, quest.id);
        msg.textContent = reward ? `${quest.title} ödülü envantere eklendi.` : '';
        if (reward) {
          btn.classList.remove('flash-ok');
          void btn.offsetWidth;
          btn.classList.add('flash-ok');
          onChanged();
          render();
        }
      });
      body.append(btn);
    }

    const achHeading = document.createElement('h3');
    achHeading.textContent = 'Başarımlar';
    body.append(achHeading);
    const achWrap = document.createElement('div');
    achWrap.className = 'ach-grid';
    for (const ach of evaluateAchievements(state)) {
      const badge = document.createElement('span');
      badge.className = ach.unlocked ? 'ach unlocked' : 'ach';
      badge.textContent = `${ach.unlocked ? '★' : '☆'} ${ach.title}`;
      achWrap.append(badge);
    }
    body.append(achWrap);

    if (state.seenRadio.size > 0) {
      const radioHeading = document.createElement('h3');
      radioHeading.textContent = 'Telsiz Yayınları';
      body.append(radioHeading);
      const radioWrap = document.createElement('ul');
      radioWrap.className = 'lore-list';
      for (const id of [...state.seenRadio].reverse().slice(0, 12)) {
        const item = getRadioBroadcast(id);
        if (!item) continue;
        const isNew = unreadRadio.has(id);
        const li = document.createElement('li');
        li.className = isNew ? 'radio-unread' : '';
        li.innerHTML = `<span class="lore-num">${item.sender}${isNew ? ' <b class="new-badge">YENİ</b>' : ''}</span><p>${getRadioText(item, isTouch)}</p>`;
        radioWrap.append(li);
      }
      unreadRadio.clear();
      body.append(radioWrap);
    }

    const loreHeading = document.createElement('h3');
    loreHeading.textContent = 'Hikâye Kayıtları';
    body.append(loreHeading);
    const unlockedCount =
      (state.terminalRead ? 2 : 0) +
      (state.wreckSalvaged ? 1 : 0) +
      (state.kristalSolved ? 1 : 0) +
      (state.karaCoreFound ? 1 : 0) +
      (state.kuzeySynced ? 2 : 0) +
      (state.signalSent ? 1 : 0);
    const loreWrap = document.createElement('ul');
    loreWrap.className = 'lore-list';
    if (unlockedCount === 0) {
      const li = document.createElement('li');
      li.className = 'lore-empty';
      li.textContent = 'Henüz terminal kaydı açılmadı. Araştırma üssü terminalini oku.';
      loreWrap.append(li);
    } else {
      LORE_LOGS.slice(0, Math.min(LORE_LOGS.length, unlockedCount)).forEach((entry, idx) => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="lore-num">KAYIT ${String(idx + 1).padStart(2, '0')}</span><p>${entry}</p>`;
        loreWrap.append(li);
      });
    }
    body.append(loreWrap);
  }

  function toggle(): void {
    if (dialog.open) {
      dialog.close();
      return;
    }
    if (!canOpen()) return;
    clearInput();
    msg.textContent = '';
    render();
    dialog.showModal();
  }

  document.querySelector('#missions-open')!.addEventListener('click', toggle);
  document.querySelector('#missions-close')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', clearInput);
  window.addEventListener('keydown', event => {
    if (event.code === 'KeyJ' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) toggle();
  });

  return dialog;
}
