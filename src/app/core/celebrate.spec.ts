import { afterEach, describe, expect, it, vi } from 'vitest';
import { celebrate, isWin } from './celebrate';

describe('isWin', () => {
  it('celebrates moving into Offer or Accepted, once', () => {
    expect(isWin('Offer', 'Final Round')).toBe(true);
    expect(isWin('Accepted', 'Offer')).toBe(true);
    expect(isWin('Offer', 'Offer')).toBe(false);
    expect(isWin('Rejected', 'Final Round')).toBe(false);
  });
});

describe('celebrate', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.querySelectorAll('.confetti').forEach((n) => n.remove());
  });

  it('adds a confetti layer and cleans it up', () => {
    vi.useFakeTimers();
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
    celebrate({ x: 100, y: 100 });
    const layer = document.querySelector('.confetti');
    expect(layer?.children.length).toBe(48);
    vi.advanceTimersByTime(1500);
    expect(document.querySelector('.confetti')).toBeNull();
  });

  it('does nothing when reduced motion is on', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as never;
    celebrate();
    expect(document.querySelector('.confetti')).toBeNull();
  });
});
