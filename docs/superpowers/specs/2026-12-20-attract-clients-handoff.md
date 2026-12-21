# "How you're designed to attract clients": the handoff's rules and words

Reference for `2026-12-20-attract-clients-design.md`. This is the code-only version from Shawn's handoff prompt (December 20, 2026). It type-checks and lints against this repo at commit 32cfa6a, and gives the expected titles for `tests/fixtures/shawns-chart.json` and `sevilla-chart.json`.

- **The words** (`content.ts` below) are Shawn's copy, except lines marked `NEW COPY`. They move into the lead magnet's Liquid body. Don't reword them.
- **The rules** (`index.ts` below) move into `lib/hd-chart/client-facts.ts` as editor fields, with the design doc's *Corrections* applied (split hot spots follow the engine).

This file is Markdown on purpose: `tsconfig.json` includes every `.ts` file, and this code must not be built.

## The same rules in plain words (from the handoff)

**Title:** `[quality word] [circuit word] [career type], [voice]-style [style]`

- **Quality word**, from the profile's two lines, checked in this order: a 4 is Trusted, a 5 is Public, a 6 is Wise, and otherwise (1/3) Expert. So 4/6 is Trusted and 3/6 is Wise.
- **Circuit word**, from the strongest circuit: Logical → Teaching, Experiential → Storytelling, Empowerment → Alchemical, Support → Tribal. Rebel only when the person's only circuit is Self-Empowerment. Evaluators have no channels, so they have no circuit word.
- **Career type:** Classic and Express Builder are both "Builder". An Evaluator's title says "Facilitator". That is only a title word: the Career Type is always called Evaluator.
- **Voice:** `rock` when the Throat (Communication & Action) is defined, `jazz` when it's undefined or open.
- **Style**, from the circuit of the conscious (personality) Mercury gate: Logical → explainer, Experiential → storyteller, Support → supporter, Empowerment → cheerleader. Gates 10, 20, 34 and 57 are cheerleader, or rebel if the person has a Self-Empowerment channel.
- Leave the style off when it repeats the circuit word ("Trusted Storytelling Advisor, rock-style"). The same goes for Rebel/rebel.
- Nothing after the comma is capitalized.

**Strongest circuit:** the highest *share* of its possible channels (Logical 7, Experiential 7, Support 7, Empowerment 11), not the most channels. Self-Empowerment (34-57, 10-57, 10-20, 20-34) never counts toward it. Ties are settled in this order:

1. the circuit that defines the Throat wins, even if it isn't one of those tied (then the best share among Throat-defining circuits)
2. more channels where both gates are conscious
3. the highest share of the circuit's possible gates, counting only gates in defined centers (Logical 14, Experiential 14, Support 14, Empowerment 22)
4. Support loses

