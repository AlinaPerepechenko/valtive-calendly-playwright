import { test, expect } from '../../src/fixtures/fixtures';
import { buildBookingData } from '../../src/utils/bookingData';
import { SlotLedger } from '../../src/utils/SlotLedger';
import { TestInbox } from '../../src/utils/TestInbox';

// How many bookings to make: 1 by default, 40 for the final run (BOOKING_COUNT=40)
const BOOKING_COUNT = Number(process.env.BOOKING_COUNT ?? 1);
// First booking number: lets a run continue numbering, e.g. BOOKING_START=26 BOOKING_COUNT=15 → #26..#40
const BOOKING_START = Number(process.env.BOOKING_START || 1);

/**
 * Expected outcome (one, deterministic):
 * valtive.io embeds Calendly and, after a booking, redirects to its own page /thank-you/
 * ("Your call is booked!" / "Check your inbox for a calendar invite."). Calendly's
 * "You are scheduled" screen is therefore never shown on this site. We assert instead:
 *   1. Calendly's own confirmation: the widget posts "calendly.event_scheduled";
 *   2. the Valtive thank-you page;
 *   3. the calendar invitation email for this booker (the real "invitation has been sent").
 */
test.describe('Calendly booking via valtive.io contact page', () => {
  // booking + waiting for 2 emails (code and invitation) takes longer than 90s.
  // No retries: a retry makes another REAL booking and uses 2 more test-inbox emails.
  test.describe.configure({ timeout: 300_000, retries: 0 });

  for (let n = BOOKING_START; n < BOOKING_START + BOOKING_COUNT; n++) {
    const id = String(n).padStart(2, '0');

    test(`Booking #${id}: schedule a free 30-minute slot`, async ({
      page,
      contactPage,
      thankYouPage,
      bookingFlow,
      bookingCleanup,
    }) => {
      const booker = await buildBookingData(n);

      await test.step('Open contact page', async () => {
        await bookingFlow.open();
      });

      const slot = await test.step('Pick a free slot not booked earlier in this run', async () => {
        return bookingFlow.pickSlot((s) => SlotLedger.has(s));
      });
      test.info().annotations.push({ type: 'slot', description: slot });

      await test.step(`Fill booking details (${booker.email})`, async () => {
        await bookingFlow.fillDetails(booker);
      });

      const since = await test.step('Schedule the event', async () => {
        return bookingFlow.submit();
      });
      // Record the booking right away: a retry must not reuse this slot,
      // and the cleanup fixture cancels it even if a later step fails.
      SlotLedger.add(slot);
      bookingCleanup.track({ inboxId: booker.inboxId, since });

      const result = await bookingFlow.complete(booker, since);
      expect(result, 'Calendly security check blocked the booking').toBe('confirmed');

      await test.step('Verify confirmation', async () => {
        await expect
          .poll(() => contactPage.calendlyEventNames(), {
            message: 'Calendly confirmed the booking (calendly.event_scheduled)',
          })
          .toContain('calendly.event_scheduled');
        await expect(page).toHaveURL(/\/thank-you\//);
        await expect(thankYouPage.heading).toBeVisible();
        await expect(thankYouPage.inviteMessage).toBeVisible();
      });

      await test.step('Verify the calendar invitation email arrived', async () => {
        const email = await TestInbox.waitForInvitation(booker.inboxId, since);
        expect(email.subject).toContain(`${booker.firstName} ${booker.lastName} and Valtive`);
      });
    });
  }
});
