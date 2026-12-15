import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom lacks what React Flow needs to place nodes
globalThis.DOMMatrixReadOnly ??= class {
  m22 = 1;
  constructor(transform?: string) {
    const scale = /scale\(([\d.]+)\)/.exec(transform ?? '')?.[1];
    if (scale) this.m22 = Number(scale);
  }
} as unknown as typeof DOMMatrixReadOnly;

// jsdom gives everything a size of 0, and React Flow draws only the tables that are on the screen,
// so the canvas gets one that is large enough for any test's tables
for (const side of ['offsetWidth', 'offsetHeight'] as const)
  Object.defineProperty(HTMLElement.prototype, side, {
    configurable: true,
    get(this: HTMLElement) {
      return this.classList.contains('react-flow__renderer') ? 10_000 : 0;
    },
  });

// jsdom lacks what Radix's Select needs to render and open
globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => undefined;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;

afterEach(cleanup);
