import { vi } from 'vitest';

export interface Played {
  element: HTMLElement;
  frames: Keyframe[];
  timing: KeyframeAnimationOptions;
  animation: { id: string; finish(): void };
}

const PLACE = {
  offsetTop: 'top',
  offsetLeft: 'left',
  offsetWidth: 'width',
  offsetHeight: 'height',
} as const;

export function stubMotion(allowed = true): Played[] {
  const played: Played[] = [];
  vi.stubGlobal('matchMedia', () => ({
    matches: allowed,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal(
    'DOMMatrixReadOnly',
    class {
      m41 = 0;
      m42 = 0;
      m22 = 1;
    },
  );
  for (const [property, key] of Object.entries(PLACE)) {
    Object.defineProperty(HTMLElement.prototype, property, {
      configurable: true,
      get(this: HTMLElement) {
        return Number(this.dataset[key] ?? 0);
      },
    });
  }
  HTMLElement.prototype.getAnimations = () => [];
  HTMLElement.prototype.animate = function animate(
    this: HTMLElement,
    frames: Keyframe[],
    timing: KeyframeAnimationOptions,
  ) {
    const listeners: (() => void)[] = [];
    const animation = {
      id: '',
      cancel: () => undefined,
      addEventListener: (type: string, listener: () => void) => {
        if (type === 'finish') listeners.push(listener);
      },
      finish: () => listeners.forEach((listener) => listener()),
    };
    played.push({ element: this, frames, timing, animation });
    return animation as unknown as Animation;
  } as HTMLElement['animate'];
  return played;
}

export function restoreMotion() {
  vi.unstubAllGlobals();
  for (const property of [...Object.keys(PLACE), 'animate', 'getAnimations']) {
    Reflect.deleteProperty(HTMLElement.prototype, property);
  }
}
