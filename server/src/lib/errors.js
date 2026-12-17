/**
 * Errors the API reports to clients. Anything else is treated as an unexpected 500
 * and its details are never sent to the client.
 * Response shape: { error: { code, message, details? } }
 */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found`);
export const badRequest = (message, details) => new AppError(400, 'VALIDATION_ERROR', message, details);
