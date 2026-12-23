import { describe, expect, it, vi } from 'vitest';
import { VISUAL_REVAMP_KEYS } from '../config/assets';
import { DialogueBox, getPortraitKeyForSpeaker } from './DialogueBox';

const stub = (extra: Record<string, unknown> = {}) => {
  const obj: Record<string, unknown> = { visible: false, ...extra };
  const proxy = new Proxy(obj, {
    get(target, prop) {
      if (prop in target) return target[prop as string];
      return () => proxy;
    },
  });
  return proxy;
};

const trackingGraphics = (graphicsCalls: string[]) => {
  const obj: Record<string, unknown> = {};
  const proxy = new Proxy(obj, {
    get(target, prop) {
      if (prop in target) return target[prop as string];
      const name = String(prop);
      const fn = () => {
        graphicsCalls.push(name);
        return proxy;
      };
      target[name] = fn;
      return fn;
    },
  });
  return proxy;
};

describe('DialogueBox', () => {
  it('draws a primitive panel and a portrait frame', () => {
    const imageCalls: Array<{ x: number; y: number; key: string }> = [];
    const graphicsCalls: string[] = [];

    const scene = {
      cameras: { main: { width: 1280, height: 720 } },
      add: {
        container: () => stub({ add: () => undefined, destroy: () => undefined }),
        image: (x: number, y: number, key: string) => {
          imageCalls.push({ x, y, key });
          return stub();
        },
        graphics: () => trackingGraphics(graphicsCalls),
        text: () => stub({ setVisible: () => undefined }),
      },
      tweens: { add: () => undefined },
    };

    new DialogueBox(scene as never);

    expect(imageCalls.some((call) => call.key === 'prologue-ui-portrait_active')).toBe(true);
    // drawPanel renders the body fill AND a frame border entirely from
    // fillRects (the border is four fillRect edges, not a strokeRect) so every
    // edge lands on exact pixels. A framed panel therefore emits multiple
    // fillRect calls (1 body + 4 frame edges), never a strokeRect.
    expect(graphicsCalls).toContain('fillRect');
    expect(graphicsCalls).not.toContain('strokeRect');
    expect(graphicsCalls.filter((call) => call === 'fillRect').length).toBeGreaterThanOrEqual(5);
  });

  it('does not start a typewriter timer for empty body text', () => {
    const addEvent = vi.fn();
    const scene = {
      cameras: { main: { width: 1280, height: 720 } },
      add: {
        container: () => stub({ add: () => undefined, destroy: () => undefined }),
        image: () => stub(),
        graphics: () => trackingGraphics([]),
        text: () => stub({ setVisible: () => undefined }),
      },
      tweens: { add: () => undefined },
      time: { addEvent },
    };

    const box = new DialogueBox(scene as never);
    box.show('Guide', '', vi.fn());

    expect(addEvent).not.toHaveBeenCalled();
  });

  it('resolves speaker portraits including the River Guide alias and all NameItBeat keepers', () => {
    expect(getPortraitKeyForSpeaker('Village Elder')).toBe(VISUAL_REVAMP_KEYS.PORTRAIT_VILLAGE_ELDER);
    expect(getPortraitKeyForSpeaker('River Guide')).toBe(VISUAL_REVAMP_KEYS.PORTRAIT_VILLAGE_ELDER);
    expect(getPortraitKeyForSpeaker('Rune Keeper')).toBe(VISUAL_REVAMP_KEYS.PORTRAIT_RUNE_KEEPER);
    expect(getPortraitKeyForSpeaker('Console Keeper')).toBe(VISUAL_REVAMP_KEYS.PORTRAIT_CONSOLE_KEEPER);
    expect(getPortraitKeyForSpeaker('Sorting Farmer')).toBe(VISUAL_REVAMP_KEYS.PORTRAIT_SORTING_FARMER);
    expect(getPortraitKeyForSpeaker('Mirror Walker')).toBe(VISUAL_REVAMP_KEYS.PORTRAIT_MIRROR_WALKER);
    expect(getPortraitKeyForSpeaker('Glitch')).toBe(VISUAL_REVAMP_KEYS.PORTRAIT_GLITCH);
    expect(getPortraitKeyForSpeaker('Narrator')).toBeNull();
  });

  it('applies loaded portrait textures with 96x96 sizing and hides unloaded or unknown ones', () => {
    const setTexture = vi.fn();
    const setDisplaySize = vi.fn();
    const setVisible = vi.fn();
    let frameObj: Record<string, unknown> | null = null;
    const loadedKeys = new Set<string>([
      VISUAL_REVAMP_KEYS.PORTRAIT_VILLAGE_ELDER,
      VISUAL_REVAMP_KEYS.PORTRAIT_MIRROR_WALKER,
    ]);

    const scene = {
      cameras: { main: { width: 1280, height: 720 } },
      textures: { exists: (key: string) => loadedKeys.has(key) },
      add: {
        container: () => stub({ add: () => undefined, destroy: () => undefined }),
        image: () => {
          frameObj = stub({
            setTexture: (key: string) => {
              setTexture(key);
              return frameObj;
            },
            setDisplaySize: (w: number, h: number) => {
              setDisplaySize(w, h);
              return frameObj;
            },
            setVisible: (visible: boolean) => {
              setVisible(visible);
              return frameObj;
            },
          });
          return frameObj;
        },
        graphics: () => trackingGraphics([]),
        text: () => stub({ setVisible: () => undefined }),
      },
      tweens: { add: () => undefined },
      time: { addEvent: vi.fn() },
    };

    const box = new DialogueBox(scene as never);
    setDisplaySize.mockClear();

    box.show('River Guide', '', vi.fn());
    expect(setTexture).toHaveBeenCalledWith(VISUAL_REVAMP_KEYS.PORTRAIT_VILLAGE_ELDER);
    expect(setDisplaySize).toHaveBeenCalledWith(96, 96);
    expect(setVisible).toHaveBeenLastCalledWith(true);

    box.show('Mirror Walker', '', vi.fn());
    expect(setTexture).toHaveBeenLastCalledWith(VISUAL_REVAMP_KEYS.PORTRAIT_MIRROR_WALKER);
    expect(setVisible).toHaveBeenLastCalledWith(true);

    box.show('Rune Keeper', '', vi.fn());
    expect(setVisible).toHaveBeenLastCalledWith(false);

    box.show('Narrator', '', vi.fn());
    expect(setVisible).toHaveBeenLastCalledWith(false);
  });
});
