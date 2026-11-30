import { test } from '@playwright/test';
import { TestInbox } from '../utils/TestInbox';
import { waitForAny } from '../utils/waitForAny';

/**
 * The booking flow across several page objects:
 * contact page → Calendly widget → (email verification) → Valtive thank-you page.
 * Like page objects, it performs actions and reports what happened; the test makes the assertions.
 */
export class BookingFlow {
  constructor(contactPage, calendly, thankYouPage) {
    this.contactPage = contactPage;
    this.calendly = calendly;
    this.thankYouPage = thankYouPage;
  }

  async open() {
    await this.contactPage.open();
  }

  /** Picks the first free slot not yet booked in this run and opens the details form. */
  async pickSlot(isTaken) {
    return this.calendly.selectFreeSlot(isTaken);
  }

  async fillDetails(booker) {
    await this.calendly.fillDetails(booker);
  }

  /**
   * Clicks "Schedule Event". Returns the moment after which emails count as new
   * (emails from earlier runs are ignored when we read the inbox).
   */
  async submit() {
    const since = new Date(Date.now() - 5_000);
    await this.calendly.schedule();
    return since;
  }

  /**
   * Finishes the booking after "Schedule Event".
   * Calendly may ask to verify the email with a 6-digit code – it is read from the test inbox.
   * Returns 'confirmed' (Valtive thank-you page shown) or 'blocked' (Calendly security block).
   */
  async complete(booker, since) {
    const { verifyEmailHeading, bookingBlocked } = this.calendly;
    const thankYou = this.thankYouPage.heading;

    let result = await waitForAny(
      [verifyEmailHeading, bookingBlocked, thankYou],
      30_000,
      'Wait for Calendly result: verification code / security block / thank-you page'
    );

    if (result === 0) {
      await test.step('Verify email with the code from the test inbox', async () => {
        const code = await TestInbox.waitForVerificationCode(booker.inboxId, since);
        await this.calendly.enterVerificationCode(code);
      });
      result = (await waitForAny([bookingBlocked, thankYou], 30_000, 'Wait for the thank-you page')) + 1;
    }

    return result === 1 ? 'blocked' : 'confirmed';
  }
}
