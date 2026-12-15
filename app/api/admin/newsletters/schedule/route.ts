import { NextRequest, NextResponse } from 'next/server';
import { checkAdminPassword } from '@/lib/admin-auth';
import {
  getNewsletterDueSubscribers,
  getNewsletterSubscribersByEmails,
  getAllNewsletterSubscribers,
  getNewsletterSegments,
  getSubscriberByEmail,
  recordEmailSend,
  insertNewsletterSchedule,
  getScheduleForNewsletter,
  updateNewsletterIssueLiquidMap,
  getNewsletterPublication,
  getNewsletterEngagementBatch,
  getNewsletterSegmentsForIssue,
  insertNewsletterSegment,
} from '@/lib/db';
import type { Subscriber } from '@/lib/types/subscriber';
import type { NewsletterSegment } from '@/lib/db';
import { WELCOME_SERIES_LENGTH } from '@/lib/email/welcome';
import { loadNewsletterIssue } from '@/lib/newsletter/loader';
import {
  hasLiquidConditionals,
  hasLiquidOutputTags,
  extractDynamicSections,
  buildDynamicContactProperties,
  computeDerivedPropertyValues,
  resolveLiquid,
} from '@/lib/newsletter/resolve';
import { postscriptHasVariables, postscriptProperties } from '@/lib/newsletter/postscripts';
import { replaceVariables as replaceVars } from '@/lib/newsletter/template-variables';
import {
  renderNewsletterForBroadcast,
  renderNewsletterForBroadcastWithHtml,
  syncContactProperties,
  getBroadcastSender,
} from '@/lib/resend/broadcasts';
import { getResendClient, createPropertyIfMissing, deleteNewsletterProperties } from '@/lib/resend/contacts';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import { nextRegularSendAt, zonedDateString } from '@/lib/newsletter/cadence';
import { getNoteForSend } from '@/lib/newsletter/notes';
import { planAudience, autoSegmentName } from '@/lib/newsletter/audience';
import type { AudiencePlan } from '@/lib/newsletter/audience';
import {
  addEmailsToSegment,
  removeNewsletterSegment,
  listSegmentContacts,
  removeEveryoneSegment,
  EVERYONE_SEGMENT_PREFIX,
} from '@/lib/newsletter/segments';
import { issueLabel } from '@/lib/newsletter/one-off';
import { getNewsletterIssue, newsletterTemplateVars, resolveSubscriberLinks } from '@/lib/newsletter/email-loader';
import { renderNewsletterEmail } from '@/lib/newsletter/email-template';
import { buildUnsubscribeUrl, formatEmailRecipient, sendNewsletterEmail } from '@/lib/email/send';
import type { EngagementData } from '@/lib/newsletter/resolve';
import type { ScheduleEvent, ScheduleStepId } from '@/lib/types/schedule-progress';

/** Test sends go to this subscriber unless NEWSLETTER_TEST_EMAIL is set. */
const DEFAULT_NEWSLETTER_TEST_EMAIL = 'shawn.lauzon@gmail.com';

