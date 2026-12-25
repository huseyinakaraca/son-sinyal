export function readingDurationMs(text: string): number {
  return Math.max(8500, Math.min(22000, Math.round(text.length * 68 + 3000)));
}

export interface TerminalController {
  readonly open: boolean;
  show(title: string, logNum: number, totalLogs: number, body: string): void;
  close(): void;
}

export function setupTerminalUi(onOpen: () => void, onClose: () => void, isTouch = false): TerminalController {
  const dialog = document.querySelector<HTMLDialogElement>('#terminal-dialog')!;
  const titleEl = document.querySelector<HTMLElement>('#terminal-title')!;
  const metaEl = document.querySelector<HTMLElement>('#terminal-meta')!;
  const bodyEl = document.querySelector<HTMLElement>('#terminal-body')!;
  const barEl = document.querySelector<HTMLElement>('#terminal-timer-fill')!;
  const closeBtn = document.querySelector<HTMLButtonElement>('#terminal-close')!;
  closeBtn.innerHTML = isTouch ? 'Kapat' : 'Kapat <kbd>E</kbd>';

  let timerId: number | undefined;
  let closing = false;

  function clearTimer(): void {
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timerId = undefined;
    }
  }

  function close(): void {
    if (!dialog.open || closing) return;
    closing = true;
    clearTimer();
    dialog.classList.add('closing');
    window.setTimeout(() => {
      dialog.classList.remove('closing');
      closing = false;
      if (dialog.open) dialog.close();
      onClose();
    }, 220);
  }

  function show(title: string, logNum: number, totalLogs: number, body: string): void {
    clearTimer();
    closing = false;
    dialog.classList.remove('closing');
    titleEl.textContent = title;
    metaEl.textContent = `KAYIT ${String(logNum).padStart(2, '0')}/${String(totalLogs).padStart(2, '0')} · SİNYAL STABİL`;
    bodyEl.textContent = body;
    const duration = readingDurationMs(body);
    barEl.style.transition = 'none';
    barEl.style.transform = 'scaleX(1)';
    onOpen();
    if (!dialog.open) dialog.showModal();
    requestAnimationFrame(() => {
      barEl.style.transition = `transform ${duration}ms linear`;
      barEl.style.transform = 'scaleX(0)';
    });
    timerId = window.setTimeout(close, duration);
  }

  closeBtn.addEventListener('click', close);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  window.addEventListener('keydown', event => {
    if (dialog.open && (event.code === 'KeyE' || event.code === 'Enter' || event.code === 'Space') && !event.repeat) {
      event.preventDefault();
      close();
    }
  });

  return {
    get open() {
      return dialog.open;
    },
    show,
    close,
  };
}
