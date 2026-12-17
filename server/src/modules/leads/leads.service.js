import { enquiries, newsletterSubscribers } from '../../db/schema.js';

function enquiryEmail(e) {
  return {
    subject: `New enquiry: ${e.service} — ${e.name}`,
    replyTo: e.email,
    text: [
      `Name:    ${e.name}`,
      `Email:   ${e.email}`,
      `Phone:   ${e.phone ?? '—'}`,
      `Service: ${e.service}`,
      '',
      e.message,
      '',
      `Enquiry ID: ${e.id}`,
    ].join('\n'),
  };
}

export function createLeadsService(db, { mailer, notifyTo, logger }) {
  return {
    /** Stores the enquiry, then emails the team in the background (a mail failure never loses the enquiry). */
    async createEnquiry({ name, email, phone, service, message }, { userAgent } = {}) {
      const [row] = await db
        .insert(enquiries)
        .values({ name, email, phone, service, message, userAgent: userAgent?.slice(0, 500) ?? null })
        .returning({ id: enquiries.id, createdAt: enquiries.createdAt });

      if (notifyTo) {
        mailer
          .send({ to: notifyTo, ...enquiryEmail({ id: row.id, name, email, phone, service, message }) })
          .catch((err) => logger.error({ err, enquiryId: row.id }, 'Failed to send enquiry notification'));
      }
      return row;
    },

    /** Idempotent: re-subscribing an existing (or previously unsubscribed) email just marks it subscribed. */
    async subscribe(email) {
      await db
        .insert(newsletterSubscribers)
        .values({ email })
        .onConflictDoUpdate({ target: newsletterSubscribers.email, set: { status: 'subscribed', unsubscribedAt: null } });
    },
  };
}
