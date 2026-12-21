import * as React from 'react';
import { Link, Text } from 'react-email';
import { EmailLayout } from './components/email-layout';
import { EmailChartData } from '../lib/hd-chart/parse-for-email';
import { formatOftenPrompt } from './content';
import { EMAIL_COLORS } from '../lib/email/colors';
import { STARTER } from '../lib/offers';

export const subject = 'Are you in the flow?';
export const preview = 'A test you can run in ten seconds.';

interface Welcome3Props {
  firstName: string;
  chart: EmailChartData;
  unsubscribeUrl: string;
  /** Buy link for the personalized guide; the offer is left out when unset. */
  guideUrl?: string;
}

/**
 * Welcome Email 3: Signpost email (signature / not-self as daily check-in)
 */
export const Welcome3 = ({
  firstName,
  chart,
  unsubscribeUrl,
  guideUrl,
}: Welcome3Props) => {
  return (
    <EmailLayout
      preview="A test you can run in ten seconds."
      unsubscribeUrl={unsubscribeUrl}
      postscripts={[
        <>
          {formatOftenPrompt(`feel ${chart.notSelfThemeAdjective}`, chart)} Hit
          reply and let me know.
        </>,
        ...(guideUrl
          ? [
              <>
                Want all of this written out for your design? The personalized
                guide is about 30 pages on how you make decisions, how you work
                best, and what wears you out. It&apos;s ${STARTER.price}.{' '}
                <Link href={guideUrl} style={{ color: EMAIL_COLORS.action, textDecoration: 'underline' }}>
                  Get your guide
                </Link>
                .
              </>,
            ]
          : []),
      ]}
    >
      <Text className="mb-[16px] text-[16px] leading-[24px]">
        Hey {firstName},
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px]">
        Short one today.
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px]">
        Yesterday was a lot of information. Today I want to share something you
        can use immediately: a simple way to get a sense of how things are
        going. I use it all the time to see if I&apos;m in the flow.
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px]">
        Look back at yesterday. Were you mostly {chart.notSelfThemeAdjective},
        or mostly {chart.signatureThemeAdjective}?
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px]">
        Those two feelings are your signposts. One means you&apos;re working
        against how you&apos;re built. The other means you&apos;re working with
        it. The more you&apos;re feeling {chart.signatureThemeAdjective}, the
        more you&apos;re in the flow.
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px]">
        This might feel like a weird way of tracking things. Most advice tracks
        things like <em>tasks achieved</em>
        or <em>dollars earned</em>. And yes, they&apos;re better than nothing.
        But look back and consider days that you achieved some of this, but all
        day you felt {chart.notSelfThemeAdjective}&mdash;is this a life of flow?
        Could you do that every day?
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px]">
        Now think back to a day where you didn&apos;t earn any money, you
        weren&apos;t on vacation, but still you felt incredibly{' '}
        {chart.signatureThemeAdjective}. If every day was like that,
        wouldn&apos;t you have the life that you wanted?
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px]">
        It&apos;s important that you don&apos;t try to <em>avoid</em>{' '}
        {chart.notSelfTheme}. Instead, simply recognize when you&apos;re feeling
        it, and if you do, PAUSE. Think back to when you decided to do whatever
        you&apos;re doing. Did you follow your decision making strategy? Or did
        your mind tell you that you <em>should</em> do something without
        listening to your body? Probably it was your mind. And so now try again,
        but this time {chart.innerAuthorityDescription}.
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px]">
        Every day, look for what brings you {chart.signatureTheme}. You&apos;re
        designed for it.
      </Text>

      <Text className="mb-[16px] text-[16px] leading-[24px]">&mdash;Shawn</Text>
    </EmailLayout>
  );
};

Welcome3.PreviewProps = {
  firstName: 'Shawn',
  chart: {
    type: 'Generator',
    isGenerator: true,
    isPureGenerator: true,
    isManifestingGenerator: false,
    isManifestor: false,
    isProjector: false,
    isReflector: false,
    careerDesign: '🔥 Classic Builder',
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
    typeButtonGif: 'https://www.livecorrectly.com/generator-button.gif',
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
    strengths: [],
    consciousStrengths: [],
    unconsciousStrengths: [],
    throatConnections: [],
    consciousThroatConnections: [],
    unconsciousThroatConnections: [],
    motorsToThroat: [],
    strengthThemes: [],
    throatVoices: [],
    consciousMercuryTrait: null,
    consciousMercuryGate: '',
    qualityWord: '',
    circuitWord: '',
    voiceWord: 'jazz',
    styleWord: '',
    strongestCircuit: 'None',
    circuits: [],
    otherCircuits: [],
    consciousMercuryCircuit: '',
    topShadows: [],
    missingPiece: '',
    missingPieceSplit: '',
    strengthNames: '',
    definitionType: '',
  },
  unsubscribeUrl: 'https://www.livecorrectly.com/api/unsubscribe?token=test',
} satisfies Welcome3Props;

export default Welcome3;