/**
 * POST /api/admin/newsletters/schedule
 *
 * Schedule a newsletter issue for the regular cadence time (or `sendAt`).
 * Returns an NDJSON stream with real-time progress events.
 *
 * Body: { newsletterNumber: number, sendAt?: string, test?: boolean, confirmMerge?: boolean, segmentIds?: number[], everyone?: boolean }
 *
 * If a note is dated on the send day (publication timezone), it's rendered
 * above the issue body. Test sends use the next regular send day's note, so
 * they show what the real send would look like.
 *
 * The audience is the active subscribers whose next_step is this issue, reached
 * per planAudience(): an existing segment (stragglers are added to it), several
 * segments merged into the oldest (requires `confirmMerge: true`, otherwise 409
 * with `needsMergeConfirmation`), a new persistent date-named segment, or — for
 * small cohorts — individual scheduled emails with no segment.
 *
 * A one-off issue (lib/newsletter/one-off.ts) instead takes exactly one of
 * `segmentIds` or `everyone: true` (both refused for series issues):
 * - `segmentIds`: the persistent segments to send to — each segment's contacts
 *   who can receive newsletters, as one broadcast per segment, all at the same
 *   send time, each with its own schedule row. No segment is created.
 * - `everyone`: every subscriber who can receive newsletters, as one broadcast
 *   to a temporary segment (schedule kind 'everyone'). The segment is removed
 *   when the send is finalized or cancelled, because Resend limits segments;
 *   until then it holds one of them.
 * One-off numbers are never a next_step or a segment's next_issue, so the send
 * never advances anyone.
 *
 * Completion (status → sent, segment → next issue) happens later in
 * finalizeDueSchedules(), once Resend reports the send done.
 *
 * When `test: true`, the broadcast is sent immediately to the test subscriber
 * only (NEWSLETTER_TEST_EMAIL, defaulting to DEFAULT_NEWSLETTER_TEST_EMAIL).
 * No DB side-effects occur.
 *
 * Pre-stream validation errors (auth, input, already-scheduled, merge
 * confirmation) return standard JSON responses. Once validation passes, the
 * response switches to streaming NDJSON.
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const password = authHeader.replace('Bearer ', '');
  if (!checkAdminPassword(password)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: {
    newsletterNumber?: number;
    sendAt?: string;
    test?: boolean;
    confirmMerge?: boolean;
    segmentIds?: unknown;
    everyone?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { newsletterNumber, sendAt } = body;
  const isTest = !!body.test;

  if (typeof newsletterNumber !== 'number' || newsletterNumber < 1) {
    return NextResponse.json({ error: 'Invalid newsletterNumber' }, { status: 400 });
  }

  // Test mode: the recipient must be a subscriber with a chart, since the
  // issue is personalized from their row
  let testEmail: string | undefined;
  if (isTest) {
    const rawTestEmail = process.env.NEWSLETTER_TEST_EMAIL || DEFAULT_NEWSLETTER_TEST_EMAIL;
    // Handle both "Name <email>" and bare "email" formats
    const match = rawTestEmail.match(/<([^>]+)>/);
    testEmail = match ? match[1] : rawTestEmail.trim();
  }

  const publication = await getNewsletterPublication(1);

  // Use provided sendAt if present, otherwise the next regular cadence time
  // Test mode skips scheduling entirely (sends immediately)
  let scheduledDate: Date | null = null;
  let timezone = 'America/Chicago';
  let dueSubscribers: Subscriber[] = [];
  let plan: AudiencePlan | null = null;
  // One-off: the chosen segments, each with its contacts who can receive newsletters
  const oneOffAudiences: { segment: NewsletterSegment; subscribers: Subscriber[] }[] = [];
  const issue = await loadNewsletterIssue(newsletterNumber);
  if (!issue) {
    return NextResponse.json({ error: `Newsletter #${newsletterNumber} not found` }, { status: 404 });
  }
  // One-off to every subscriber, through a temporary segment
  const sendToEveryone = !isTest && issue.oneOff && body.everyone === true;
  if (!isTest && !issue.oneOff && (body.segmentIds !== undefined || body.everyone !== undefined)) {
    return NextResponse.json(
      { error: 'Series issues go to the subscribers due for them; only one-offs take a segment or everyone' },
      { status: 400 },
    );
  }
  if (!isTest) {
    if (publication) timezone = publication.timezone;
    if (sendAt) {
      scheduledDate = new Date(sendAt);
    } else {
      scheduledDate = publication ? nextRegularSendAt(publication) : null;
      if (!scheduledDate) {
        return NextResponse.json(
          { error: 'No sendAt provided and no weekly send day/time configured in publication settings' },
          { status: 400 },
        );
      }
    }

    // Check if already scheduled
    const existingSchedule = await getScheduleForNewsletter(newsletterNumber);
    if (existingSchedule && existingSchedule.status === 'scheduled') {
      return NextResponse.json(
        { error: `Newsletter #${newsletterNumber} is already scheduled` },
        { status: 409 },
      );
    }

    if (sendToEveryone) {
      if (body.segmentIds !== undefined) {
        return NextResponse.json({ error: 'Choose everyone or segments, not both' }, { status: 400 });
      }
      dueSubscribers = await getAllNewsletterSubscribers();
      if (dueSubscribers.length === 0) {
        return NextResponse.json({ error: 'No one can receive newsletters' }, { status: 422 });
      }
    } else if (issue.oneOff) {
      const segmentIds = body.segmentIds;
      if (
        !Array.isArray(segmentIds)
        || segmentIds.length === 0
        || !segmentIds.every(id => typeof id === 'number')
      ) {
        return NextResponse.json({ error: 'Choose a segment to send this one-off to' }, { status: 400 });
      }
      if (new Set(segmentIds).size !== segmentIds.length) {
        return NextResponse.json({ error: 'A segment was chosen more than once' }, { status: 400 });
      }
      const allSegments = await getNewsletterSegments(1);
      for (const segmentId of segmentIds as number[]) {
        const segment = allSegments.find(s => s.id === segmentId);
        if (!segment) {
          return NextResponse.json({ error: 'Segment not found' }, { status: 404 });
        }
        const contacts = await listSegmentContacts(segment.resendSegmentId);
        const subscribers = await getNewsletterSubscribersByEmails(contacts.map(c => c.email));
        if (subscribers.length === 0) {
          return NextResponse.json(
            { error: `No one in ${segment.name} can receive newsletters` },
            { status: 422 },
          );
        }
        oneOffAudiences.push({ segment, subscribers });
      }
      // Contact properties and personalized sections are prepared once for
      // everyone; a person in two segments is prepared once (and sent to twice)
      const byId = new Map<string, Subscriber>();
      for (const { subscribers } of oneOffAudiences) {
        for (const subscriber of subscribers) byId.set(subscriber.id, subscriber);
      }
      dueSubscribers = [...byId.values()];
    } else {
      const allDue = await getNewsletterDueSubscribers(WELCOME_SERIES_LENGTH);
      dueSubscribers = allDue.filter(s => s.next_step === newsletterNumber);
      if (dueSubscribers.length === 0) {
        return NextResponse.json(
          { error: 'No subscribers are due for this newsletter' },
          { status: 422 },
        );
      }
    }
  }

  if (!isTest && !issue.oneOff) {
    plan = planAudience({
      dueCount: dueSubscribers.length,
      segmentsAtIssue: await getNewsletterSegmentsForIssue(1, newsletterNumber),
    });
    if (plan.kind === 'merge' && !body.confirmMerge) {
      return NextResponse.json(
        {
          error: 'Multiple segments are on this issue and must be merged',
          needsMergeConfirmation: true,
          keep: plan.keep.name,
          merge: plan.remove.map(s => s.name),
        },
        { status: 409 },
      );
    }
  }

  // The send day (a test send stands in for the next regular send). Its note
  // is rendered into the HTML now, so the send keeps the note as it was at
  // schedule time; time-dependent values (yearly cycle, milestone) are worked
  // out as of it, so they are right when the email arrives
  const sendDay = isTest
    ? (publication ? nextRegularSendAt(publication) : null)
    : scheduledDate;
  const note = sendDay
    ? (await getNoteForSend(1, sendDay, publication?.timezone ?? timezone))?.body
    : undefined;
  const asOf = sendDay ?? new Date();

  // --- Validation passed — switch to streaming NDJSON ---

  const encoder = new TextEncoder();
  let currentStep: ScheduleStepId | undefined;

  // The temporary segment of a send to everyone, until its schedule row exists
  // (from then on finalize or cancel removes it)
  let unrecordedEveryoneSegmentId: string | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      function emit(event: ScheduleEvent) {
        controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
      }

      try {
        // Step 1: Load newsletter content
        currentStep = 'load';
        emit({ step: 'load', status: 'start', label: 'Loading newsletter content' });
        const raw = issue;
        emit({ step: 'load', status: 'done', label: 'Loading newsletter content', detail: `#${newsletterNumber}` });

        // Step 2: Get due subscribers (test mode: test subscriber only)
        currentStep = 'subscribers';
        emit({ step: 'subscribers', status: 'start', label: isTest ? 'Finding test subscriber' : 'Finding subscribers' });

        let subscribers: Subscriber[];
        if (isTest) {
          const testSub = await getSubscriberByEmail(testEmail!);
          if (!testSub) {
            throw new Error(`Test subscriber not found: ${testEmail}`);
          }
          if (!testSub.chart) {
            throw new Error(`Test subscriber has no chart data: ${testEmail}`);
          }
          subscribers = [testSub];
          emit({ step: 'subscribers', status: 'done', label: 'Finding test subscriber', detail: testSub.email });
        } else {
          subscribers = dueSubscribers;
          emit({ step: 'subscribers', status: 'done', label: 'Finding subscribers', detail: `Found ${subscribers.length}` });
        }

        if (plan?.kind === 'direct') {
          await scheduleDirectSends(emit, (step) => { currentStep = step; }, {
            newsletterNumber,
            subscribers,
            scheduledDate: scheduledDate!,
            note,
            asOf,
          });
          return;
        }

        // Step 3: Sync contact properties — runs before template rendering
        // so that contacts exist before the Liquid step merges per-subscriber
        // dynamic section values via contacts.update()
        currentStep = 'contact-properties';
        const client = getResendClient();
        emit({ step: 'contact-properties', status: 'start', label: 'Syncing contact properties' });
        await syncContactProperties(subscribers, (current, total) => {
          emit({
            step: 'contact-properties',
            status: 'progress',
            label: 'Syncing contact properties',
            current,
            total,
          });
        });
        emit({ step: 'contact-properties', status: 'done', label: 'Syncing contact properties' });

        // Step 4: Template rendering (Liquid path or standard)
        currentStep = 'templates';
        const hasLiquid = hasLiquidConditionals(raw.bodyHtml)
          || hasLiquidOutputTags(raw.bodyHtml)
          || raw.rawPs.some(postscriptHasVariables);

        let html: string;
        let subject: string;

        if (hasLiquid) {
          emit({ step: 'templates', status: 'start', label: 'Rendering personalized templates' });

          const storedMap = raw.liquidSectionMap;
          const { broadcastTemplate, sections, derivedProperties, sectionMap: newMap } = extractDynamicSections(
            raw.bodyHtml,
            newsletterNumber,
            raw.newsletterId,
            storedMap,
          );

          // Compute removed keys: keys in old map but not in new map
          const oldKeys = new Set(storedMap?.keys ?? []);
          const newKeys = new Set(newMap.keys);
          const removedKeys = [...oldKeys].filter(k => !newKeys.has(k));

          if (removedKeys.length > 0) {
            console.log(`[schedule] Cleaning up ${removedKeys.length} removed section properties: ${removedKeys.join(', ')}`);
            await deleteNewsletterProperties(removedKeys);
          }

          // Ensure dynamic section contact properties exist in Resend
          for (const section of sections) {
            await createPropertyIfMissing(section.propertyKey);
          }

          // Ensure derived property keys exist in Resend
          for (const dp of derivedProperties) {
            await createPropertyIfMissing(dp.propertyKey);
          }

          // Postscripts with variables: one issue property each, holding the reader's whole postscript
          const psProperties = postscriptProperties(raw.rawPs, newsletterNumber, raw.newsletterId);
          for (const { propertyKey } of psProperties) {
            await createPropertyIfMissing(propertyKey);
          }

          // Batch-load newsletter engagement for all subscribers
          const engagementBySubscriber = await getNewsletterEngagementBatch(
            subscribers.map(s => s.id),
          );

          // Render dynamic sections and compute derived properties for each subscriber
          for (let i = 0; i < subscribers.length; i++) {
            const subscriber = subscribers[i];
            emit({
              step: 'templates',
              status: 'progress',
              label: 'Rendering personalized templates',
              current: i + 1,
              total: subscribers.length,
            });

            if (!subscriber.chart?.chart) {
              console.warn(
                `[schedule] Subscriber ${subscriber.email} has no chart data, skipping Liquid rendering`,
              );
              continue;
            }
            const chart = parseChartRecordForEmail(subscriber.chart);
            const engagement: EngagementData = {
              newsletters: engagementBySubscriber.get(subscriber.id) ?? new Map(),
            };
            const dynamicProps = await buildDynamicContactProperties(
              raw.bodyHtml,
              chart,
              newsletterNumber,
              raw.newsletterId,
              storedMap,
              engagement,
              asOf,
            );

            // Compute derived property values (from Liquid filters like capitalize)
            const derivedProps = await computeDerivedPropertyValues(
              derivedProperties,
              chart,
              subscriber.first_name,
              subscriber.last_name ?? undefined,
              subscriber.email,
              asOf,
            );

            // Sections are rendered per subscriber, so their links get the real id
            // (the broadcast body uses the {{{contact.neon_id}}} placeholder instead).
            for (const [key, sectionHtml] of Object.entries(dynamicProps)) {
              dynamicProps[key] = resolveSubscriberLinks(sectionHtml, {
                subscriberId: subscriber.id,
                slug: raw.slug,
                newsletterNumber,
              });
            }

            // Rendered per subscriber, so names and links are filled in here:
            // Resend doesn't fill placeholders inside a property's value
            const psProps: Record<string, string> = {};
            for (const { propertyKey, source } of psProperties) {
              const resolved = await resolveLiquid(source, {
                chart,
                firstName: subscriber.first_name,
                lastName: subscriber.last_name ?? undefined,
                email: subscriber.email,
                engagement,
                asOf,
              });
              psProps[propertyKey] = resolveSubscriberLinks(
                replaceVars(resolved, newsletterTemplateVars(subscriber.first_name, subscriber.id, newsletterNumber)),
                { subscriberId: subscriber.id, slug: raw.slug, newsletterNumber },
              );
            }

            const allProps = { ...dynamicProps, ...derivedProps, ...psProps };

            if (Object.keys(allProps).length > 0) {
              const { error } = await client.contacts.update({
                email: subscriber.email,
                properties: allProps,
              });
              if (error) {
                console.warn(
                  `[schedule] Failed to sync dynamic properties for ${subscriber.email}:`,
                  error,
                );
              }
            }
          }

          emit({ step: 'templates', status: 'done', label: 'Rendering personalized templates', detail: `${subscribers.length} rendered` });

          // Step 3b: Save liquid map + render broadcast HTML
          currentStep = 'render-broadcast';
          emit({ step: 'render-broadcast', status: 'start', label: 'Rendering broadcast' });

          await updateNewsletterIssueLiquidMap(newsletterNumber, newMap);

          const rendered = await renderNewsletterForBroadcastWithHtml(
            newsletterNumber,
            broadcastTemplate,
            { note },
          );
          html = rendered.html;
          subject = rendered.subject;

          emit({ step: 'render-broadcast', status: 'done', label: 'Rendering broadcast', ...(note && { detail: 'Note included' }) });
        } else {
          emit({ step: 'templates', status: 'start', label: 'Rendering template' });
          emit({ step: 'templates', status: 'done', label: 'Rendering template', detail: 'No personalization needed' });

          currentStep = 'render-broadcast';
          emit({ step: 'render-broadcast', status: 'start', label: 'Rendering broadcast' });
          const rendered = await renderNewsletterForBroadcast(newsletterNumber, { note });
          html = rendered.html;
          subject = rendered.subject;
          emit({ step: 'render-broadcast', status: 'done', label: 'Rendering broadcast', ...(note && { detail: 'Note included' }) });
        }

        // Step 5: Resolve the audience segment(s) — one broadcast goes to each.
        // Test mode always uses an ephemeral segment with only the test subscriber —
        // a persistent segment would send the broadcast to ALL its contacts.
        currentStep = 'segment';
        const targets: BroadcastTarget[] = [];

        if (isTest) {
          emit({ step: 'segment', status: 'start', label: 'Creating test segment' });
          await removeEphemeralSegments();
          const segmentName = `newsletter_${newsletterNumber}_test_${Date.now()}`;
          const { data: segmentData, error: segmentError } = await client.segments.create({ name: segmentName });
          if (segmentError || !segmentData) {
            throw new Error(`Failed to create segment: ${JSON.stringify(segmentError)}`);
          }
          targets.push({ segmentId: segmentData.id, newsletterSegmentId: null, subscribers });
          emit({ step: 'segment', status: 'done', label: 'Creating test segment', detail: segmentName });
        } else if (sendToEveryone) {
          emit({ step: 'segment', status: 'start', label: 'Creating temporary segment' });
          // Leftover test segments would take the place this one needs
          await removeEphemeralSegments();
          const segmentName = `${EVERYONE_SEGMENT_PREFIX}${newsletterNumber}_${Date.now()}`;
          const { data: segmentData, error: segmentError } = await client.segments.create({ name: segmentName });
          if (segmentError || !segmentData) {
            throw new Error(`Failed to create segment: ${JSON.stringify(segmentError)}`);
          }
          unrecordedEveryoneSegmentId = segmentData.id;
          targets.push({ segmentId: segmentData.id, newsletterSegmentId: null, subscribers });
          emit({ step: 'segment', status: 'done', label: 'Creating temporary segment', detail: 'Everyone' });
        } else if (oneOffAudiences.length > 0) {
          for (const { segment, subscribers: segmentSubscribers } of oneOffAudiences) {
            targets.push({
              segmentId: segment.resendSegmentId,
              newsletterSegmentId: segment.id,
              subscribers: segmentSubscribers,
            });
          }
          const label = oneOffAudiences.length === 1 ? 'Using segment' : 'Using segments';
          emit({ step: 'segment', status: 'start', label });
          emit({ step: 'segment', status: 'done', label, detail: oneOffAudiences.map(a => a.segment.name).join(', ') });
        } else if (plan!.kind === 'merge') {
          targets.push({ segmentId: plan!.keep.resendSegmentId, newsletterSegmentId: plan!.keep.id, subscribers });
          emit({ step: 'segment', status: 'start', label: 'Merging segments' });
          emit({
            step: 'segment',
            status: 'done',
            label: 'Merging segments',
            detail: `${plan!.remove.map(s => s.name).join(', ')} → ${plan!.keep.name}`,
          });
        } else if (plan!.kind === 'segment') {
          targets.push({ segmentId: plan!.segment.resendSegmentId, newsletterSegmentId: plan!.segment.id, subscribers });
          emit({ step: 'segment', status: 'start', label: 'Using segment' });
          emit({ step: 'segment', status: 'done', label: 'Using segment', detail: plan!.segment.name });
        } else {
          // new-segment: persistent, so it becomes this cohort's "Next" segment
          const name = autoSegmentName(zonedDateString(scheduledDate!, timezone), newsletterNumber);
          emit({ step: 'segment', status: 'start', label: 'Creating segment' });
          const { data: segmentData, error: segmentError } = await client.segments.create({
            name: `segment_${name}`,
          });
          if (segmentError || !segmentData) {
            throw new Error(`Failed to create segment: ${JSON.stringify(segmentError)}`);
          }
          const saved = await insertNewsletterSegment({
            newsletterId: 1,
            name,
            resendSegmentId: segmentData.id,
            nextIssue: newsletterNumber,
          });
          targets.push({ segmentId: segmentData.id, newsletterSegmentId: saved.id, subscribers });
          emit({ step: 'segment', status: 'done', label: 'Creating segment', detail: name });
        }

        // Step 6: Add the due subscribers to the segment. For an existing
        // segment this adds stragglers who aren't in it yet.
        currentStep = 'segment-contacts';
        emit({ step: 'segment-contacts', status: 'start', label: 'Adding contacts to segment' });
        if (oneOffAudiences.length > 0) {
          // A one-off's audience is each segment's own contacts, so there's nothing to add
          emit({ step: 'segment-contacts', status: 'done', label: 'Adding contacts to segment', detail: 'Not needed (one-off)' });
        } else {
          const target = targets[0];
          const added = await addEmailsToSegment(
            target.segmentId,
            subscribers.map(s => s.email),
            (current, total) => emit({
              step: 'segment-contacts',
              status: 'progress',
              label: 'Adding contacts to segment',
              current,
              total,
            }),
          );
          if (added === 0) {
            throw new Error('No contacts could be added to segment');
          }
          target.contactCount = added;
          emit({ step: 'segment-contacts', status: 'done', label: 'Adding contacts to segment', detail: `${added} added` });
        }

        // Merge: the kept segment now holds everyone, so drop the others
        if (!isTest && plan?.kind === 'merge') {
          for (const seg of plan.remove) {
            await removeNewsletterSegment(seg);
          }
        }

        // Step 7: Create a broadcast per target. Each real broadcast is recorded
        // as soon as it exists, so if a later one fails, every broadcast already
        // scheduled in Resend has a schedule row and can be cancelled.
        currentStep = 'broadcast';
        const broadcastLabel = targets.length === 1 ? 'Creating broadcast' : 'Creating broadcasts';
        emit({ step: 'broadcast', status: 'start', label: broadcastLabel });

        const { from, replyTo } = getBroadcastSender();
        const broadcastName = `${isTest ? '[TEST] ' : ''}${raw.oneOff ? issueLabel(newsletterNumber, true) : `Newsletter #${newsletterNumber}`} — ${(scheduledDate ?? new Date()).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        const broadcastIds: string[] = [];
        const scheduleIds: number[] = [];
        let contactCount = 0;

        for (let i = 0; i < targets.length; i++) {
          const target = targets[i];
          if (targets.length > 1) {
            emit({ step: 'broadcast', status: 'progress', label: broadcastLabel, current: i + 1, total: targets.length });
          }
          const { data: broadcastData, error: broadcastError } = await client.broadcasts.create({
            name: broadcastName,
            segmentId: target.segmentId,
            from,
            replyTo,
            subject,
            html,
            send: true,
            ...(scheduledDate && { scheduledAt: scheduledDate.toISOString() }),
          });
          if (broadcastError || !broadcastData) {
            throw new Error(`Failed to create broadcast: ${JSON.stringify(broadcastError)}`);
          }
          const broadcastId = broadcastData.id;
          broadcastIds.push(broadcastId);
          const targetCount = target.contactCount ?? target.subscribers.length;
          contactCount += targetCount;

          if (!isTest) {
            for (const subscriber of target.subscribers) {
              await recordEmailSend({
                subscriberId: subscriber.id,
                emailType: `newsletter_${newsletterNumber}`,
                category: 'newsletter',
                resendBroadcastId: broadcastId,
              });
            }
            const schedule = await insertNewsletterSchedule({
              newsletterNum: newsletterNumber,
              kind: sendToEveryone ? 'everyone' : 'broadcast',
              broadcastId,
              segmentId: target.segmentId,
              newsletterSegmentId: target.newsletterSegmentId,
              resendEmailIds: null,
              scheduledAt: scheduledDate!,
              subscriberCount: targetCount,
            });
            scheduleIds.push(schedule.id);
            unrecordedEveryoneSegmentId = null;
          }
        }
        emit({ step: 'broadcast', status: 'done', label: broadcastLabel, detail: broadcastIds.join(', ') });

        // Step 8: Records were written with each broadcast (skipped in test mode)
        currentStep = 'records';
        emit({ step: 'records', status: 'start', label: 'Recording schedule' });
        emit({ step: 'records', status: 'done', label: 'Recording schedule', ...(isTest && { detail: 'Skipped (test)' }) });

        if (isTest) {
          console.log(
            `[schedule] TEST: Newsletter #${newsletterNumber} sent as broadcast ${broadcastIds[0]} to ${testEmail},${contactCount} contacts`,
          );
        } else {
          console.log(
            `[schedule] Newsletter #${newsletterNumber} scheduled as broadcast(s) ${broadcastIds.join(', ')} for ${scheduledDate!.toISOString()}, ${contactCount} contacts`,
          );
        }

        emit({
          step: 'complete',
          result: {
            scheduleIds,
            kind: sendToEveryone ? 'everyone' : 'broadcast',
            broadcastIds,
            contactCount,
            scheduledAt: (scheduledDate ?? new Date()).toISOString(),
          },
        });
      } catch (error) {
        console.error('[admin/newsletters/schedule] Error:', error);
        // Nothing was scheduled, so don't leave the temporary segment holding
        // one of Resend's few segments
        if (unrecordedEveryoneSegmentId) {
          await removeEveryoneSegment(unrecordedEveryoneSegmentId);
        }
        emit({
          step: 'error',
          error: error instanceof Error ? error.message : 'Internal server error',
          failedStep: currentStep,
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson',
      'Cache-Control': 'no-cache',
      'Transfer-Encoding': 'chunked',
    },
  });
}

/** A segment one broadcast goes to, and who it reaches. */
interface BroadcastTarget {
  /** Resend segment id */
  segmentId: string;
  /** The persistent newsletter_segments row, or null for a test segment */
  newsletterSegmentId: number | null;
  subscribers: Subscriber[];
  /** Contacts actually added to the segment, when that step ran (series sends) */
  contactCount?: number;
}

