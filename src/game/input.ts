import type { DriveInput } from './drive';

const KEY_ACTIONS = new Map<string, string>([
  ['KeyW', 'forward'], ['ArrowUp', 'forward'],
  ['KeyS', 'reverse'], ['ArrowDown', 'reverse'],
  ['KeyA', 'left'], ['ArrowLeft', 'left'],
  ['KeyD', 'right'], ['ArrowRight', 'right'],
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
      event.preventDefault();
      this.held.set(event.code, action);
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clear();
    });

    for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-drive]')) {
      const action = button.dataset.drive!;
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
    }

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || this.orbitPointer !== undefined) return;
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

  private heldHas(action: string): boolean {
    for (const held of this.held.values()) {
      if (held === action) return true;
    }
    return false;
  }

  private clear(): void {
    this.held.clear();
    this.orbitPointer = undefined;
    document.querySelectorAll('.held, .dragging').forEach((element) => element.classList.remove('held', 'dragging'));
  }
}
