import * as React from 'react';
import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Hr,
  Text,
  Link,
  Tailwind,
} from 'react-email';
import { Signature } from './signature';
import { EMAIL_BODY_FONT } from '../../lib/email/fonts';

interface EmailLayoutProps {
  preview: string;
  /** Required for email; unused on the web. */
  unsubscribeUrl?: string;
  children: React.ReactNode;
  postscripts?: React.ReactNode[];
  /**
   * Render for a web page (/newsletter/welcome/<n>) instead of an inbox: just
   * the body, signature and postscripts, without the document, preview text,
   * outer container or the address/unsubscribe footer.
   */
  web?: boolean;
}

/**
 * Generate postscript prefix: P.S., P.P.S., P.P.P.S., etc.
 */
function getPostscriptPrefix(index: number): string {
  if (index === 0) return 'P.S.';
  return 'P.' + 'P.'.repeat(index) + 'S.';
}

/**
 * Shared wrapper for all welcome emails.
 * Provides consistent structure: container, children slot, signature,
 * divider, and footer with physical address + unsubscribe link.
 *
 * No header graphic: the welcome series comes from Live Correctly, not the
 * Permission Slip newsletter, so it carries none of the newsletter's branding.
 */
export function EmailLayout({
  preview,
  unsubscribeUrl,
  children,
  postscripts = [],
  web = false,
}: EmailLayoutProps) {
  const postscriptBlocks = postscripts.map((content, index) => (
    <Text
      key={index}
      className="mt-[24px] mb-[16px] text-[16px] italic leading-[24px] text-[#45585B]"
    >
      {getPostscriptPrefix(index)} {content}
    </Text>
  ));

  if (web) {
    return (
      <Tailwind>
        <div>
          {children}
          <Signature />
          {postscriptBlocks}
        </div>
      </Tailwind>
    );
  }

  return (
    <Tailwind>
      <Html lang="en">
        <Head />
        <Preview>{preview}</Preview>
        <Body className="bg-[#FAF8F4]" style={{ fontFamily: EMAIL_BODY_FONT }}>
          <Container className="mx-auto max-w-[660px] bg-white px-[24px] py-[32px]">
            {children}

            <Signature />

            {postscriptBlocks}

            <Hr className="my-[24px] border-[#C9C2B4]" />

            <Section>
              <Text className="m-0 text-[12px] leading-[18px] text-[#45585B]">
                Live Correctly
                <br />
                5305 Indio Drive, Austin, TX 78745
              </Text>
              <Text className="mt-[8px] text-[12px] leading-[18px] text-[#45585B]">
                <Link
                  href={unsubscribeUrl}
                  className="text-[#45585B] underline"
                >
                  Unsubscribe
                </Link>
              </Text>
            </Section>
          </Container>
        </Body>
      </Html>
    </Tailwind>
  );
}
