import { describe, it, expect } from 'vitest';
import {
  cleanUtmValue,
  attributionFromSearch,
  signupFieldsFromBody,
  isLandingPage,
} from '@/lib/attribution';

describe('cleanUtmValue', () => {
  it('trims and lowercases', () => {
    expect(cleanUtmValue(' LinkedIn ')).toBe('linkedin');
  });
  it('drops values with spaces or markup', () => {
    expect(cleanUtmValue('a b')).toBeNull();
    expect(cleanUtmValue('<script>')).toBeNull();
  });
  it('keeps 100 characters and drops 101', () => {
    expect(cleanUtmValue('x'.repeat(100))).toBe('x'.repeat(100));
    expect(cleanUtmValue('x'.repeat(101))).toBeNull();
  });
  it('drops non-strings and empty strings', () => {
    expect(cleanUtmValue(42)).toBeNull();
    expect(cleanUtmValue('')).toBeNull();
  });
});

describe('attributionFromSearch', () => {
  it('reads ?src= as utm_source', () => {
    expect(attributionFromSearch('?src=Instagram')).toEqual({
      utm_source: 'instagram',
      utm_medium: null,
      utm_campaign: null,
    });
  });
  it('prefers utm_source over src', () => {
    expect(attributionFromSearch('?utm_source=linkedin&src=instagram').utm_source).toBe('linkedin');
  });
  it('falls back to src when utm_source is empty', () => {
    expect(attributionFromSearch('?utm_source=&src=instagram').utm_source).toBe('instagram');
  });
  it('defaults to direct', () => {
    expect(attributionFromSearch('').utm_source).toBe('direct');
    expect(attributionFromSearch('?src=%20').utm_source).toBe('direct');
  });
  it('keeps medium and campaign', () => {
    expect(attributionFromSearch('?utm_source=ig&utm_medium=social&utm_campaign=spring_2027')).toEqual({
      utm_source: 'ig',
      utm_medium: 'social',
      utm_campaign: 'spring_2027',
    });
  });
});

describe('signupFieldsFromBody', () => {
  it('is null without a valid page', () => {
    expect(signupFieldsFromBody(undefined)).toBeNull();
    expect(signupFieldsFromBody({ page: 'Home' })).toBeNull();
    expect(signupFieldsFromBody({ page: 42 })).toBeNull();
  });
  it('accepts a lead magnet slug as the page', () => {
    expect(signupFieldsFromBody({ page: 'attract-clients' })?.page).toBe('attract-clients');
  });
  it('rejects a page that is not a slug', () => {
    expect(signupFieldsFromBody({ page: 'Get Clients' })).toBeNull();
    expect(signupFieldsFromBody({ page: 'get--clients' })).toBeNull();
    expect(signupFieldsFromBody({ page: '-get' })).toBeNull();
    expect(signupFieldsFromBody({ page: '' })).toBeNull();
  });
  it('re-cleans values and only accepts a literal true for austin_local', () => {
    expect(
      signupFieldsFromBody({ page: 'work', utm_source: '<script>', austin_local: 'yes' }),
    ).toEqual({
      page: 'work',
      utm_source: 'direct',
      utm_medium: null,
      utm_campaign: null,
      austin_local: false,
    });
  });
  it('keeps clean values', () => {
    expect(
      signupFieldsFromBody({ page: 'design', utm_source: 'LinkedIn', utm_medium: 'social', austin_local: true }),
    ).toEqual({
      page: 'design',
      utm_source: 'linkedin',
      utm_medium: 'social',
      utm_campaign: null,
      austin_local: true,
    });
  });
});

describe('isLandingPage', () => {
  it('accepts work and design only', () => {
    expect(isLandingPage('work')).toBe(true);
    expect(isLandingPage('design')).toBe(true);
    expect(isLandingPage('Work')).toBe(false);
  });
});
