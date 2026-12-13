// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import LandingPage from '@/components/landing/landing-page';
import { LANDING, SECTION_HEADINGS, BACK_TO_FORM_LABEL } from '@/lib/landing/content';

vi.mock('@/components/chart-form', () => ({
  default: ({ page, id }: { page: string; id: string }) => <form id={id} data-page={page} />,
}));
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
// next/image needs Next's runtime; a plain <img> stands in for it here.
vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

function render(page: 'work' | 'design') {
  const div = document.createElement('div');
  div.innerHTML = renderToStaticMarkup(<LandingPage content={LANDING[page]} sendDay="Wednesday" />);
  return div;
}

describe('LandingPage', () => {
  it('puts the heading in the h1 and the form, for this page, in the opening', () => {
    const div = render('work');
    expect(div.querySelector('h1')!.textContent).toBe(LANDING.work.heading);
    const form = div.querySelector('form#signup')!;
    expect(form.getAttribute('data-page')).toBe('work');
  });

  it('runs the sections in order, ending with a link back to the form', () => {
    const text = render('design').textContent!;
    const order = [
      LANDING.design.heading,
      SECTION_HEADINGS.outcomes,
      LANDING.design.outcomes[0],
      SECTION_HEADINGS.how,
      'weekly letter on Wednesdays',
      SECTION_HEADINGS.about,
      LANDING.design.quote.text,
      SECTION_HEADINGS.faq,
      BACK_TO_FORM_LABEL,
    ].map((s) => text.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('links back to the form', () => {
    const link = Array.from(render('work').querySelectorAll('a')).find((a) => a.textContent === BACK_TO_FORM_LABEL)!;
    expect(link.getAttribute('href')).toBe('#signup');
  });

  it('shows Shawn’s photo and the quote’s attribution', () => {
    const div = render('design');
    expect(div.querySelector('img[src="/shawn-lauzon-headshot.jpg"]')).not.toBeNull();
    expect(div.textContent).toContain('Korynn, Creative Director');
  });

  it('keeps "Human Design" out of everything above the bio', () => {
    for (const page of ['work', 'design'] as const) {
      const text = render(page).textContent!;
      expect(text.slice(0, text.indexOf(SECTION_HEADINGS.about))).not.toMatch(/human design/i);
    }
  });
});
