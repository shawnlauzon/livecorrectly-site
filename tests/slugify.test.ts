import { describe, it, expect } from 'vitest';
import { slugFromSubject, slugify } from '@/lib/newsletter/slugify';

describe('slugFromSubject', () => {
  it('makes a lowercase, hyphenated slug', () => {
    expect(slugFromSubject("Why you're exhausted (and what to do about it)")).toBe('why-youre-exhausted-and-what-to-do-about-it');
  });

  it('leaves out Liquid variables and tags, which differ per reader', () => {
    expect(slugFromSubject('{{ first_name }}, your year in review')).toBe('your-year-in-review');
    expect(slugFromSubject('{% if x %}Hi{% endif %} there')).toBe('hi-there');
  });

  it('drops punctuation and collapses hyphens', () => {
    expect(slugFromSubject('The #1 mistake — when discovering Human Design!')).toBe('the-1-mistake-when-discovering-human-design');
    expect(slugFromSubject('  ')).toBe('');
  });

  it('gives a slug a lead magnet address would accept', () => {
    expect(slugify('A -- B')).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});
