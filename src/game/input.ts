import type { DriveInput } from './drive';

const KEY_ACTIONS = new Map<string, string>([
  ['KeyW', 'forward'], ['ArrowUp', 'forward'],
  ['KeyS', 'reverse'], ['ArrowDown', 'reverse'],
  ['KeyA', 'left'], ['ArrowLeft', 'left'],
  ['KeyD', 'right'], ['ArrowRight', 'right'],
  ['Space', 'fire'],
]);

export function readDriveInput(held: Iterable<string>, input: DriveInput): void {
  let forward = false;
  let reverse = false;
  let left = false;
  let right = false;

  for (const action of held) {
    forward ||= action === 'forward';
    reverse ||= action === 'reverse';
    left ||= action === 'left';
    right ||= action === 'right';
  }
  input.throttle = Number(forward) - Number(reverse);
  input.steer = Number(right) - Number(left);
}

export class Controls {
  private readonly held = new Map<string | number, string>();
  private orbitPointer: number | undefined;
  private lastX = 0;
  private lastY = 0;

  constructor(canvas: HTMLCanvasElement, orbit: (dx: number, dy: number) => void) {
    window.addEventListener('keydown', (event) => {
      const action = KEY_ACTIONS.get(event.code);
      if (!action || event.altKey || event.ctrlKey || event.metaKey) return;
      if (action === 'fire') {
        const target = event.target as HTMLElement | null;
        if (document.querySelector('dialog[open]') || target?.closest('#menu') || target?.tagName === 'BUTTON' || target?.tagName === 'INPUT') return;
      }
      event.preventDefault();
      this.held.set(event.code, action);
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => this.clear());
    window.addEventListener('orientationchange', () => this.clear());
    try {
      window.screen?.orientation?.addEventListener('change', () => this.clear());
    } catch {
      // Unsupported orientation API.
    }
    window.addEventListener('pagehide', () => this.clear());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clear();
    });

    for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-drive], button[data-action="fire"]')) {
      const action = button.dataset.drive ?? button.dataset.action!;
      button.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.held.set(event.pointerId, action);
        button.classList.add('held');
      });
      const release = (event: PointerEvent) => {
        this.held.delete(event.pointerId);
        button.classList.toggle('held', this.heldHas(action));
      };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('contextmenu', (event) => event.preventDefault());
    }

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || this.orbitPointer !== undefined || document.querySelector('dialog[open]')) return;
      canvas.setPointerCapture(event.pointerId);
      this.orbitPointer = event.pointerId;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      canvas.classList.add('dragging');
    });
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.orbitPointer) return;
      orbit(event.clientX - this.lastX, event.clientY - this.lastY);
      this.lastX = event.clientX;
      this.lastY = event.clientY;
    });
    const endOrbit = (event: PointerEvent) => {
      if (event.pointerId !== this.orbitPointer) return;
      this.orbitPointer = undefined;
      canvas.classList.remove('dragging');
    };
    canvas.addEventListener('pointerup', endOrbit);
    canvas.addEventListener('pointercancel', endOrbit);
    canvas.addEventListener('lostpointercapture', endOrbit);
  }

  sample(input: DriveInput): void {
    readDriveInput(this.held.values(), input);
  }

  firing(): boolean {
    return this.heldHas('fire');
  }

  private heldHas(action: string): boolean {
    for (const held of this.held.values()) {
      if (held === action) return true;
    }
    return false;
  }

  clear(): void {
    this.held.clear();
    this.orbitPointer = undefined;
    document.querySelectorAll('.held, .dragging').forEach((element) => element.classList.remove('held', 'dragging'));
  }
}
