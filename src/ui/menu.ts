import type { AudioSettings } from '../audio/audioConfig';
import type { Quality, RadioMode, TouchHeight, TouchSize, UiScale } from '../game/settings';

const LABELS: Record<Quality, string> = { low: 'Düşük', medium: 'Orta', high: 'Yüksek' };

export interface MenuHooks {
  hasSave(): boolean;
  quality(): Quality;
  onQuality(quality: Quality): void;
  autoDefense(): boolean;
  onAutoDefense(enabled: boolean): void;
  cameraShake(): boolean;
  onCameraShake(enabled: boolean): void;
  uiScale(): UiScale;
  onUiScale(scale: UiScale): void;
  radioMode(): RadioMode;
  onRadioMode(mode: RadioMode): void;
  touchSize(): TouchSize;
  onTouchSize(size: TouchSize): void;
  touchHeight(): TouchHeight;
  onTouchHeight(height: TouchHeight): void;
  audio(): AudioSettings;
  onAudio(next: AudioSettings): void;
  onNewGame(): void;
  onOpen(): void;
  onClose(): void;
}

export function setupMenu(hooks: MenuHooks) {
  const game = document.querySelector<HTMLElement>('.game')!;
  const root = document.querySelector<HTMLElement>('#menu')!;
  const resume = document.querySelector<HTMLButtonElement>('#menu-continue')!;
  const resumeNote = document.querySelector('#menu-continue-note')!;
  const fresh = document.querySelector<HTMLButtonElement>('#menu-new')!;
  const qualityNote = document.querySelector('#menu-quality-note')!;
  const confirm = document.querySelector<HTMLDialogElement>('#new-game-dialog')!;
  const settings = document.querySelector<HTMLDialogElement>('#settings-dialog')!;
  const radios = root.querySelectorAll<HTMLInputElement>('input[name="quality"]');
  const defenseRadios = root.querySelectorAll<HTMLInputElement>('input[name="autoDefense"]');
  const uiScaleRadios = root.querySelectorAll<HTMLInputElement>('input[name="uiScale"]');
  const radioModeRadios = root.querySelectorAll<HTMLInputElement>('input[name="radioMode"]');
  const touchSizeRadios = root.querySelectorAll<HTMLInputElement>('input[name="touchSize"]');
  const touchHeightRadios = root.querySelectorAll<HTMLInputElement>('input[name="touchHeight"]');
  const shakeInput = root.querySelector<HTMLInputElement>('#camera-shake');
  const masterInput = root.querySelector<HTMLInputElement>('#audio-master')!;
  const sfxInput = root.querySelector<HTMLInputElement>('#audio-sfx')!;
  const ambInput = root.querySelector<HTMLInputElement>('#audio-ambience')!;
  const masterVal = root.querySelector<HTMLElement>('#audio-master-val');
  const sfxVal = root.querySelector<HTMLElement>('#audio-sfx-val');
  const ambVal = root.querySelector<HTMLElement>('#audio-ambience-val');
  const muteInput = root.querySelector<HTMLInputElement>('#audio-mute')!;

  const syncAudioLabels = () => {
    if (masterVal) masterVal.textContent = `${masterInput.value}%`;
    if (sfxVal) sfxVal.textContent = `${sfxInput.value}%`;
    if (ambVal) ambVal.textContent = `${ambInput.value}%`;
  };

  const refresh = () => {
    const saved = hooks.hasSave();
    resume.disabled = !saved;
    resumeNote.textContent = saved ? 'Kayıtlı yolculuğa dön' : 'Kayıt bulunamadı';
    const autoOn = hooks.autoDefense();
    qualityNote.textContent = `Grafik · ${LABELS[hooks.quality()]} · Oto savunma ${autoOn ? 'açık' : 'kapalı'}`;
    radios.forEach(radio => { radio.checked = radio.value === hooks.quality(); });
    defenseRadios.forEach(radio => { radio.checked = radio.value === (autoOn ? 'on' : 'off'); });
    uiScaleRadios.forEach(radio => { radio.checked = radio.value === hooks.uiScale(); });
    radioModeRadios.forEach(radio => { radio.checked = radio.value === hooks.radioMode(); });
    touchSizeRadios.forEach(radio => { radio.checked = radio.value === hooks.touchSize(); });
    touchHeightRadios.forEach(radio => { radio.checked = radio.value === hooks.touchHeight(); });
    if (shakeInput) shakeInput.checked = hooks.cameraShake();
    const a = hooks.audio();
    masterInput.value = String(Math.round(a.master * 100));
    sfxInput.value = String(Math.round(a.sfx * 100));
    ambInput.value = String(Math.round(a.ambience * 100));
    muteInput.checked = a.muted;
    syncAudioLabels();
  };

  const setInert = (inert: boolean) => {
    for (const element of game.children) if (element !== root && element.id !== 'rotate-overlay') (element as HTMLElement).inert = inert;
  };

  const api = {
    get open(): boolean { return !root.hidden; },
    show(): void {
      refresh();
      root.hidden = false;
      game.classList.add('menu-open');
      setInert(true);
      hooks.onOpen();
      (hooks.hasSave() ? resume : fresh).focus();
    },
    hide(): void {
      root.hidden = true;
      game.classList.remove('menu-open');
      setInert(false);
      hooks.onClose();
    },
  };

  resume.addEventListener('click', api.hide);
  fresh.addEventListener('click', () => {
    if (hooks.hasSave()) confirm.showModal();
    else hooks.onNewGame();
  });
  document.querySelector('#new-game-cancel')!.addEventListener('click', () => confirm.close());
  document.querySelector('#new-game-confirm')!.addEventListener('click', () => {
    confirm.close();
    hooks.onNewGame();
  });
  document.querySelector('#menu-settings')!.addEventListener('click', () => {
    refresh();
    settings.showModal();
  });
  document.querySelector('#settings-close')!.addEventListener('click', () => settings.close());
  radios.forEach(radio => radio.addEventListener('change', () => {
    if (!radio.checked) return;
    hooks.onQuality(radio.value as Quality);
    refresh();
  }));
  defenseRadios.forEach(radio => radio.addEventListener('change', () => {
    if (!radio.checked) return;
    hooks.onAutoDefense(radio.value === 'on');
    refresh();
  }));
  uiScaleRadios.forEach(radio => radio.addEventListener('change', () => {
    if (!radio.checked) return;
    hooks.onUiScale(radio.value as UiScale);
    refresh();
  }));
  radioModeRadios.forEach(radio => radio.addEventListener('change', () => {
    if (!radio.checked) return;
    hooks.onRadioMode(radio.value as RadioMode);
    refresh();
  }));
  touchSizeRadios.forEach(radio => radio.addEventListener('change', () => {
    if (!radio.checked) return;
    hooks.onTouchSize(radio.value as TouchSize);
    refresh();
  }));
  touchHeightRadios.forEach(radio => radio.addEventListener('change', () => {
    if (!radio.checked) return;
    hooks.onTouchHeight(radio.value as TouchHeight);
    refresh();
  }));
  shakeInput?.addEventListener('change', () => hooks.onCameraShake(shakeInput.checked));
  const pushAudio = () => {
    syncAudioLabels();
    hooks.onAudio({
      master: Number(masterInput.value) / 100,
      sfx: Number(sfxInput.value) / 100,
      ambience: Number(ambInput.value) / 100,
      muted: muteInput.checked,
    });
  };
  for (const el of [masterInput, sfxInput, ambInput, muteInput]) {
    el.addEventListener('input', pushAudio);
    el.addEventListener('change', pushAudio);
  }
  document.querySelector('#menu-open')!.addEventListener('click', api.show);
  window.addEventListener('keydown', event => {
    if (event.code !== 'Escape' || event.repeat || document.querySelector('dialog[open]')) return;
    if (root.hidden) api.show();
    else if (hooks.hasSave()) api.hide();
  });
  return api;
}
