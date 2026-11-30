import { SlotLedger } from './SlotLedger';
import { TestInbox } from './TestInbox';

// Runs once before all tests.
export default async function globalSetup() {
  // start every run with an empty list of booked slots
  SlotLedger.reset();

  const bookingsRequested = Number(process.env.BOOKING_COUNT ?? 1) > 0 || !!process.env.CLEANUP;

  // Bookings without a test inbox could not pass email verification or be cleaned up → stop early.
  if (!TestInbox.isEnabled()) {
    if (bookingsRequested) {
      throw new Error(
        'Bookings requested, but no test inbox provider is configured.\n' +
          'Set EMAIL_PROVIDER=testmail, TESTMAIL_API_KEY and TESTMAIL_NAMESPACE (or BOOKING_COUNT=0 for smoke tests).'
      );
    }
    return;
  }

  // Fail fast: check the provider once, instead of 40 identical failures.
  await TestInbox.preflight();
}
