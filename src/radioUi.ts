import { radioDurationMs, type RadioBroadcast } from './game/radio';

export interface RadioUiController {
  readonly active: boolean;
  show(item: RadioBroadcast, onDone?: () => void): void;
  dismiss(): void;
}

export function setupRadioUi(): RadioUiController {
  const banner = document.querySelector<HTMLElement>('#radio-banner')!;
  const senderEl = document.querySelector<HTMLElement>('#radio-sender')!;
  const textEl = document.querySelector<HTMLElement>('#radio-text')!;
  const barEl = document.querySelector<HTMLElement>('#radio-timer-fill')!;
  const closeBtn = document.querySelector<HTMLButtonElement>('#radio-close')!;

  let timerId: number | undefined;
  let onDoneCb: (() => void) | undefined;
  let active = false;

  function finish(): void {
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timerId = undefined;
    }
    if (!active) return;
    active = false;
    banner.hidden = true;
    const cb = onDoneCb;
    onDoneCb = undefined;
    cb?.();
  }

  function show(item: RadioBroadcast, onDone?: () => void): void {
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timerId = undefined;
    }
    onDoneCb = onDone;
    active = true;
    senderEl.textContent = item.sender;
    textEl.textContent = item.text;
    const ms = radioDurationMs(item.text);
    banner.hidden = false;
    barEl.style.transition = 'none';
    barEl.style.transform = 'scaleX(1)';
    requestAnimationFrame(() => {
      barEl.style.transition = `transform ${ms}ms linear`;
      barEl.style.transform = 'scaleX(0)';
    });
    timerId = window.setTimeout(finish, ms);
  }

  closeBtn.addEventListener('click', finish);

  return {
    get active() {
      return active;
    },
    show,
    dismiss: finish,
  };
}
