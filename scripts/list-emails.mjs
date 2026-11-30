/**
 * Shows the newest emails of the test inboxes (works for both providers):
 *   npm run inboxes:list
 * testmail.app: all emails of the namespace. MailSlurp: inbox 1 (or: npm run inboxes:list -- 2).
 */
import 'dotenv/config';

const provider = process.env.EMAIL_PROVIDER || 'mailslurp';

if (provider === 'testmail') {
  const url = new URL('https://api.testmail.app/api/json');
  url.search = new URLSearchParams({
    apikey: process.env.TESTMAIL_API_KEY,
    namespace: process.env.TESTMAIL_NAMESPACE,
    limit: '50',
  }).toString();
  const data = await (await fetch(url)).json();
  if (data.result !== 'success') throw new Error(`testmail.app: ${data.message}`);
  console.log(`testmail.app namespace ${process.env.TESTMAIL_NAMESPACE}: ${data.count} emails\n`);
  for (const e of data.emails) {
    console.log(`${new Date(e.timestamp).toISOString()} | ${e.tag} | ${e.subject}`);
  }
} else {
  const { MailSlurp } = await import('mailslurp-client');
  const n = Number(process.argv[2] || 1);
  const ids = (process.env.MAILSLURP_INBOX_IDS || '').split(',').map((s) => s.trim());
  const mailslurp = new MailSlurp({ apiKey: process.env.MAILSLURP_API_KEY });
  const emails = await mailslurp.getEmails(ids[n - 1]);
  emails
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .forEach((e) => console.log(`${e.createdAt} | from: ${e.from} | ${e.subject}`));
}
