import { describe, it, expect } from 'vitest';
import { cleanLeadMagnetMetadata } from '@/lib/newsletter/lead-magnet';

describe('cleanLeadMagnetMetadata', () => {
  it('keeps the landing pitch and the button wording, trimmed', () => {
    expect(cleanLeadMagnetMetadata({ landingPitch: ' One.\n\nTwo. ', submitButton: '  Find more clients ' }))
      .toEqual({ landingPitch: 'One.\n\nTwo.', submitButton: 'Find more clients' });
  });

  it("keeps the landing page's own pitch", () => {
    expect(cleanLeadMagnetMetadata({ landingOnlyPitch: ' Only here. ' })).toEqual({ landingOnlyPitch: 'Only here.' });
  });

  it('keeps the image and its caption', () => {
    expect(cleanLeadMagnetMetadata({ image: ' https://www.livecorrectly.com/i/a.jpg ', imageCaption: ' Photo by Ana ' }))
      .toEqual({ image: 'https://www.livecorrectly.com/i/a.jpg', imageCaption: 'Photo by Ana' });
  });

  it('drops empty values, unknown keys and anything that is not a string', () => {
    expect(cleanLeadMagnetMetadata({ submitButton: '   ', other: 'x' })).toEqual({});
    expect(cleanLeadMagnetMetadata({ submitButton: 3 })).toEqual({});
  });

  it('is empty for anything that is not an object', () => {
    expect(cleanLeadMagnetMetadata(null)).toEqual({});
    expect(cleanLeadMagnetMetadata('x')).toEqual({});
    expect(cleanLeadMagnetMetadata(['x'])).toEqual({});
  });
});
