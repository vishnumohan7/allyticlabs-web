import pino from 'pino';

/** Structured JSON logs in production; human-readable output in development (if pino-pretty is installed). */
export function createLogger({ level, pretty }) {
  return pino({
    level,
    redact: { paths: ['req.headers.cookie', 'req.headers.authorization', '*.password', '*.SMTP_PASS'], remove: true },
    ...(pretty ? { transport: { target: 'pino-pretty', options: { translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname,req,res,responseTime' } } } : {}),
  });
}
