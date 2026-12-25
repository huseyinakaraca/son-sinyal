export function isPortraitMobile(width: number, height: number, coarsePointer: boolean): boolean {
  return height > width && (coarsePointer || width <= 720);
}

interface LockableOrientation {
  lock?: (orientation: string) => Promise<void>;
}

export async function requestLandscapeLock(): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  try {
    const docEl = document.documentElement;
    if (!document.fullscreenElement && typeof docEl.requestFullscreen === 'function') {
      await docEl.requestFullscreen();
    }
  } catch {
    // Fullscreen can be denied or unsupported (e.g. iOS Safari).
  }
  try {
    const orient = (window.screen?.orientation ?? null) as LockableOrientation | null;
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
    }
  } catch {
    // Orientation lock is unsupported or rejected; CSS rotate overlay handles fallback.
  }
}