**Hot spots:** the first two from `getShadows()`. (The design doc corrects the handoff's split rule: every split the engine lists counts, with its variant.)

**Age** (for a 6 in the profile): whole years on the day, from `birth_input.date` ("YYYY-MM-DD"): under 30, 30 to 49, 50 and over.

| Section | Who | Bullets |
|---|---|---|
| Finding people | everyone | one from the quality word. A Trusted Initiator gets a different version |
| | Evaluator | "Find the right place first" goes before it. "Let people introduce you" and "Try a lot of things" go at the end |
| | Advisor | "Use what you've mastered" (not for Expert), and "Share when you want to" at the end |
| | Builder, Advisor | one for each of their circuits, strongest first |
| | Initiator | one, for the strongest circuit only, then "Try different ways to reach people" |
| | 2/4, 2/5 | "Notice what people come to you for" |
| | a 3 in the profile, except 1/3 | "Try things before they're perfect" |
| Talking with them | everyone | one from the voice, one from the style |
| | Advisor, Evaluator | one each from the career type |
| | Touchy & nervous (top hot spot) | "Share what you really think" |
| Turning them into clients | everyone except Initiators | "Let them know you're available", first |
| | Advisor | "Wait to be invited" |
| | everyone | one from the decision-making strategy |
| | Initiator | "Then inform people" and "Then invite the ones you want", in that order, after the decision one |
| | 5/1, 5/2, 6/2, 6/3 | "Be choosy" |
| | Builder, Advisor | with Support: "Make the exchange clear". With Logical or Experiential and no Support: "Know where free ends". Never both |
| | Overcompensating (top hot spot) | "Don't try to prove yourself" |
| Keeping it going | Classic, Express, Initiator | one each from the career type |
| | a 6 in the profile | one by age |
| | the other top hot spots | one each. "Trying to be the star" has none ("Play behind the beat" covers it) |
| | everyone | money, "You can do anything you want", "Notice how it feels", always last and in that order |
| Closing line | anyone with a Self-Empowerment channel | "And whatever you do, be 100% yourself while you're doing it." |

The opening paragraph has one sentence each for the quality word, the strongest circuit (not for Initiators or Evaluators) and the career type, then one sentence made of two halves: voice and style.

Expected titles (checked against real subscribers on December 20, 2026; names are kept off the repo): one person each for "Public Tribal Builder, jazz-style storyteller", "Public Storytelling Builder, rock-style explainer", "Trusted Teaching Advisor, rock-style explainer", "Trusted Alchemical Initiator, rock-style storyteller", "Public Storytelling Initiator, rock-style", "Trusted Facilitator, jazz-style cheerleader", "Wise Alchemical Builder, rock-style cheerleader", "Expert Tribal Advisor, jazz-style supporter", "Trusted Teaching Initiator, rock-style cheerleader" (settled by tie-break 3) and "Public Storytelling Builder, jazz-style cheerleader" (settled by tie-break 4).

## Sign-up text (from the handoff)

- **Above the form** (`NEW COPY`): "Some people get clients by meeting strangers. Some get them through friends, and some do best when they wait to be asked. See how you’re designed to do it. All I need is when and where you were born."
- **After they sign up:** "Check your inbox, {{ first_name }}. I’ve sent you the link to your page. If you don’t see it in a few minutes, look in your spam or Promotions folder."
- **Email subject:** "How you’re designed to attract clients"
- **Email body:** "Hi {{ first_name }}, / You’re a {{ title }}. Here’s what that means, and how you’re designed to attract clients: / [See your page] / You don’t need to do everything on it. Pick one thing that sounds good to you and try it for a couple of weeks. Then notice how it feels. / Which one are you going to try? Reply and let me know. I always respond personally. / With love, / Shawn". Titles starting with "Expert" take "You’re an".

## `content.ts` (the words)

```ts
export const PAGE_TITLE = 'How you’re designed to attract clients';

export const SECTION_HEADINGS = {
  finding: 'Finding people',
  talking: 'Talking with them',
  turning: 'Turning them into clients',
  keeping: 'Keeping it going',
  basis: 'What this is based on',
} as const;

export interface Bullet {
  title: string;
  text: string;
}

/** Opening paragraph, one sentence (or half sentence) per thing it's based on. */
export const TOP = {
  firstWord: {
    Trusted: 'Your clients come through people who already know you.',
    Public: 'New people are drawn to you, and they’ll often see you as having the answer before you’ve said much.',
    Wise: 'People trust you because you can see the whole picture when they’re stuck in the middle of it.',
    Expert: 'People come to you for what you’ve mastered.',
  },
  trustedInitiator: 'The people you’re looking for already know you, or they know someone who does.',
  /** Not shown to Initiators or Evaluators. */
  circuit: {
    Logical: 'What they come for is that you know what works.',
    Experiential: 'What keeps them interested is what you’ve lived through.',
    Empowerment: 'Being around you can change things for them.',
    Support: 'The ones who stay become your chosen family: you’re there for them, and they’re there for you.',
    SelfEmpowerment: 'What they notice is that you live your own way.', // NEW COPY: nobody has this yet
  },
  type: {
    Builder: 'You have a ton of energy for whatever your gut says yes to.',
    Advisor: 'You see other people really clearly, and the right ones will see that in you.',
    Initiator: 'You don’t need to wait for anyone. You can start something and bring people into it.',
    Evaluator: 'You pick up on how a whole group is doing, often before anyone in it does.',
  },
  voice: { rock: 'When you talk, people notice,', jazz: 'You’re a good listener,' },
  style: {
    rock: {
      explainer: 'and they come away understanding something new.',
      storyteller: 'and your stories attract them.',
      supporter: 'and they can tell that you care about them.',
      cheerleader: 'and they come away feeling more like themselves.',
      rebel: 'and they can tell that you mean it.', // NEW COPY
    },
    jazz: {
      explainer: 'and people come away understanding something new.',
      storyteller: 'and your stories attract people.',
      supporter: 'and people can tell that you care about them.',
      cheerleader: 'and people come away feeling more like themselves.',
      rebel: 'and people can tell that you mean what you say.', // NEW COPY
    },
  },
} as const;

export const FINDING = {
  public: { title: 'Get around new people.', text: 'Go to things where you don’t know anyone yet.' },
  trusted: { title: 'Spend time with people you already know.', text: 'Your next client will probably come from one of them, and not from social media.' },
  trustedInitiator: { title: 'Start with people you already know.', text: 'Reach out to them first, and ask them to bring someone.' },
  wise: { title: 'Tell people what you see.', text: 'You notice things they can’t see from where they are, and that’s what attracts them to you.' },
  expert: { title: 'Learn until it feels solid.', text: 'Then try it out with people. Some of it won’t work, and that’s how you find out what does.' },
  natural: { title: 'Notice what people come to you for.', text: 'You have natural talents that you might not see yourself.' },
  pioneer: { title: 'Try things before they’re perfect.', text: 'Some of it won’t work, and that’s how you find out what does.' },
  advisorMastery: { title: 'Use what you’ve mastered.', text: 'You’re designed to master a system, and you might have already done that. It’s what people will recognize you for.' },
  advisorShare: { title: 'Share when you want to.', text: 'Do it because you enjoy it, and not so that someone will notice you.' },
  initiatorWays: { title: 'Try different ways to reach people.', text: 'Some will answer a post or an email, and some only come if you ask them personally.' },
  evaluatorPlace: { title: 'Find the right place first.', text: 'If a community feels good to be in, the right people are probably there. If it doesn’t, try another one.' },
  evaluatorIntroduce: { title: 'Let people introduce you.', text: 'Some people always seem to know where to go and who you should meet. Go with them.' },
  evaluatorSample: { title: 'Try a lot of things.', text: 'You’re designed to sample, and groups are a great place to do it. You don’t need to commit to any of them.' },
} satisfies Record<string, Bullet>;

/** Builders and Advisors: one for each circuit they have, strongest first. */
export const CIRCUIT_BULLETS = {
  Logical: { title: 'Teach what works.', text: 'Share what you’ve figured out, even for free. It’s how people find out what you know.' },
  Experiential: { title: 'Share your stories.', text: 'Tell people what you’ve been through and what you learned from it. You don’t need to get something back.' },
  Empowerment: { title: 'Help other people find their own way.', text: 'This comes and goes, so you can relax when you’re not feeling it.' },
  Support: { title: 'Help each other out.', text: 'Notice what the people around you need, and let them help you, too.' },
} satisfies Record<string, Bullet>;

/** Initiators: only their strongest circuit. */
export const INITIATOR_CIRCUIT_BULLETS = {
  Logical: { title: 'Start things that teach people what works.', text: 'A class or a workshop is a good place to begin.' }, // NEW COPY (second sentence)
  Experiential: { title: 'Start things where people share what they’ve been through.', text: 'Go first, and tell them your own story.' }, // NEW COPY (second sentence)
  Empowerment: { title: 'Start things that help people change.', text: 'This comes and goes, so you can relax when you’re not feeling it.' },
  Support: { title: 'Start things for your people.', text: 'Make it something where everyone gives a little, including you.' }, // NEW COPY (second sentence)
} satisfies Record<string, Bullet>;

export const TALKING = {
  rock: { title: 'Play on the beat.', text: 'Like a rock musician, you can come right in. Just leave some room for the other person to play, too.' },
  jazz: { title: 'Play behind the beat.', text: 'Like a jazz musician, you listen first and then come in. A question or a pause is enough. If you jump in to get attention, people probably won’t listen.' },
  explainer: { title: 'Explain how it works.', text: 'People get it when you show them what works and why.' },
  storyteller: { title: 'Tell them a story.', text: 'You explain things best by sharing something that happened to you.' },
  supporter: { title: 'Talk about what they need.', text: 'You’re at your best when the conversation is about taking care of people.' },
  cheerleader: { title: 'Cheer them on.', text: 'Point out what they’re already doing well, and let them figure out the rest.' },
  rebel: { title: 'Say what’s true for you.', text: 'You don’t need to adjust it for anyone.' }, // NEW COPY
  advisorAsk: { title: 'Ask before you give advice.', text: 'You’ll often see what someone needs before they do. Ask if they want to hear it.' },
  evaluatorGroup: { title: 'Say what you notice about the group.', text: 'When they ask, tell them what’s working and what isn’t. Not many people can see that.' },
} satisfies Record<string, Bullet>;

export const TURNING = {
  available: { title: 'Let them know you’re available.', text: 'Just ask yourself first: would I be ok if nobody responded?' },
  advisorInvited: { title: 'Wait to be invited.', text: 'The right people will see what you’re good at, and ask you personally. If you’re the one convincing them, it’s probably not the right client.' },
  initiatorInform: { title: 'Then inform people.', text: 'Don’t ask questions, and don’t ask for permission. Tell them what you’re doing and when it’s happening.' },
  initiatorInvite: { title: 'Then invite the ones you want.', text: 'Ask them personally, and tell them why it’s them.' },
  choosy: { title: 'Be choosy.', text: 'You’ll meet a lot of people, and you don’t have to work with all of them.' },
  exchange: { title: 'Make the exchange clear.', text: 'Before you start working together, agree on what you’ll do and what they’ll pay. If you leave this out, it won’t feel good for long.' },
  freeEnds: { title: 'Know where free ends.', text: 'What you share with everyone can be free. Working on one person’s situation is what they pay for.' },
} satisfies Record<string, Bullet>;

export const DECIDING = {
  gut: { title: 'Reach out when your gut says yes.', text: 'When someone mentions a problem and you feel that “uh-huh”, go for it. If you really want to work with them, invite them personally.' },
  gutThenWait: { title: 'Follow your gut, but give it a few days.', text: 'When someone mentions a problem and you feel that “uh-huh”, that’s a good sign. If it’s still a yes after a few days, go for it. If you really want to work with them, invite them personally.' },
  advisorWait: { title: 'Take a few days before you say yes.', text: 'Especially if you’re excited. If they don’t come back, it wasn’t the right invitation anyway.' },
  initiatorWait: { title: 'Wait until you’re clear.', text: 'Take a few days, especially if you’re excited. Don’t invite anyone until it still feels right.' },
  instinct: { title: 'Trust your first feeling.', text: 'You’ll know right away if it’s a yes. It’s quiet and it might only come once, so listen for it. You don’t need a reason.' },
  will: { title: 'Ask what’s in it for you.', text: 'It’s ok to be selfish about this. If your heart is in it, go for it. If it isn’t, don’t.' },
  voice: { title: 'Talk it out before you say yes.', text: 'Find someone you trust who will listen without giving you advice. Pay attention to what you say. If it sounds like you, and it makes you happy, it’s a yes.' },
  soundingBoard: { title: 'Talk it out with a few people before you say yes.', text: 'You’re not asking for their advice. Notice how you feel while you’re talking, and what stays the same from one person to the next.' },
  month: { title: 'Take a month before you say yes to something big.', text: 'Talk about it with different people during that time, and notice what you keep saying. If they can’t wait, it probably wasn’t right for you.' },
} satisfies Record<string, Bullet>;

/** Keyed by function name, like shadowNames. "Nothing is missing" is built in nothingMissing(). */
export const HOT_SPOT_BULLETS: Record<string, Bullet> = {
  Willpower: { title: 'Don’t try to prove yourself.', text: 'Adding one more thing, lowering your price, working all weekend: if it’s to show that you’re worth it, don’t. The right clients want to work with you as you are.' },
  'Emotional Intelligence': { title: 'Share what you really think.', text: 'Don’t hold back because someone might get upset. If they don’t like it, it might not have anything to do with you.' },
  'Identity & Direction': { title: 'Don’t copy someone else’s success.', text: 'Build your business on what’s yours, and not on what worked for other people.' },
  'Survival Instinct': { title: 'Let go of what isn’t right for you.', text: 'Don’t hold on to a client because you’re afraid of losing what you already have. You know what’s good for you.' },
  Conceptualization: { title: 'You don’t have to be certain.', text: 'It’s ok to say you don’t know. You’re open-minded, and that’s a strength.' },
  Inspiration: { title: 'Make a list.', text: 'When something new and shiny comes along, write it down, and go back to what’s important right now.' },
  'Drive & Stamina': { title: 'It’s ok to leave things unfinished.', text: 'You don’t need to give in to the pressure to complete something, especially when you’re tired.' },
  'Energy Resource': { title: 'Stop before you’re tired.', text: 'You pick up energy from the people around you, so it can be hard to tell when you’ve had enough.' },
  // 'Communication & Action' has no bullet: "Play behind the beat" already covers it.
};

export const nothingMissing = (missingPiece: string): Bullet => ({
  title: 'Nothing is missing.',
  text: `You might feel like you need ${missingPiece} before you’re ready. You don’t. You’re designed to work with people who bring that, ideally in person.`,
});

export const KEEPING = {
  classic: { title: 'Take it one step at a time.', text: 'Do the next thing that feels satisfying, and don’t worry too much about where it ends up.' },
  express: { title: 'Skip steps.', text: 'If you want to jump ahead or change direction, go ahead. You can always go back for what you missed.' },
  initiator: { title: 'Let people know before you change something.', text: 'If it affects them, tell them first. You’ll get a lot less resistance.' },
  under30: { title: 'Try everything you’re curious about.', text: 'You’re not supposed to have the answers yet. Whatever doesn’t work now is part of how you get your wisdom later.' },
  from30to50: { title: 'You don’t need to have it all figured out yet.', text: 'At this age, you’re still watching and learning. People will come to you for your wisdom more and more as you get closer to 50.' },
  over50: { title: 'People are ready to hear it from you now.', text: 'You’ve tried things, and you’ve watched for a long time. You don’t need to hold back what you know.' },
  anything: { title: 'You can do anything you want.', text: 'Do it for the experience, for some short-term work, or because you enjoy it. Not everything has to be about getting clients.' },
} satisfies Record<string, Bullet>;

const WAIT = 'It’s really hard to wait for the right people when you’re worried about paying rent.';
export const MONEY_TITLE = 'Have enough money coming in.';
export const MONEY = {
  Builder: `${WAIT} If you need a part-time job for awhile, get one.`,
  Advisor: `${WAIT} If you need a part-time job for awhile, get one that leaves you some energy.`,
  Evaluator: `${WAIT} If you need a part-time job for awhile, get one that leaves you some energy.`,
  Initiator: 'It’s really hard to make good decisions when you’re worried about paying rent. If you need a part-time job for awhile, get one.',
} as const;

export const NOTICE_TITLE = 'Notice how it feels.';
export const notice = (good: string, bad: string) =>
  `This is all an experiment. If you feel ${good}, keep going. If you feel ${bad}, that’s not the way for you, so try something else.`;
export const EVALUATOR_GOOD = 'surprised and delighted';

/** Only for people with a Self-Empowerment strength. */
export const CLOSING = 'And whatever you do, be 100% yourself while you’re doing it.';

/**
 * One sentence for each source mark. NEW COPY, all of it. Career types use
 * careerDesignSubtitles and hot spots use shadowDescriptions, so they're not here.
 * (Used in the second step, source marks.)
 */
export const SOURCE_TEXT = {
  quality: {
    1: 'You like to learn something until it feels solid.',
    2: 'You have natural talents that other people often notice before you do.',
    3: 'You learn by trying things and finding out what doesn’t work.',
    4: 'Your opportunities come through people you know.',
    5: 'People who don’t know you yet often expect you to have the answer.',
    6: 'You see things from a distance, and you get wiser with age.',
  } as Record<number, string>,
  transpersonal: 'You naturally come into contact with a lot of people.',
  circuit: {
    Logical: 'You have the energy to share what works.',
    Experiential: 'You have the energy to share what you’ve lived through.',
    Empowerment: 'You have the energy to help other people find their own way. It comes and goes.',
    Support: 'You have the energy to take care of your people, and to let them take care of you.',
    SelfEmpowerment: 'You have the energy to be yourself and live your own way.',
  },
  voice: {
    rock: 'You have a consistent way of speaking, so you can come right in.',
    jazz: 'The way you speak changes with who’s around, so you do best when there’s an opening.',
  },
  style: {
    explainer: 'You express yourself by explaining what works and why.',
    storyteller: 'You express yourself by telling stories.',
    supporter: 'You express yourself by talking about what people need.',
    cheerleader: 'You express yourself by encouraging other people to find their own way.',
    rebel: 'You express yourself by saying what’s true for you.',
  },
  /** Indexed by chart.authority, like innerAuthorityDescriptions. */
  authority: [
    'Your emotions go up and down, so you see more clearly after you’ve waited.',
    'Your gut knows right away, often with an “uh-huh” for yes or “uh-uh” for no.',
    'Your instinct knows what’s healthy for you. It’s quiet, and it usually speaks only once.',
    'You make good decisions when your heart is in it.',
    'You find out what’s right for you when you hear yourself talk about it.',
    'You make good decisions when your heart is in it.',
    'You find out what’s right for you by talking with different people.',
  ],
  evaluatorMonth: 'You see a decision from different angles over about 28 days.',
  everyone: 'This is true for everyone.',
} as const;
```

## `index.ts` (the rules)

```ts
import type { Chart } from '@/lib/types/chart';
import hdChart from '@/lib/hd-chart';
import {
  careerDesignSubtitles, careerDesigns, channelStrengths, gateToCenter, gateTraits,
  innerAuthorityDescriptions, notSelfThemeAdjectives, profileLineNames, shadowDescriptions,
  shadowNames, signatureThemeAdjectives, strategies,
} from '@/lib/hd-chart/constants';
import {
  CIRCUIT_BULLETS, CLOSING, DECIDING, EVALUATOR_GOOD, FINDING, HOT_SPOT_BULLETS,
  INITIATOR_CIRCUIT_BULLETS, KEEPING, MONEY, MONEY_TITLE, NOTICE_TITLE, SOURCE_TEXT, TALKING, TOP,
  TURNING, nothingMissing, notice, type Bullet,
} from './content';

export type Circuit = 'Logical' | 'Experiential' | 'Empowerment' | 'Support';
type AnyCircuit = Circuit | 'SelfEmpowerment';
export type FirstWord = 'Trusted' | 'Public' | 'Wise' | 'Expert';
export type Voice = 'rock' | 'jazz';
export type Style = 'explainer' | 'storyteller' | 'supporter' | 'cheerleader' | 'rebel';
type Role = 'Builder' | 'Initiator' | 'Advisor' | 'Evaluator';

export interface Source { label: string; text: string }
export interface Sentence { text: string; source: Source }
export interface SourcedBullet extends Bullet { source: Source }
export interface AttractClientsPage {
  title: string;
  top: Sentence[];
  finding: SourcedBullet[];
  talking: SourcedBullet[];
  turning: SourcedBullet[];
  keeping: SourcedBullet[];
  closing: Sentence | null;
  basis: { label: string; value: string }[];
}

const TYPE = { classic: 0, express: 1, initiator: 2, advisor: 3, evaluator: 4 } as const;
const AUTHORITY = { emotional: 0, sacral: 1, splenic: 2, ego: 3, selfProjected: 4, egoProjected: 5, none: 6 } as const;
const THROAT = 6;
const MERCURY = 5;
const CONSCIOUS = 1;

/** In the order ties are listed; the order itself never decides anything. */
const CIRCUITS: readonly Circuit[] = ['Logical', 'Experiential', 'Empowerment', 'Support'];

/** Strengths (channels) in each circuit, as "low-high" gate pairs. Every one of the 36 is here once. */
const CIRCUIT_CHANNELS: Record<AnyCircuit, readonly string[]> = {
  Logical: ['4-63', '17-62', '18-58', '16-48', '9-52', '5-15', '7-31'],
  Experiential: ['47-64', '11-56', '30-41', '35-36', '29-46', '42-53', '13-33'],
  Empowerment: ['24-61', '23-43', '28-38', '20-57', '39-55', '12-22', '3-60', '2-14', '1-8', '10-34', '25-51'],
  Support: ['32-54', '26-44', '21-45', '37-40', '19-49', '27-50', '6-59'],
  SelfEmpowerment: ['34-57', '10-57', '10-20', '20-34'],
};

const CIRCUIT_NAMES: Record<AnyCircuit, string> = {
  Logical: 'Logical Sharing',
  Experiential: 'Experiential Sharing',
  Empowerment: 'Empowerment',
  Support: 'Support',
  SelfEmpowerment: 'Self-Empowerment',
};
const SECOND_WORD: Record<AnyCircuit, string> = {
  Logical: 'Teaching',
  Experiential: 'Storytelling',
  Empowerment: 'Alchemical',
  Support: 'Tribal',
  SelfEmpowerment: 'Rebel',
};
const STYLE: Record<Circuit, Style> = {
  Logical: 'explainer',
  Experiential: 'storyteller',
  Empowerment: 'cheerleader',
  Support: 'supporter',
};

const gatesOf = (pair: string) => pair.split('-').map(Number);
const circuitGates = (c: Circuit) => new Set(CIRCUIT_CHANNELS[c].flatMap(gatesOf));

interface Strength { name: string; gates: readonly number[]; circuit: AnyCircuit }

function strengthsOf(chart: Chart): Strength[] {
  return (chart.channels ?? []).map((index) => {
    const { name, gates } = channelStrengths[index];
    const pair = [...gates].sort((a, b) => a - b).join('-');
    const circuit = (Object.keys(CIRCUIT_CHANNELS) as AnyCircuit[]).find((c) => CIRCUIT_CHANNELS[c].includes(pair));
    if (!circuit) throw new Error(`No circuit for strength ${name} (${pair})`);
    return { name, gates, circuit };
  });
}

/** The person's circuits, strongest first. Self-Empowerment is left out: it's how they show up, not what they do. */
export function rankCircuits(chart: Chart): Circuit[] {
  const strengths = strengthsOf(chart);
  const consciousGates = new Set(chart.planets.filter((p) => p.activation === CONSCIOUS).map((p) => p.gate));
  const allGates = new Set(chart.gates.map((g) => g.gate));
  const isDefined = (center: number) => chart.centers[center] === 2;
  const inCircuit = (c: Circuit) => strengths.filter((s) => s.circuit === c);

  const share = (c: Circuit) => inCircuit(c).length / CIRCUIT_CHANNELS[c].length;
  const definesThroat = (c: Circuit) => inCircuit(c).some((s) => s.gates.some((g) => gateToCenter[g] === THROAT));
  const consciousStrengths = (c: Circuit) =>
    inCircuit(c).filter((s) => s.gates.every((g) => consciousGates.has(g))).length;
  const traitShare = (c: Circuit) => {
    const gates = circuitGates(c);
    return [...gates].filter((g) => allGates.has(g) && isDefined(gateToCenter[g])).length / gates.size;
  };
  const best = (from: Circuit[], score: (c: Circuit) => number) => {
    const top = Math.max(...from.map(score));
    return from.filter((c) => score(c) === top);
  };

  const present = CIRCUITS.filter((c) => inCircuit(c).length > 0);
  if (present.length === 0) return [];

  let candidates = best(present, share);
  if (candidates.length > 1) {
    const throat = present.filter(definesThroat);
    const tiedOnThroat = candidates.filter(definesThroat);
    // The circuit that defines the Throat wins a tie, even when it isn't one of those tied
    if (tiedOnThroat.length > 0) candidates = tiedOnThroat;
    else if (throat.length > 0) candidates = best(throat, share);
  }
  if (candidates.length > 1) candidates = best(candidates, consciousStrengths);
  if (candidates.length > 1) candidates = best(candidates, traitShare);
  if (candidates.length > 1) candidates = candidates.filter((c) => c !== 'Support');

  const strongest = candidates[0];
  return [strongest, ...present.filter((c) => c !== strongest).sort((a, b) => share(b) - share(a))];
}

function firstWordOf(lines: [number, number]): FirstWord {
  if (lines.includes(4)) return 'Trusted';
  if (lines.includes(5)) return 'Public';
  if (lines.includes(6)) return 'Wise';
  return 'Expert';
}

/** Whole years between a "YYYY-MM-DD" birth date and `now`. */
export function ageOn(birthDate: string, now: Date): number {
  const [y, m, d] = birthDate.split('-').map(Number);
  const hadBirthday = now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d);
  return now.getFullYear() - y - (hadBirthday ? 0 : 1);
}

export function getAttractClientsPage(chart: Chart, birthDate: string, now: Date = new Date()): AttractClientsPage {
  const hd = hdChart(chart);
  const { type, authority } = chart;
  const role: Role =
    type === TYPE.initiator ? 'Initiator' : type === TYPE.advisor ? 'Advisor' : type === TYPE.evaluator ? 'Evaluator' : 'Builder';
  const lines = chart.profile.toString().split('').map(Number) as [number, number];
  const firstWord = firstWordOf(lines);
  const strengths = strengthsOf(chart);
  const selfEmpowered = strengths.some((s) => s.circuit === 'SelfEmpowerment');
  const circuits = rankCircuits(chart);
  const strongest: AnyCircuit | null = circuits[0] ?? (selfEmpowered ? 'SelfEmpowerment' : null);
  const voice: Voice = hd.isThroatDefined() ? 'rock' : 'jazz';

  const mercury = chart.planets.find((p) => p.id === MERCURY && p.activation === CONSCIOUS);
  if (!mercury) throw new Error('Chart has no conscious Mercury');
  const mercuryCircuit = CIRCUITS.find((c) => circuitGates(c).has(mercury.gate))!;
  // Gates 10, 20, 34 and 57 are in both Empowerment and Self-Empowerment
  const shared = [10, 20, 34, 57].includes(mercury.gate);
  const style: Style = shared && selfEmpowered ? 'rebel' : STYLE[mercuryCircuit];

  // --- Title ---
  const secondWord = strongest ? SECOND_WORD[strongest] : null;
  const roleWord = role === 'Evaluator' ? 'Facilitator' : role;
  const repeats = (secondWord === 'Storytelling' && style === 'storyteller') || (secondWord === 'Rebel' && style === 'rebel');
  const title = `${[firstWord, secondWord, roleWord].filter(Boolean).join(' ')}, ${voice}-style${repeats ? '' : ` ${style}`}`;

  // --- Sources ---
  const trait = (gate: number) => gateTraits[gate].trait;
  const src = {
    type: { label: `Career type: ${careerDesigns[type]}`, text: careerDesignSubtitles[type] },
    quality: (line: number): Source => ({ label: `Quality: ${profileLineNames[line]} (${line})`, text: SOURCE_TEXT.quality[line] }),
    transpersonal: { label: `Quality: ${lines.join('/')}`, text: SOURCE_TEXT.transpersonal },
    circuit: (c: AnyCircuit): Source => ({
      label: `Circuit: ${CIRCUIT_NAMES[c]}`,
      text: `${SOURCE_TEXT.circuit[c]} Your strengths here: ${strengths.filter((s) => s.circuit === c).map((s) => s.name).join(', ')}.`,
    }),
    voice: { label: `Communication & Action: ${voice === 'rock' ? 'defined' : 'undefined'}`, text: SOURCE_TEXT.voice[voice] },
    style: { label: `Communication trait: ${trait(mercury.gate)} (${mercury.gate}.${mercury.line})`, text: SOURCE_TEXT.style[style] },
    deciding: role === 'Evaluator'
      ? { label: `Decision-making strategy: ${strategies[type]}`, text: SOURCE_TEXT.evaluatorMonth }
      : { label: `Decision-making strategy: ${innerAuthorityDescriptions[authority]}`, text: SOURCE_TEXT.authority[authority] },
    hotSpot: (fn: string): Source => ({ label: `Hot spot: ${shadowNames[fn]}`, text: `${shadowDescriptions[fn]}.` }),
    everyone: { label: 'Everyone', text: SOURCE_TEXT.everyone },
  };
  const from = (bullet: Bullet, source: Source): SourcedBullet => ({ ...bullet, source });

  // --- Hot spots: the top two. Only a simple split counts the missing trait as one. ---
  // (CORRECTED in the design doc: every split the engine lists counts, with its variant.)
  const BRIDGE = 'Bringing Traits/Strengths';
  const isSimpleSplit = hd.splitType() === '2';
  const missing = isSimpleSplit ? hd.getBridgeShadow().missingPiece : null;
  const hotSpots = hd.getShadows().filter((fn) => fn !== BRIDGE || missing).slice(0, 2);
  const hotSpot = (fn: string) =>
    hotSpots.includes(fn) && HOT_SPOT_BULLETS[fn] ? [from(HOT_SPOT_BULLETS[fn], src.hotSpot(fn))] : [];

  // --- Opening paragraph ---
  const wordLine = { Trusted: 4, Public: 5, Wise: 6, Expert: 1 }[firstWord];
  const trustedInitiator = firstWord === 'Trusted' && role === 'Initiator';
  const top: Sentence[] = [
    { text: trustedInitiator ? TOP.trustedInitiator : TOP.firstWord[firstWord], source: src.quality(wordLine) },
    ...(strongest && role !== 'Initiator' ? [{ text: TOP.circuit[strongest], source: src.circuit(strongest) }] : []),
    { text: TOP.type[role], source: src.type },
    { text: TOP.voice[voice], source: src.voice },
    { text: TOP.style[voice][style], source: src.style },
  ];

  // --- Finding people ---
  const word = from(
    trustedInitiator ? FINDING.trustedInitiator
      : { Trusted: FINDING.trusted, Public: FINDING.public, Wise: FINDING.wise, Expert: FINDING.expert }[firstWord],
    src.quality(wordLine),
  );
  const finding: SourcedBullet[] = role === 'Evaluator' ? [from(FINDING.evaluatorPlace, src.type), word] : [word];
  if (role === 'Advisor' && firstWord !== 'Expert') finding.push(from(FINDING.advisorMastery, src.type));
  if (role === 'Initiator') {
    if (circuits[0]) finding.push(from(INITIATOR_CIRCUIT_BULLETS[circuits[0]], src.circuit(circuits[0])));
    finding.push(from(FINDING.initiatorWays, src.type));
  } else {
    finding.push(...circuits.map((c) => from(CIRCUIT_BULLETS[c], src.circuit(c))));
  }
  if (lines[0] === 2) {
    if (firstWord !== 'Wise') finding.push(from(FINDING.natural, src.quality(2)));
  }
  if (lines.includes(3) && firstWord !== 'Expert') finding.push(from(FINDING.pioneer, src.quality(3)));
  if (role === 'Advisor') finding.push(from(FINDING.advisorShare, src.type));
  if (role === 'Evaluator') finding.push(from(FINDING.evaluatorIntroduce, src.type), from(FINDING.evaluatorSample, src.type));

  // --- Talking with them ---
  const talking = [from(TALKING[voice], src.voice), from(TALKING[style], src.style)];
  if (role === 'Advisor') talking.push(from(TALKING.advisorAsk, src.type));
  if (role === 'Evaluator') talking.push(from(TALKING.evaluatorGroup, src.type));
  talking.push(...hotSpot('Emotional Intelligence'));

  // --- Turning them into clients ---
  const deciding = (): Bullet => {
    if (role === 'Evaluator') return DECIDING.month;
    switch (authority) {
      case AUTHORITY.emotional:
        return role === 'Builder' ? DECIDING.gutThenWait : role === 'Initiator' ? DECIDING.initiatorWait : DECIDING.advisorWait;
      case AUTHORITY.sacral: return DECIDING.gut;
      case AUTHORITY.splenic: return DECIDING.instinct;
      case AUTHORITY.ego:
      case AUTHORITY.egoProjected: return DECIDING.will;
      case AUTHORITY.selfProjected: return DECIDING.voice;
      default: return DECIDING.soundingBoard;
    }
  };
  const turning: SourcedBullet[] = [];
  if (role !== 'Initiator') turning.push(from(TURNING.available, src.type));
  if (role === 'Advisor') turning.push(from(TURNING.advisorInvited, src.type));
  turning.push(from(deciding(), src.deciding));
  if (role === 'Initiator') turning.push(from(TURNING.initiatorInform, src.type), from(TURNING.initiatorInvite, src.type));
  if ([51, 52, 62, 63].includes(chart.profile)) turning.push(from(TURNING.choosy, src.transpersonal));
  if (role === 'Builder' || role === 'Advisor') {
    const sharing = circuits.find((c) => c === 'Logical' || c === 'Experiential');
    if (circuits.includes('Support')) turning.push(from(TURNING.exchange, src.circuit('Support')));
    else if (sharing) turning.push(from(TURNING.freeEnds, src.circuit(sharing)));
  }
  turning.push(...hotSpot('Willpower'));

  // --- Keeping it going ---
  const keeping: SourcedBullet[] = [];
  if (type === TYPE.classic) keeping.push(from(KEEPING.classic, src.type));
  if (type === TYPE.express) keeping.push(from(KEEPING.express, src.type));
  if (role === 'Initiator') keeping.push(from(KEEPING.initiator, src.type));
  if (lines.includes(6)) {
    const age = ageOn(birthDate, now);
    const [bullet, stage] =
      age < 30 ? [KEEPING.under30, 'under 30'] as const
        : age < 50 ? [KEEPING.from30to50, 'age 30 to 50'] as const
          : [KEEPING.over50, 'over 50'] as const;
    const leader = src.quality(6);
    keeping.push(from(bullet, { label: `${leader.label}, ${stage}`, text: leader.text }));
  }
  for (const fn of hotSpots) {
    if (fn === BRIDGE && missing) {
      const bridge = hd.getTopBridge()!.bridge;
      keeping.push(from(nothingMissing(missing.text), {
        label: `Bridging trait: ${bridge.trait}`,
        text: `You can believe everything would be better if only you had ${missing.text}.`,
      }));
    } else if (fn !== 'Willpower' && fn !== 'Emotional Intelligence') keeping.push(...hotSpot(fn));
  }
  keeping.push(
    from({ title: MONEY_TITLE, text: MONEY[role] }, role === 'Builder' || role === 'Initiator' ? src.everyone : src.type),
    from(KEEPING.anything, src.everyone),
    from({
      title: NOTICE_TITLE,
      text: notice(role === 'Evaluator' ? EVALUATOR_GOOD : signatureThemeAdjectives[type], notSelfThemeAdjectives[type]),
    }, src.type),
  );

  // --- What this is based on ---
  const allCircuits: AnyCircuit[] = [...circuits, ...(selfEmpowered ? ['SelfEmpowerment' as const] : [])];
  const hotSpotNames = hotSpots.map((fn) => (fn === BRIDGE ? `Something missing (${hd.getTopBridge()!.bridge.trait})` : shadowNames[fn]));
  const basis = [
    { label: 'Career type', value: careerDesigns[type] },
    { label: 'Quality', value: hd.profile()! },
    { label: 'Decision-making strategy', value: hd.decisionMakingStrategy()! },
    { label: 'Communication & Action', value: voice === 'rock' ? 'defined' : 'undefined' },
    { label: 'Communication trait', value: `${trait(mercury.gate)} (${mercury.gate}.${mercury.line})` },
    ...(strengths.length ? [{ label: 'Strengths', value: strengths.map((s) => s.name).join(', ') }] : []),
    ...(allCircuits.length ? [{ label: 'Circuits', value: allCircuits.map((c) => CIRCUIT_NAMES[c]).join(', ') }] : []),
    { label: 'Definition', value: hd.definition()! },
    { label: 'Top hot spots', value: hotSpotNames.join(', ') },
  ];

  return {
    title, top, finding, talking, turning, keeping, basis,
    closing: selfEmpowered ? { text: CLOSING, source: src.circuit('SelfEmpowerment') } : null,
  };
}
```
