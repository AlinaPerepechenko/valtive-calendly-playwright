/**
 * Page Object: https://valtive.io/contact/ (old /contact-valtive/ redirects here)
 * Left side  – Calendly scheduler embedded as an <iframe>.
 * Right side – contact form (protected by hCaptcha).
 */
export class ContactPage {
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Book a free discovery call' });

    // Contact form fields (we check them, but do NOT submit the form:
    // it is protected by hCaptcha and is not part of the booking flow)
    this.nameInput = page.getByLabel(/^name$/i);
    this.emailInput = page.getByLabel(/^email$/i);
    this.messageInput = page.getByLabel(/^message$/i);

    // Everything inside Calendly lives in another document (iframe),
    // so we need a FrameLocator to reach it.
    this.calendlyIframe = page.locator('iframe[src*="calendly.com"]');
    this.calendlyFrame = page.frameLocator('iframe[src*="calendly.com"]');

    // Messages the Calendly widget posts to the page, e.g. "calendly.event_scheduled"
    this.calendlyEvents = [];
  }

  async open() {
    await this.listenForCalendlyEvents();
    await this.page.goto('/contact/');
    await this.unpinHeader();
    await this.calendlyIframe.scrollIntoViewIfNeeded();
  }

  /**
   * The Calendly embed reports its state to the parent page with window.postMessage
   * (calendly.event_type_viewed, calendly.date_and_time_selected, calendly.event_scheduled ...).
   * "calendly.event_scheduled" is Calendly's own confirmation that the booking was created –
   * we record it here because the site redirects to its thank-you page right after it.
   * exposeFunction keeps working after that redirect.
   */
  async listenForCalendlyEvents() {
    await this.page.exposeFunction('__onCalendlyEvent', (name, payload) => {
      this.calendlyEvents.push({ name, payload });
    });
    await this.page.addInitScript(() => {
      window.addEventListener('message', (e) => {
        const data = e.data;
        if (data && typeof data.event === 'string' && data.event.startsWith('calendly.')) {
          window.__onCalendlyEvent(data.event, data.payload || null);
        }
      });
    });
  }

  /** Names of the Calendly messages received so far. */
  calendlyEventNames() {
    return this.calendlyEvents.map((e) => e.name);
  }

  /**
   * The site header is `position: fixed` (73px) and sits ON TOP of the Calendly iframe
   * when the page is scrolled. Playwright checks overlapping elements only inside the
   * iframe, so a click on Calendly's "Next" button could land on the header's
   * "Services" link instead. For the test we let the header scroll away with the page.
   * Calendly itself is not changed.
   */
  async unpinHeader() {
    await this.page.addStyleTag({
      content: 'header.fixed { position: absolute !important; }',
    });
  }
}
