import { describe, expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({ default: { Scenes: { Events: {
  ADDED_TO_SCENE: 'added', SHUTDOWN: 'shutdown',
} } } }));
import { setupUICamera } from './uiCamera';

describe('UI camera containers', () => {
  it('routes a cinematic container to UI and leaves its nested prompt visible there', () => {
    let onAdded: (obj: unknown) => void = () => {};
    const main = { width: 1280, height: 720, ignore: vi.fn() };
    const ui = { setZoom: () => ui, setScroll: () => ui, ignore: vi.fn() };
    const scene = {
      cameras: { main, getCamera: () => null, add: () => ui },
      children: { list: [] },
      events: { on: (_event: string, fn: typeof onAdded) => { onAdded = fn; }, once: vi.fn() },
      time: { delayedCall: (_delay: number, fn: () => void) => fn() },
    };
    setupUICamera(scene as never);
    const container = { depth: 9500, scrollFactorX: 0 };
    const prompt = { depth: 0, scrollFactorX: 0, parentContainer: container, cameraFilter: 2 };
    onAdded(container);
    onAdded(prompt);
    expect(main.ignore.mock.calls[0][0]).toBe(container);
    expect(ui.ignore).not.toHaveBeenCalled();
    expect(prompt.cameraFilter).toBe(0);
  });
});
