import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Geom: { Rectangle: class { static Contains = () => true; } } },
}));

import { createChoiceButton } from './ChoiceButton';

function makeButton() {
  const listeners = new Map<string, () => void>();
  // Chainable scene objects without a DOM/canvas dependency.
  const chainable = () => {
    const state = { alpha: 1 };
    const proxy = new Proxy(state, { get(target, key): unknown {
      if (key === 'alpha') return target.alpha;
      if (key === 'setAlpha') return (alpha: number) => { target.alpha = alpha; return proxy; };
      if (key === 'on') return (event: string, fn: () => void) => { listeners.set(event, fn); return proxy; };
      return () => proxy;
    } });
    return proxy as typeof state & { setAlpha(alpha: number): unknown };
  };
  const container = chainable();
  const killTweensOf = vi.fn();
  const button = createChoiceButton({
    add: { container: () => container, rectangle: chainable, text: chainable },
    tweens: { add: vi.fn(), killTweensOf },
  } as never, 256, 640, 0, 'First choice', { strokeColor: 0x346856, onChoose: vi.fn() });
  button.reveal(160);
  return { button, container, listeners, killTweensOf };
}

describe('ChoiceButton reveal and focus race', () => {
  it.each([0, 0.05, 0.5])('finishes visibility when focus interrupts reveal at alpha %s', (alpha) => {
    const { container, listeners, killTweensOf } = makeButton();
    container.setAlpha(alpha);
    listeners.get('pointerover')!(); // PuzzleCursor uses the same event as pointer hover.
    expect(killTweensOf.mock.calls[0][0]).toBe(container);
    expect(container.alpha).toBe(1);
    listeners.get('pointerout')!();
    expect(container.alpha).toBe(1);
  });

  it('preserves the disabled button alpha when focus arrives', () => {
    const { button, container, listeners, killTweensOf } = makeButton();
    button.disable();
    listeners.get('pointerover')!();
    expect(container.alpha).toBe(0.55);
    expect(killTweensOf).not.toHaveBeenCalled();
  });
});
