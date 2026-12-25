import { getRadioText, radioDurationMs, type RadioBroadcast } from '../game/radio';
import type { RadioMode } from '../game/settings';

export interface RadioUiController {
  readonly active: boolean;
  show(item: RadioBroadcast, mode: RadioMode, onDone?: () => void, isTouch?: boolean): void;
  tick(dtSeconds: number, paused: boolean): void;
  dismiss(): void;
}

export function setupRadioUi(): RadioUiController {
  const banner = document.querySelector<HTMLElement>('#radio-banner')!;
  const senderEl = document.querySelector<HTMLElement>('#radio-sender')!;
  const textEl = document.querySelector<HTMLElement>('#radio-text')!;
  const barEl = document.querySelector<HTMLElement>('#radio-timer-fill')!;
  const closeBtn = document.querySelector<HTMLButtonElement>('#radio-close')!;

  let onDoneCb: (() => void) | undefined;
  let active = false;
  let totalMs = 0;
  let remainingMs = 0;
  let manualMode = false;

  function finish(): void {
    if (!active) return;
    active = false;
    remainingMs = 0;
    banner.hidden = true;
    const cb = onDoneCb;
    onDoneCb = undefined;
    cb?.();
  }

  function show(item: RadioBroadcast, mode: RadioMode, onDone?: () => void, isTouch = false): void {
    const text = getRadioText(item, isTouch);
    onDoneCb = onDone;
    active = true;
    senderEl.textContent = item.sender;
    textEl.textContent = text;
    totalMs = radioDurationMs(text, mode);
    manualMode = !Number.isFinite(totalMs);
    remainingMs = totalMs;
    banner.classList.toggle('manual-hold', manualMode);
    banner.hidden = false;
    barEl.style.transition = 'none';
    barEl.style.transform = 'scaleX(1)';
  }

  function tick(dtSeconds: number, paused: boolean): void {
    if (!active || paused || manualMode || totalMs <= 0) return;
    remainingMs = Math.max(0, remainingMs - dtSeconds * 1000);
    barEl.style.transform = `scaleX(${(remainingMs / totalMs).toFixed(4)})`;
    if (remainingMs <= 0) finish();
  }

  closeBtn.addEventListener('click', finish);
  window.addEventListener('keydown', event => {
    if (active && event.code === 'KeyR' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) {
      finish();
    }
  });

  return {
    get active() {
      return active;
    },
    show,
    tick,
    dismiss: finish,
  };
}
