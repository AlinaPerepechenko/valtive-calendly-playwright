# Valtive · Calendly booking automation (Playwright + AI agents)

End-to-end tests that open the **valtive.io contact page**, book free 30-minute slots in the
embedded **Calendly** scheduler (**40 different slots** in the final run) and verify the result.
Results go to **Qase TMS**; tests run on **GitHub Actions**.

## Results

40 real bookings were made in one local run; the booking flow was then proven in GitHub Actions
until the free test-inbox quota and the calendar's availability ran out (agreed with the mentor).

| Run | Bookings | Result | Links |
|---|---|---|---|
| GitHub Actions #10 (manual, testmail.app) | #1 | ✅ 5/5 passed (booking + smoke + generated + seed) | [Actions run](https://github.com/AlinaPerepechenko/valtive-calendly-playwright/actions/runs/46692138422) · Qase run 25 |
| GitHub Actions #11 (manual, testmail.app) | #2–#16 | ✅ 15 bookings passed, then the run was stopped: testmail.app's free plan stopped receiving emails (~80/month) | [Actions run](https://github.com/AlinaPerepechenko/valtive-calendly-playwright/actions/runs/46695536148) (results were not sent to Qase because the run was cancelled – since then results are sent in batches of 5) |
| Local run, `npm run test:40` | #1–#40 | ✅ 40 passed in ~34 min | Qase run 9 |
| GitHub Actions #15 (push, after the calendar was closed) | – | ✅ 2 passed, 2 skipped with reason "no free slots" | [Qase public report (run 32)](https://app.qase.io/public/report/0e6eafc57a606a8f6d1d20fcce12c64cb60c44f3) – created automatically by CI |

After these runs Valtive's Calendly closed its availability ("No times in December", January no longer offered),
so no further bookings are possible; the smoke tests now **skip with a clear reason** instead of failing.

## What one booking test does

1. Opens `https://valtive.io/contact/` and picks the first free slot in the Calendly iframe.
   Slots booked earlier in the run are skipped (`SlotLedger`), so every booking gets a different slot;
   the calendar is turned forward when a month is full.
2. Fills the form with a **test inbox** address (testmail.app, one address per booking).
3. Clicks "Schedule Event" and immediately records the slot and the booking for cleanup.
4. If Calendly asks to verify the email, reads the **6-digit code** from the test inbox and enters it.
5. Asserts **one expected outcome** (see below).
6. Checks that the **calendar invitation email** arrived for this booker.
7. Cleanup: the booking is cancelled via the cancellation link in the invitation
   (`CANCEL_AFTER_TEST=true`, or later with the "Cancel test bookings" workflow).

### Expected outcome – why not "You are scheduled"

valtive.io embeds Calendly and, after a booking, **redirects to its own page `/thank-you/`**
("Your call is booked!" / "Check your inbox for a calendar invite."). Calendly's screen
"You are scheduled / A calendar invitation has been sent to your email address." is therefore
never shown on this site. The test asserts the equivalent, deterministically (no either/or branch):

1. **Calendly's own confirmation** – the widget posts `calendly.event_scheduled` to the page
   (captured before the redirect, `ContactPage.listenForCalendlyEvents`);
2. the Valtive **thank-you page** (`ThankYouPage`);
3. the **invitation email** for this booker ("Invitation: QA Automation N and Valtive @ …").

## How the AI agents were used

