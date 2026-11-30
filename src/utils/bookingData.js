import { TestInbox } from './TestInbox';
import { runId } from './runId';

/**
 * Builds booker data for booking number `n`.
 * Every booking gets its own test-inbox address, so the verification code and the
 * invitation can be read and the booking can be cancelled afterwards.
 * There is no fallback to a real mailbox: such bookings could not be verified or cleaned up.
 */
export async function buildBookingData(n) {
  if (!TestInbox.isEnabled()) {
    throw new Error('No test inbox provider configured. Set EMAIL_PROVIDER=testmail and TESTMAIL_* in .env.');
  }
  const inbox = await TestInbox.forBooking(n);
  return {
    firstName: process.env.BOOKER_FIRST_NAME || 'QA',
    lastName: `${process.env.BOOKER_LAST_NAME || 'Automation'} ${n}`,
    notes: `Automated Playwright test booking #${n} (run ${runId}).`,
    email: inbox.email,
    inboxId: inbox.id,
  };
}
