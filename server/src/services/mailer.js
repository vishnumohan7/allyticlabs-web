/**
 * Outgoing email. When SMTP isn't configured (typical in development), messages are logged
 * instead of sent so the rest of the app behaves the same way.
 */
export async function createMailer(env, logger) {
  if (!env.SMTP_HOST) {
    return {
      enabled: false,
      async send(message) {
        logger.info({ to: message.to, subject: message.subject }, 'Email not sent: SMTP is not configured');
      },
    };
  }

  const { default: nodemailer } = await import('nodemailer');
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  return {
    enabled: true,
    send: (message) => transport.sendMail({ from: env.MAIL_FROM, ...message }),
    verify: () => transport.verify(),
  };
}