Agents: [Playwright Test Agents](https://playwright.dev/docs/test-agents), set up for both
GitHub Copilot (`npx playwright init-agents --loop=vscode` → `.github/agents`) and Claude Code
(`--loop=claude` → `.claude/agents`, `.mcp.json`). Copilot Free returned errors, so the agents were run in Claude Code.

| Agent | What it produced | What was kept / changed |
|---|---|---|
| **planner** | [`specs/calendly-booking.md`](specs/calendly-booking.md): 8 scenarios, frame-aware locators, open questions | First attempt hung for ~30 min inside the cross-origin Calendly iframe (`run_code`). Re-run with a short budget and snapshots only – done in ~2 min. Kept as is; open questions moved to their own section. The agent suggested locating the iframe by its title; the page objects keep the more stable `iframe[src*="calendly.com"]`. |
| **generator** | [`tests/generated/happy-path.spec.js`](tests/generated/happy-path.spec.js): scenario 1.1, up to the details form (never submits); human edits are marked in comments | Kept almost unchanged – it reused our fixtures and `hasFreeDays()`. Its live exploration wrongly reported "no free days in January" (snapshot taken before availability loaded); a manual check showed 25 free days and the test passes. The misleading TODO was replaced with a review note. In CI the test failed: Calendly showed 12-hour labels ("10:00 am") while the generated regex expected 24-hour ("10:00") – the planner had listed this as an open question; the regex was relaxed by hand. |
| **healer** | Fixed a heading locator broken on purpose in `ContactPage.js` (`'…meeting'` → `'…call'`) | Fix accepted; the healer only touched the page object, re-ran the test twice. |

**What the agents did not cover, written by hand (pair-programming with an AI assistant):**
the real booking flow – the fixed site header swallowing clicks over the iframe, Calendly's
email verification code read from a test inbox, the anti-bot block, the redirect to `/thank-you/`,
`calendly.event_scheduled`, slot de-duplication across retries and cleanup of real bookings.
The generated test stops before "Schedule Event", so none of these appear in it.

## Tech stack

| What | Tool |
|---|---|
| Test framework | [Playwright Test](https://playwright.dev) (JavaScript) |
| AI agents | Playwright Test Agents: planner · generator · healer |
| Design | Page Object Model + a flow class + custom fixtures |
| Test inboxes | [testmail.app](https://testmail.app) (main) or [MailSlurp](https://www.mailslurp.com) – one class, `EMAIL_PROVIDER` |
| Test management | [Qase](https://qase.io) via `playwright-qase-reporter` |
| CI | GitHub Actions |

## Project structure

```
.claude/agents, .mcp.json    # AI agents for Claude Code
.github/agents               # AI agents for GitHub Copilot
.github/workflows/
  playwright.yml             # tests: smoke on push, bookings on manual dispatch
  cancel-bookings.yml        # manual cleanup of test bookings
specs/calendly-booking.md    # test plan written by the planner agent
src/
  pages/
    ContactPage.js           # valtive.io/contact: form, Calendly iframe, calendly.* messages
    CalendlyWidget.js        # calendar → time → details → verification code
    ThankYouPage.js          # valtive.io/thank-you ("Your call is booked!")
    CancellationPage.js      # calendly.com/cancellations/<id>
  flows/BookingFlow.js       # submit + verification code + outcome (no assertions)
  fixtures/fixtures.js       # contactPage, calendly, thankYouPage, cancellationPage, bookingFlow, bookingCleanup
  utils/
    TestInbox.js             # testmail.app | MailSlurp: address per booking, code, invitation, cancel link
    bookingData.js           # booker data (test inbox address is required)
    SlotLedger.js            # slots booked in this run (file: survives worker restarts)
    waitForAny.js            # one report step waiting for one of several outcomes (page + iframe)
    globalSetup.js           # resets the ledger, checks the inbox provider before the run
    runId.js
tests/
  seed.spec.js               # starting point for the agents
  contact-page.spec.js       # smoke checks, no bookings
  generated/happy-path.spec.js   # generated by the generator agent, no bookings
  booking/calendly-booking.spec.js   # N real bookings (BOOKING_COUNT)
  cleanup/cancel-active-bookings.spec.js   # on demand: cancel all active test bookings
scripts/                     # inbox helpers (list emails; MailSlurp inbox creation/check)
```

## Setup

```bash
npm install
npx playwright install chromium
cp .env.example .env    # testmail.app API key + namespace, Qase token
```

## Running

```bash
npx playwright test tests/contact-page.spec.js tests/generated   # no bookings
npm run test:one -- --headed      # 1 real booking
npm run test:40                   # 40 real bookings
npm run bookings:cancel           # cancel all active test bookings
npm run inboxes:list              # newest emails in the test inboxes
npm run report                    # HTML report
```

`VIDEO=on` records every test (not only failed ones).

## CI (GitHub Actions)

- **push / pull request** → smoke tests and the generated test only (no real bookings).
- **Actions → Playwright Tests → Run workflow** → `booking_count` (e.g. `1`, `40`) and
  `cancel_after_test`. Results are uploaded to Qase; the HTML report is an artifact.
- **Actions → Cancel test bookings → Run workflow** → cancels all active test bookings
  (testmail.app keeps emails for 1 day on the free plan – run within 24 hours).

Repository secrets: `TESTMAIL_API_KEY`, `TESTMAIL_NAMESPACE`, `QASE_TESTOPS_API_TOKEN`, `QASE_TESTOPS_PROJECT`.

## Findings during development

- **Calendly anti-bot (Stytch)**: some automated sessions are rejected —
  `POST /api/booking/invitees` → 400 `stytch_block_verdict: true`; others get an
  **email verification code** step, handled via the test inbox.
- **Fixed site header over the iframe**: Playwright checks overlapping elements only inside the
  iframe, so a click on Calendly's "Next" landed on the header's "Services" link
  (`ContactPage.unpinHeader`).
- The 6 code "boxes" are **one input** `name="verification_code"`.
- The invitation is sent by Valtive's calendar ("Test Squad"), not by Calendly.
- **Email capacity**: every booking needs 2 emails (code + invitation). MailSlurp's free plan stopped
  receiving after 50 emails, so the inboxes were moved to **testmail.app** by changing only `TestInbox.js`.
- **Our own bookings change the test data**: 40 bookings filled the current month and the smoke test
  failed in CI → the tests now look ahead for a month with free days.
- Calendly offers slots only ~2 months ahead (next-month button is disabled after that).
- **Test-inbox quotas are part of the test design**: each booking costs 2 emails (+1 per cancellation,
  and the calendar owner's own cancellations also land in the inboxes). MailSlurp free stopped at 50 emails,
  testmail.app free at ~80 per month – so large CI runs were split by `booking_start` and `email_provider`.
- **No retries for booking tests**: a retry makes another real booking and costs 2 more emails.
- **Qase free plan** allows 2 active runs: a cancelled CI run leaves its Qase run open and blocks the next one;
  results are now sent in batches of 5 (`batch.size`), and CI makes the Qase run public (link in the log).
- **The calendar owner controls the test data**: the booking window ends after ~1–2 months and can be closed;
  tests stop at a disabled "Go to next month" button instead of waiting for it.
- Bookings run **sequentially** (`workers: 1`) so tests don't compete for the same slot.
