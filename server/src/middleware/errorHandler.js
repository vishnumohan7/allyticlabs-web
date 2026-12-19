import { AppError } from '../lib/errors.js';
import { reportError } from '../lib/errorReporting.js';

/** Unknown routes → 404 in the standard error shape. */
export function notFoundHandler(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));
}

/**
 * Central error handler. Known errors become { error: { code, message, details? } };
 * anything unexpected is logged with the request id and returned as a generic 500.
 */
// Express recognises error handlers by their four parameters, so `_next` must stay.
export function errorHandler(err, req, res, _next) {
  if (res.headersSent) {
    req.log?.error({ err }, 'Error after response was sent');
    return res.end();
  }

  let error = err;
  if (err?.type === 'entity.parse.failed') error = new AppError(400, 'INVALID_JSON', 'Request body is not valid JSON.');
  else if (err?.type === 'entity.too.large') error = new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.');

  if (error instanceof AppError) {
    if (error.status >= 500) {
      req.log?.error({ err }, error.message);
      reportError(err, { requestId: req.id, method: req.method, route: req.route?.path ?? req.path });
    }
    return res.status(error.status).json({
      error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) },
    });
  }

  req.log?.error({ err }, 'Unhandled error');
  reportError(err, { requestId: req.id, method: req.method, route: req.route?.path ?? req.path });
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side. Please try again later.', requestId: req.id },
  });
}
