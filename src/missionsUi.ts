import { claimSideQuestReward, evaluateAchievements, sideQuests, storySteps } from './game/story';
import { LORE_LOGS } from './world/structures';
import type { SupplyState } from './game/supplies';

export function setupMissionsUi(
  state: SupplyState,
  clearInput: () => void,
  canOpen: () => boolean,
  onChanged: () => void,
): HTMLDialogElement {
  const dialog = document.querySelector<HTMLDialogElement>('#missions-dialog')!;
  const body = document.querySelector<HTMLElement>('#missions-body')!;
  const msg = document.querySelector<HTMLElement>('#missions-message')!;

  function render(): void {
    body.innerHTML = '';

    const storyHeading = document.createElement('h3');
    storyHeading.textContent = 'Ana Hikâye';
    body.append(storyHeading);
    const storyList = document.createElement('ul');
    storyList.className = 'mission-list';
    for (const step of storySteps(state)) {
      const li = document.createElement('li');
      li.className = step.done ? 'done' : '';
      li.textContent = `${step.done ? '✓' : '○'} ${step.id}. ${step.title}`;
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
      btn.className = 'side-quest-btn';
      const left = document.createElement('span');
      left.textContent = `${quest.title} (${quest.progress}/${quest.target})`;
      const small = document.createElement('small');
      small.textContent = `${quest.description} · Ödül: ${quest.reward[0]}M ${quest.reward[1]}K ${quest.reward[2]}E`;
      left.append(small);
      const right = document.createElement('strong');
      right.textContent = quest.claimed ? 'ALINDI' : quest.ready ? 'ÖDÜL AL' : 'SÜRÜYOR';
      btn.append(left, right);
      btn.addEventListener('click', () => {
        const reward = claimSideQuestReward(state, quest.id);
        msg.textContent = reward ? `${quest.title} ödülü alındı.` : '';
        if (reward) {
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
      li.textContent = 'Henüz kayıt açılmadı. Araştırma üssü terminalini oku.';
      loreWrap.append(li);
    } else {
      for (const entry of LORE_LOGS.slice(0, Math.min(LORE_LOGS.length, unlockedCount))) {
        const li = document.createElement('li');
        li.textContent = entry;
        loreWrap.append(li);
      }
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
