export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const unauthorized = (message = 'Please log in') =>
  new ApiError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'You do not have access to this action') =>
  new ApiError(403, 'FORBIDDEN', message);
export const notFound = (what) => new ApiError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (code, message) => new ApiError(409, code, message);

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.type === 'entity.parse.failed') {
    err = new ApiError(400, 'INVALID_JSON', 'Request body is not valid JSON');
  } else if (err.type === 'entity.too.large') {
    err = new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  } else if (!(err instanceof ApiError) && err.status >= 400 && err.status < 500) {
    err = new ApiError(err.status, 'BAD_REQUEST', 'The request could not be processed');
  }

  if (!(err instanceof ApiError)) {
    console.error(err);
    err = new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong on the server');
  }

  res.status(err.status).json({
    error: { code: err.code, message: err.message, details: err.details },
  });
}
