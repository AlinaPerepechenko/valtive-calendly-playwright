# Calendly Booking on valtive.io/contact

## Application Overview

Plan for booking a 30 Minute Meeting via the Calendly inline widget on https://valtive.io/contact/. The widget is a calendly.com iframe (title "Select a Date & Time - Calendly"). This is a LIVE production page: exploratory and negative scenarios must stop BEFORE clicking "Schedule Event". The final submit belongs only to the existing automated booking test and its cleanup (cancel-bookings). Observed on 2026-11-30 (browser TZ shown as Eastern European Time): December 2026 had no availability; January 2027 had availability (Mon-Sat, Sundays disabled; Jan 30-31 disabled). Jan 4 2027 slots: 10:00-12:30, 14:00-15:30, 21:00, 21:30.

Frame-aware locators: const frame = page.frameLocator('iframe[title="Select a Date & Time - Calendly"]'); Day: frame.getByRole('button', {name: /Times available/}).first(); Next month: frame.getByRole('button', {name: 'Go to next month'}); Prev month: 'Go to previous month'; Time slot: frame.getByRole('button', {name: '10:00'}); Confirm time: frame.getByRole('button', {name: /^Next 10:00/}) (the slot button expands into a 'Next HH:MM' button); Back: frame.getByRole('button', {name: 'Go to previous page'}); Time zone: frame.getByRole('button', {name: /^Time zone/}); Form: frame.getByRole('textbox', {name: 'First name *'}), 'Last name *', 'Email *', 'Add guests' button, notes textbox 'Please share anything that will help prepare for our meeting.', 'Schedule Event' button (DO NOT click in exploratory tests). Headings in iframe: 'Select a Day' (h2), 'Select a Time' (h2), 'Enter Details' (h2), '30 Minute Meeting' (h1). The page also has an hCaptcha iframe for the separate contact form; ignore it.

## Test Scenarios

### 1. Calendly booking widget

**Seed:** `tests/seed.spec.js`

#### 1.1. Happy path up to invitee form (no submit)

**File:** `tests/calendly-booking/happy-path.spec.js`

**Steps:**
  1. Run seed: open https://valtive.io/contact/ and wait for the Calendly calendar
    - expect: Heading 'Book a free discovery call' visible; iframe shows 'Valtive', '30 Minute Meeting', '30 min', 'Select a Day', and a month heading plus time zone button
  2. If the current month has only 'No times available' days, click 'Go to next month' until a day button named '... - Times available' exists (max 2-3 months)
    - expect: At least one enabled day button is found; Sundays remain disabled
  3. Click the first available day
    - expect: Heading 'Select a Time' and 'Duration: 30 min' appear; weekday h1 and full date shown; list of HH:MM buttons shown (24h format)
  4. Click the first time slot (e.g. 10:00)
    - expect: The slot button expands to show a 'Next 10:00' button next to it
  5. Click 'Next 10:00'
    - expect: 'Enter Details' heading appears; summary shows '10:00 - 10:30, Monday, January 4, 2027' and the time zone; fields First name *, Last name *, Email *, 'Add guests', notes textbox, Participant Terms and Privacy links, and a 'Schedule Event' button are visible
  6. STOP. Do not fill the form and do not click 'Schedule Event'
    - expect: No booking is created

#### 1.2. Navigate back from invitee form and time list

**File:** `tests/calendly-booking/back-navigation.spec.js`

**Steps:**
  1. Reach the 'Enter Details' step as in the happy path
    - expect: Form visible
  2. Click 'Go to previous page'
    - expect: Returns to 'Select a Time' list for the same date
  3. Click 'Go to previous page' again
    - expect: Returns to 'Select a Day' calendar

#### 1.3. Month navigation boundaries

**File:** `tests/calendly-booking/month-navigation.spec.js`

**Steps:**
  1. Open the contact page; on the first month displayed, check 'Go to previous month'
    - expect: Previous month button is disabled or not navigable to past dates (unverified)
  2. Click 'Go to next month' until it becomes disabled
    - expect: Observed: January 2027 was the last month; next button disabled (booking window about 2 months)

#### 1.4. Unavailable days are not selectable

**File:** `tests/calendly-booking/unavailable-days.spec.js`

**Steps:**
  1. Locate a day button named like 'Sunday, January 3 - No times available'
    - expect: Button is disabled
  2. Attempt a forced click or keyboard Enter on it
    - expect: No time list appears; calendar stays on 'Select a Day'

#### 1.5. Change selected slot before confirming

**File:** `tests/calendly-booking/change-slot.spec.js`

**Steps:**
  1. Select a day, click 10:00, then click 10:30 without clicking Next
    - expect: The 'Next' button moves to the 10:30 slot; only one Next button exists
  2. Click 'Next 10:30'
    - expect: Summary on the details step shows 10:30 - 11:00
  3. Do not submit
    - expect: No booking created

#### 1.6. Time zone change updates slot list

**File:** `tests/calendly-booking/timezone.spec.js`

**Steps:**
  1. Select a day with times, note slot labels, click the 'Time zone' button and choose a different zone (e.g. UTC)
    - expect: Slot times shift accordingly; details step summary shows the selected zone

#### 1.7. Invitee validation (deferred, safe only on non-production)

**File:** `tests/calendly-booking/invitee-validation.spec.js`

**Steps:**
  1. Do NOT run against production. Clicking 'Schedule Event' with empty fields would be a form submit attempt; only run if a sandbox event type exists
    - expect: Required-field errors for First name, Last name, Email would be expected (unverified)

#### 1.8. Calendly iframe fails to load or is blocked

**File:** `tests/calendly-booking/iframe-load.spec.js`

**Steps:**
  1. Block calendly.com requests via page.route and open /contact/
    - expect: Page still renders; the fallback text 'Would rather not use the scheduler? Email ceo@valtive.io' link (mailto) is visible

## Open questions

1. **Not exercised, only inferred:** the previous-month button on the first month, the time zone picker, back navigation and choosing a different slot. This covers scenarios 1.2, 1.3 (first step), 1.5 and 1.6.
2. **Deliberately not explored:** the "Add guests" expansion, required-field validation messages and the post-booking confirmation.
3. **Availability changes over time:** December 2026 was empty and January 2027 had slots. Tests must page forward instead of hard-coding dates or times. The booking window seemed to end at January 2027 (the next-month button was disabled), so if the whole window is empty there is nothing to book.
4. **Iframe locator:** the title `Select a Date & Time - Calendly` may change with the widget's state. The existing page object ([src/pages/ContactPage.js](../src/pages/ContactPage.js)) uses `iframe[src*="calendly.com"]`, which is more stable, so generated tests should use that.
5. **Slot times** were shown in 24h format in the browser's time zone (Eastern European Time). CI runners in other zones will see different labels.
