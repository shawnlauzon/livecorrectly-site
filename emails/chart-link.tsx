import * as React from 'react';
import { Html, Head, Preview, Body, Container, Tailwind, Text, Section, Button, Link } from 'react-email';
import { EMAIL_BODY_FONT } from '../lib/email/fonts';

export const subject = 'Your Live Correctly link';
export const preview = 'Your chart and your personalized newsletter.';

/** Subject line; with a lead magnet it names it. */
export function subjectFor(leadMagnet?: { title: string }): string {
  // NEW COPY
  return leadMagnet ? `Your link: ${leadMagnet.title}` : subject;
}

interface ChartLinkProps {
  firstName: string;
  /** Personalized newsletter link (sets the remember-me cookie on arrival) */
  newsletterUrl: string;
  chartUrl: string;
  /** When set, its button comes first and the copy is about it */
  leadMagnet?: { title: string; url: string };
}

/**
 * Sent on request ("Already have a chart? Email me my link") so a returning
 * subscriber on a new device can get back to their personalized pages.
 *
 * Transactional, so it skips EmailLayout: no header graphic, signature,
 * address footer, or unsubscribe link — just a plain white note.
 */
export const ChartLink = ({
  firstName,
  newsletterUrl,
  chartUrl,
  leadMagnet,
}: ChartLinkProps) => (
  <Tailwind>
    <Html lang="en">
      <Head />
      <Preview>
        {/* NEW COPY (lead-magnet preview) */}
        {leadMagnet ? `Your link to ${leadMagnet.title}.` : preview}
      </Preview>
      <Body className="bg-white" style={{ fontFamily: EMAIL_BODY_FONT }}>
        <Container className="mx-auto max-w-[660px] px-[24px] py-[32px]">
          <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
            {firstName},
          </Text>

          {leadMagnet ? (
            <>
              {/* NEW COPY (lead-magnet intro and button) */}
              <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
                Here&apos;s your link to {leadMagnet.title}. Open it on this device and it
                will be personalized to your design.
              </Text>

              <Section className="mb-[24px] text-center">
                <Button
                  href={leadMagnet.url}
                  className="rounded-[8px] bg-[#0F6F65] px-[24px] py-[12px] text-[16px] font-semibold text-white"
                >
                  {`Open ${leadMagnet.title} →`}
                </Button>
              </Section>

              <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
                The newsletter, personalized for you:{' '}
                <Link href={newsletterUrl} className="text-[#0F6F65] underline">
                  read it here
                </Link>
                .
              </Text>
            </>
          ) : (
            <>
              <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
                Here&apos;s your link. Open it on this device and the newsletter will be
                personalized to your design from now on.
              </Text>

              <Section className="mb-[24px] text-center">
                <Button
                  href={newsletterUrl}
                  className="rounded-[8px] bg-[#0F6F65] px-[24px] py-[12px] text-[16px] font-semibold text-white"
                >
                  Read it personalized for you →
                </Button>
              </Section>
            </>
          )}

          <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
            Your full chart is here too:{' '}
            <Link href={chartUrl} className="text-[#0F6F65] underline">
              see how you&apos;re designed
            </Link>
            .
          </Text>

          <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
            If you didn&apos;t ask for this, you can ignore it.
          </Text>
        </Container>
      </Body>
    </Html>
  </Tailwind>
);

ChartLink.PreviewProps = {
  firstName: 'Shawn',
  newsletterUrl: 'https://www.livecorrectly.com/newsletter?s=00000000-0000-0000-0000-000000000000',
  chartUrl: 'https://www.livecorrectly.com/see-your-design/00000000-0000-0000-0000-000000000000',
} satisfies ChartLinkProps;

export default ChartLink;