/**
 * Delete leftover ephemeral test segments (newsletter_* / broadcast_*) so test
 * sends stay within Resend's segment limit. Persistent segments use segment_*.
 */
async function removeEphemeralSegments(): Promise<void> {
  const client = getResendClient();
  const { data, error } = await client.segments.list();
  if (error || !data) {
    console.warn('[schedule] Failed to list segments for cleanup:', error);
    return;
  }
  for (const seg of data.data) {
    if (seg.name.startsWith('newsletter_') || seg.name.startsWith('broadcast_')) {
      const { error: removeError } = await client.segments.remove(seg.id);
      if (removeError) {
        // Cleanup is best-effort; a leftover test segment doesn't affect the send
        console.warn(`[schedule] Failed to remove ephemeral segment ${seg.id}:`, removeError);
      }
    }
  }
}

/**
 * Small cohort path: render the issue for each subscriber and schedule it as an
 * individual email at the send time. No segment or broadcast is involved; the
 * subscribers are found again by next_step for the following issue.
 */
async function scheduleDirectSends(
  emit: (event: ScheduleEvent) => void,
  setStep: (step: ScheduleStepId) => void,
  opts: {
    newsletterNumber: number;
    subscribers: Subscriber[];
    scheduledDate: Date;
    note?: string;
    /** Time-dependent values are as of this moment */
    asOf: Date;
  },
): Promise<void> {
  const { newsletterNumber, subscribers, scheduledDate, note, asOf } = opts;
  const emailLabel = `newsletter_${newsletterNumber}`;

  for (const [step, label] of [
    ['contact-properties', 'Syncing contact properties'],
    ['render-broadcast', 'Rendering broadcast'],
    ['segment', 'Creating segment'],
    ['segment-contacts', 'Adding contacts to segment'],
  ] as const) {
    emit({ step, status: 'done', label, detail: `Not needed (${subscribers.length} direct)` });
  }

  setStep('templates');
  emit({ step: 'templates', status: 'start', label: 'Rendering personalized emails' });
  const rendered: { subscriber: Subscriber; subject: string; html: string }[] = [];
  for (let i = 0; i < subscribers.length; i++) {
    const subscriber = subscribers[i];
    emit({ step: 'templates', status: 'progress', label: 'Rendering personalized emails', current: i + 1, total: subscribers.length });
    const chart = subscriber.chart?.chart ? parseChartRecordForEmail(subscriber.chart) : null;
    const issue = await getNewsletterIssue(newsletterNumber, subscriber.first_name, chart, subscriber.id, null, asOf);
    if (!issue) {
      throw new Error(`Failed to build newsletter #${newsletterNumber} for ${subscriber.email}`);
    }
    rendered.push({
      subscriber,
      subject: issue.subject,
      html: renderNewsletterEmail({
        bodyHtml: issue.bodyHtml,
        unsubscribeUrl: buildUnsubscribeUrl(subscriber.unsub_token, emailLabel),
        ps: issue.ps,
        preview: issue.preview,
        note,
        oneOff: issue.oneOff,
        library: { subscriberId: subscriber.id, newsletterNumber },
        share: { slug: issue.slug, newsletterNumber },
      }),
    });
  }
  emit({
    step: 'templates',
    status: 'done',
    label: 'Rendering personalized emails',
    detail: `${rendered.length} rendered${note ? ', note included' : ''}`,
  });

  setStep('broadcast');
  emit({ step: 'broadcast', status: 'start', label: 'Scheduling individual emails' });
  const { from, replyTo } = getBroadcastSender();
  const sent: { subscriberId: string; emailId: string }[] = [];
  for (let i = 0; i < rendered.length; i++) {
    const { subscriber, subject, html } = rendered[i];
    emit({ step: 'broadcast', status: 'progress', label: 'Scheduling individual emails', current: i + 1, total: rendered.length });
    const result = await sendNewsletterEmail({
      to: formatEmailRecipient(subscriber.first_name, subscriber.last_name, subscriber.email),
      subject,
      html,
      unsubToken: subscriber.unsub_token,
      emailLabel,
      from,
      replyTo,
      scheduledAt: scheduledDate.toISOString(),
    });
    if (result.success && result.id) {
      sent.push({ subscriberId: subscriber.id, emailId: result.id });
    }
  }
  if (sent.length === 0) {
    throw new Error('No emails could be scheduled');
  }
  emit({ step: 'broadcast', status: 'done', label: 'Scheduling individual emails', detail: `${sent.length} scheduled` });

  setStep('records');
  emit({ step: 'records', status: 'start', label: 'Recording schedule' });
  for (const { subscriberId, emailId } of sent) {
    await recordEmailSend({
      subscriberId,
      emailType: emailLabel,
      category: 'newsletter',
      resendEmailId: emailId,
    });
  }
  const schedule = await insertNewsletterSchedule({
    newsletterNum: newsletterNumber,
    kind: 'direct',
    broadcastId: null,
    segmentId: null,
    newsletterSegmentId: null,
    resendEmailIds: sent.map(s => s.emailId),
    scheduledAt: scheduledDate,
    subscriberCount: sent.length,
  });
  emit({ step: 'records', status: 'done', label: 'Recording schedule' });

  console.log(
    `[schedule] Newsletter #${newsletterNumber} scheduled as ${sent.length} direct email(s) for ${scheduledDate.toISOString()}`,
  );

  emit({
    step: 'complete',
    result: {
      scheduleIds: [schedule.id],
      kind: 'direct',
      broadcastIds: [],
      contactCount: sent.length,
      scheduledAt: scheduledDate.toISOString(),
    },
  });
}
