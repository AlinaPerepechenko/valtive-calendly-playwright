// spec: specs/calendly-booking.md
// seed: tests/seed.spec.js
import { test, expect } from '../../src/fixtures/fixtures';

test.describe('Calendly booking widget', () => {
  test('Happy path up to invitee form (no submit)', async ({ page, contactPage, calendly }) => {
    // 1. Run the seed: open https://valtive.io/contact/ and wait for the Calendly calendar
    await contactPage.open();
    await calendly.waitForCalendar();
    await expect(page.getByRole('heading', { name: 'Book a free discovery call' })).toBeVisible();
    const frame = page.frameLocator('iframe[src*="calendly.com"]');
    await expect(frame.getByRole('heading', { name: '30 Minute Meeting' })).toBeVisible();
    await expect(frame.getByRole('heading', { name: 'Select a Day' })).toBeVisible();

    // 2. If the current month has no '... - Times available' day, click 'Go to next month' (at most 3 times)
    const availableDays = frame.locator('button[aria-label*="Times available"]:not([disabled]):visible');
    // human edit: the generated loop clicked "Go to next month" even when it was disabled
    // (end of the booking window) and hung until the timeout – use the page object instead
    const found = await calendly.goToMonthWithFreeDays();
    // Note (human review): during generation the agent reported "no free days in January 2027",
    // because its page snapshot was taken before Calendly loaded availability (a separate request).
    // A manual check showed 25 free days; hasFreeDays() waits up to 10s, and the test passes.
    test.skip(!found, 'No free slots in Valtive\'s Calendly booking window (host availability), nothing to check');

    // 3. Click the first available day
    await availableDays.first().click();
    await expect(frame.getByRole('heading', { name: 'Select a Time' })).toBeVisible();
    const timeButtons = frame.locator('button[data-container="time-button"]');
    await expect(timeButtons.first()).toBeVisible();
    // human fix: CI shows 12h labels ("10:00 am"), local runs show 24h ("10:00")
    await expect(timeButtons.first()).toHaveText(/^\d{1,2}:\d{2}(\s?[ap]m)?$/i);

    // 4. Click the first time slot
    await timeButtons.first().click();
    const nextButton = frame.getByRole('button', { name: /^Next \d{1,2}:\d{2}(\s?[ap]m)?$/i });
    await expect(nextButton).toBeVisible();

    // 5. Click 'Next HH:MM'
    await nextButton.click();
    await expect(frame.getByRole('heading', { name: 'Enter Details' })).toBeVisible();
    await expect(frame.getByRole('textbox', { name: /^First name/ })).toBeVisible();
    await expect(frame.getByRole('textbox', { name: /^Last name/ })).toBeVisible();
    await expect(frame.getByRole('textbox', { name: /^Email/ })).toBeVisible();
    await expect(frame.getByRole('button', { name: 'Schedule Event' })).toBeVisible();

    // 6. STOP. Do not fill in the form and do not click 'Schedule Event'
  });
});
