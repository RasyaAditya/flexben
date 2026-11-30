/** Error that is safe to show to the user (the message is already user-facing English). */
export class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code || null;
  }
}

export const badRequest = (message) => new ApiError(400, message, 'BAD_REQUEST');
export const unauthorized = (message = 'Invalid session, please reopen the Flexben link') =>
  new ApiError(401, message, 'UNAUTHORIZED');
export const forbidden = (message) => new ApiError(403, message, 'FORBIDDEN');
export const notFound = (message) => new ApiError(404, message, 'NOT_FOUND');
export const conflict = (message) => new ApiError(409, message, 'CONFLICT');
