import * as React from 'react';
import { Heading, Text } from 'react-email';
import { EmailLayout } from './components/email-layout';
import { EmailChartData } from '../lib/hd-chart/parse-for-email';
import {
  typeEngagement,
  waitingDetail,
  lookupByDMS,
  formatPrompt,
} from './content';
import { EmailMeLink } from './components/web-link';

export const subject = 'The advice that was never for you';
export const preview = "It's good advice. It's just not yours.";

interface Welcome2Props {
  firstName: string;
  chart: EmailChartData;
  /** Required for email; unused on the web. */
  unsubscribeUrl?: string;
  /** Render as a web page instead of an email (see EmailLayout). */
  web?: boolean;
}

/**
 * Welcome Email 2: "The advice that was never for you"
 *
 * Introduces the person's career type and strategy through a narrative
 * "the advice wasn't for you" frame. Blends what was previously split
 * across welcome1 (career type) and welcome2 (strategy).
 *
 * All conditionals use BG5 career types (chart.careerDesign), not HD types.
 */

const getArticle = (word: string): string => {
  const vowels = ['A', 'E', 'I', 'O', 'U'];
  return vowels.includes(word[0].toUpperCase()) ? 'an' : 'a';
};

export const Welcome2 = ({
  firstName,
  chart,
  unsubscribeUrl,
  web = false,
}: Welcome2Props) => {
  const engagement = lookupByDMS(
    typeEngagement,
    chart.careerDesign,
    chart.innerAuthority,
  );
  const detail = lookupByDMS(
    waitingDetail,
    chart.careerDesign,
    chart.innerAuthority,
  );

  return (
    <EmailLayout
      preview="It's good advice. It's just not yours."
      unsubscribeUrl={unsubscribeUrl}
      postscripts={[
        <>
          {formatPrompt(
            "followed someone's advice which works for them, but didn't work for you",
            chart,
          )}{' '}
          {web ? (
            <>
              <EmailMeLink /> and let me know.
            </>
          ) : (
            'Hit reply and let me know.'
          )}
        </>,
      ]}
      web={web}
    >
      <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
        {firstName},
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
        If you&apos;re anything like me, at some point somebody has given you
        some advice that didn&apos;t work out. Maybe they told you to put
        yourself out there and just share what you know. Or be more consistent.
        Or speak up more in meetings.
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
        The advice was working for them, so you tried it yourself. And perhaps
        it worked for awhile, but then something happened to bring you
        off-track. And you added it to the list of things that you couldn&apos;t
        do.
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
        Here&apos;s the thing about that advice: it&apos;s good&mdash;for the
        right person. In fact, the advice was perfect for the person who gave
        it. But it wasn&apos;t designed for you.
      </Text>

      {engagement}

      <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
        That&apos;s because your design is {getArticle(chart.careerDesign)}{' '}
        {chart.careerDesign}&mdash;in Human Design terms,{' '}
        {getArticle(chart.type)} {chart.type}. And your decision making strategy
        is to <strong>{chart.decisionMakingStrategy}</strong>.
      </Text>

      {chart.careerDesign !== 'Initiator' ? (
        <>
          <Heading
            as="h2"
            className="mt-[24px] mb-[8px] text-[20px] font-bold text-[#12262A]"
          >
            Waiting isn&apos;t what it sounds like
          </Heading>

          <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
            I have an idea how this lands. You&apos;ve spent years being told to
            go out and make things happen, and now here&apos;s a stranger
            telling you to stop and wait for the world to come to you.
          </Text>

          <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
            So let me be clear about what this isn&apos;t. It isn&apos;t sitting
            still. It isn&apos;t doing nothing. It is, rather, actively
            positioning yourself to receive.
          </Text>

          {detail}

          <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
            This is not to say you should <em>avoid</em> doing anything that you
            have energy for. If you have an authentic desire to do
            something&mdash;and it&apos;s not your mind pushing you out of a
            sense of anxiety&mdash;go ahead and do it!
          </Text>
        </>
      ) : (
        <>
          {/* Initiator: entirely custom section */}
          {detail}
        </>
      )}

      <Heading
        as="h2"
        className="mt-[24px] mb-[8px] text-[20px] font-bold text-[#12262A]"
      >
        It&apos;s all about your decision making strategy
      </Heading>

      <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
        Knowing how to use and trust your decision making strategy is the single
        most important thing you can learn. The shadow mentioned in the first
        email can be managed by following this strategy and making decisions
        that are correct for you. This is called{' '}
        <strong>Living Correctly</strong>.
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
        Living correctly is simple, but it takes practice. That&apos;s why I
        hold a free <em>Decisions You Can Trust</em>
        {/* Email: one text node after <em>, exactly as before web mode */}
        {web ? (
          <>
            {' online session every week. '}
            <EmailMeLink /> and ask about it, and I&apos;ll send you the link.
          </>
        ) : (
          " online session every week. Reply to this email and ask about it, and I'll send you the link."
        )}
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px] text-[#45585B]">
        {chart.innerAuthorityDescription.charAt(0).toUpperCase() +
          chart.innerAuthorityDescription.slice(1)}
        .
      </Text>
    </EmailLayout>
  );
};

// Preview props for React Email dev server
Welcome2.PreviewProps = {
  firstName: 'Shawn',
  chart: {
    type: 'Generator',
    isGenerator: true,
    isPureGenerator: true,
    isManifestingGenerator: false,
    isManifestor: false,
    isProjector: false,
    isReflector: false,
    careerDesign: 'Classic Builder',
    strategy: 'wait to respond before engaging',
    innerAuthority: 'Emotional',
    innerAuthorityDescription: 'wait for emotional clarity',
    innerAuthorityShortName: 'emotional clarity',
    signatureTheme: 'satisfaction',
    notSelfTheme: 'frustration',
    signatureThemeAdjective: 'satisfied',
    notSelfThemeAdjective: 'frustrated',
    decisionMakingStrategy:
      'wait to respond before engaging, and then wait for emotional clarity',
    isEmotionalAuthority: true,
    typeVideo: 'https://youtu.be/9PVgkBzpPqs',
    typeButtonGif:
      'https://www.livecorrectly.com/generator-button.gif',
    strategyVideo: 'https://youtu.be/_g3cx77EeLs',
    innerAuthorityVideo: 'https://youtu.be/e9g6q1pKJeo',
    signatureVideo: 'https://youtu.be/fHGRdJSyE34',
    topShadow: 'Willpower',
    shadows: ['Overcompensating'],
    topShadowName: 'Overcompensating',
    topShadowDescription: 'trying to prove yourself through willpower and commitments',
    topShadowVerb: 'overcompensate',
    qualityConscious: 4,
    qualityConsciousName: 'Influencer',
    qualityUnconscious: 6,
    qualityUnconsciousName: 'Leader',
    definedFunctions: [],
    undefinedFunctions: [],
    openFunctions: [],
    hasChannelBridge: false,
    bridgeDescriptions: [],
    cycles: null,
    birthTime: null,
  },
  unsubscribeUrl: 'https://www.livecorrectly.com/api/unsubscribe?token=test',
} satisfies Welcome2Props;

export default Welcome2;
