// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { headingFontSize } from '@/lib/og-image';

const box = { width: 596, height: 341, max: 64 };

describe("a link preview's heading size", () => {
  it('is the largest size for a short heading', () => {
    expect(headingFontSize('The Correct* Guide to Attracting Clients', box)).toBe(64);
  });

  it('is smaller for a longer heading, so it stays clear of the wordmark', () => {
    const paragraph = "You've read all the books, listened to the podcasts. But with conflicting advice, what works for you?";
    const size = headingFontSize(paragraph, box);
    expect(size).toBeLessThan(64);
    // lines of about half an em a character, 1.08em high, fit the height
    expect(Math.ceil((paragraph.length * 0.5 * size) / box.width) * 1.08 * size).toBeLessThanOrEqual(box.height);
  });

  it('leaves room for a smaller subheading', () => {
    const lead = "You've read all the books, listened to the podcasts.";
    const rest = 'But with conflicting advice, what works for you?';
    const uncapped = { ...box, max: 200 };
    expect(headingFontSize(lead, uncapped, rest)).toBeLessThan(headingFontSize(lead, uncapped));
    expect(headingFontSize(lead, uncapped, rest)).toBeGreaterThan(headingFontSize(`${lead} ${rest}`, uncapped));
  });

  it('never goes below a readable size', () => {
    expect(headingFontSize('word '.repeat(200), box)).toBe(28);
  });
});
