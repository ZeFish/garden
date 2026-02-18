/**
 * Standardized error handling for Standard Framework
 * Provides consistent error responses, logging, and security
 */

import Log from "@stnd/log";

const log = Log({ scope: "errors" });

/**
 * Standard error codes
 */
export const ErrorCodes = {
  // Authentication errors (401)
  AUTH_REQUIRED: "AUTH_REQUIRED",
  AUTH_INVALID: "AUTH_INVALID",
  AUTH_EXPIRED: "AUTH_EXPIRED",

  // Authorization errors (403)
  FORBIDDEN: "FORBIDDEN",
  INSUFFICIENT_PERMISSIONS: "INSUFFICIENT_PERMISSIONS",

  // Validation errors (400)
  VALIDATION_FAILED: "VALIDATION_FAILED",
  INVALID_INPUT: "INVALID_INPUT",
  MISSING_REQUIRED_FIELD: "MISSING_REQUIRED_FIELD",
  INVALID_FORMAT: "INVALID_FORMAT",

  // Resource errors (404, 409)
  NOT_FOUND: "NOT_FOUND",
  ALREADY_EXISTS: "ALREADY_EXISTS",
  CONFLICT: "CONFLICT",

  // Rate limiting (429)
  RATE_LIMIT_EXCEEDED: "RATE_LIMIT_EXCEEDED",

  // Server errors (500, 503)
  INTERNAL_ERROR: "INTERNAL_ERROR",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  DATABASE_ERROR: "DATABASE_ERROR",

  // Business logic errors (400)
  INVALID_OPERATION: "INVALID_OPERATION",
  QUOTA_EXCEEDED: "QUOTA_EXCEEDED",
};

/**
 * Application error class with metadata
 */
export class AppError extends Error {
  constructor(code, message, statusCode = 500, details = null) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.timestamp = new Date().toISOString();
  }

  /**
   * Convert to JSON response
   */
  toJSON() {
    const response = {
      success: false,
      error: {
        code: this.code,
        message: this.message,
        timestamp: this.timestamp,
      },
    };

    // Include details only if they exist
    if (this.details) {
      response.error.details = this.details;
    }

    return response;
  }
}

/**
 * Predefined error creators
 */
export const Errors = {
  // Authentication errors
  authRequired: (message = "Authentication required") =>
    new AppError(ErrorCodes.AUTH_REQUIRED, message, 401),

  authInvalid: (message = "Invalid credentials") =>
    new AppError(ErrorCodes.AUTH_INVALID, message, 401),

  authExpired: (message = "Session expired. Please login again") =>
    new AppError(ErrorCodes.AUTH_EXPIRED, message, 401),

  // Authorization errors
  forbidden: (message = "Access forbidden") =>
    new AppError(ErrorCodes.FORBIDDEN, message, 403),

  insufficientPermissions: (message = "Insufficient permissions") =>
    new AppError(ErrorCodes.INSUFFICIENT_PERMISSIONS, message, 403),

  // Validation errors
  validationFailed: (message, details = null) =>
    new AppError(ErrorCodes.VALIDATION_FAILED, message, 400, details),

  invalidInput: (field, message = `Invalid ${field}`) =>
    new AppError(ErrorCodes.INVALID_INPUT, message, 400, { field }),

  missingField: (field) =>
    new AppError(
      ErrorCodes.MISSING_REQUIRED_FIELD,
      `Missing required field: ${field}`,
      400,
      { field },
    ),

  invalidFormat: (field, expectedFormat) =>
    new AppError(
      ErrorCodes.INVALID_FORMAT,
      `Invalid format for ${field}. Expected: ${expectedFormat}`,
      400,
      { field, expectedFormat },
    ),

  // Resource errors
  notFound: (resource = "Resource") =>
    new AppError(ErrorCodes.NOT_FOUND, `${resource} not found`, 404),

  alreadyExists: (resource = "Resource") =>
    new AppError(ErrorCodes.ALREADY_EXISTS, `${resource} already exists`, 409),

  conflict: (message = "Resource conflict") =>
    new AppError(ErrorCodes.CONFLICT, message, 409),

  // Rate limiting
  rateLimitExceeded: (resetAt) =>
    new AppError(
      ErrorCodes.RATE_LIMIT_EXCEEDED,
      "Too many requests. Please try again later.",
      429,
      { resetAt },
    ),

  // Server errors
  internalError: (message = "An unexpected error occurred") =>
    new AppError(ErrorCodes.INTERNAL_ERROR, message, 500),

  serviceUnavailable: (message = "Service temporarily unavailable") =>
    new AppError(ErrorCodes.SERVICE_UNAVAILABLE, message, 503),

  databaseError: (message = "Database operation failed") =>
    new AppError(ErrorCodes.DATABASE_ERROR, message, 500),

  // Business logic errors
  invalidOperation: (message) =>
    new AppError(ErrorCodes.INVALID_OPERATION, message, 400),

  quotaExceeded: (quotaType, limit) =>
    new AppError(
      ErrorCodes.QUOTA_EXCEEDED,
      `${quotaType} quota exceeded. Limit: ${limit}`,
      400,
      { quotaType, limit },
    ),
};

/**
 * Create a standardized error response
 * @param {Object} body - Response body
 * @param {number} status - HTTP status code
 * @returns {Response} Response with security headers
 */
function createErrorResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "X-XSS-Protection": "1; mode=block",
    },
  });
}

/**
 * Error handler middleware for API routes
 * @param {Error} error - Error object
 * @param {Request} request - Original request
 * @param {Object} context - Additional context for logging
 * @returns {Response} Formatted error response
 */
export function handleError(error, request = null, context = {}) {
  // Log the error with context
  const logContext = {
    ...context,
    url: request?.url,
    method: request?.method,
    timestamp: new Date().toISOString(),
  };

  // Handle AppError instances
  if (error instanceof AppError) {
    // Don't log validation errors at error level
    if (error.statusCode < 500) {
      log.warn(`Client error: ${error.code} - ${error.message}`, logContext);
    } else {
      log.error(`Server error: ${error.code} - ${error.message}`, logContext);
    }

    return createErrorResponse(error.toJSON(), error.statusCode);
  }

  // Handle validation errors from security module
  if (error.message && error.message.includes("validation")) {
    log.warn(`Validation error: ${error.message}`, logContext);
    return createErrorResponse(
      Errors.validationFailed(error.message).toJSON(),
      400,
    );
  }

  // Handle rate limit errors
  if (error.message && error.message.includes("rate limit")) {
    log.warn(`Rate limit exceeded`, logContext);
    return createErrorResponse(
      Errors.rateLimitExceeded(Date.now() + 15 * 60 * 1000).toJSON(),
      429,
    );
  }

  // Handle database errors
  if (
    error.message &&
    (error.message.includes("database") || error.message.includes("D1"))
  ) {
    log.error(`Database error: ${error.message}`, {
      ...logContext,
      stack: error.stack,
    });
    return createErrorResponse(
      Errors.databaseError(
        "Database operation failed. Please try again.",
      ).toJSON(),
      500,
    );
  }

  // Handle unknown errors (don't expose internal details)
  log.error(`Unhandled error: ${error.message}`, {
    ...logContext,
    stack: error.stack,
    errorName: error.name,
  });

  return createErrorResponse(
    Errors.internalError(
      "An unexpected error occurred. Please try again.",
    ).toJSON(),
    500,
  );
}

/**
 * Try-catch wrapper for async route handlers
 * Automatically handles errors with consistent formatting
 *
 * @param {Function} handler - Async route handler function
 * @returns {Function} Wrapped handler with error handling
 *
 * @example
 * export const POST = withErrorHandling(async ({ request, locals }) => {
 *   // Your logic here
 *   return new Response(JSON.stringify({ success: true }));
 * });
 */
export function withErrorHandling(handler) {
  return async (context) => {
    try {
      return await handler(context);
    } catch (error) {
      return handleError(error, context.request, {
        endpoint: context.url?.pathname,
        userId: context.locals?.user?.id,
      });
    }
  };
}

/**
 * Validate required fields in request body
 * @param {Object} body - Request body
 * @param {string[]} requiredFields - Array of required field names
 * @throws {AppError} If any required field is missing
 */
export function validateRequiredFields(body, requiredFields) {
  const missing = [];

  for (const field of requiredFields) {
    if (
      body[field] === undefined ||
      body[field] === null ||
      body[field] === ""
    ) {
      missing.push(field);
    }
  }

  if (missing.length > 0) {
    throw Errors.validationFailed(
      `Missing required fields: ${missing.join(", ")}`,
      { missingFields: missing },
    );
  }
}

/**
 * Assert condition or throw error
 * @param {boolean} condition - Condition to check
 * @param {AppError} error - Error to throw if condition is false
 * @throws {AppError} If condition is false
 */
export function assert(condition, error) {
  if (!condition) {
    throw error;
  }
}

/**
 * Safe async execution with error handling
 * @param {Function} fn - Async function to execute
 * @param {*} fallbackValue - Value to return on error
 * @returns {Promise<*>} Function result or fallback value
 */
export async function tryCatch(fn, fallbackValue = null) {
  try {
    return await fn();
  } catch (error) {
    log.warn(`tryCatch error: ${error.message}`);
    return fallbackValue;
  }
}

/**
 * Format error for logging (safe for production)
 * Removes sensitive information
 * @param {Error} error - Error object
 * @returns {Object} Safe error object for logging
 */
export function formatErrorForLogging(error) {
  const formatted = {
    name: error.name,
    message: error.message,
    timestamp: new Date().toISOString(),
  };

  // Include code if it's an AppError
  if (error instanceof AppError) {
    formatted.code = error.code;
    formatted.statusCode = error.statusCode;
  }

  // Include stack in development only
  if (process.env.NODE_ENV !== "production") {
    formatted.stack = error.stack;
  }

  return formatted;
}

export default {
  ErrorCodes,
  AppError,
  Errors,
  handleError,
  withErrorHandling,
  validateRequiredFields,
  assert,
  tryCatch,
  formatErrorForLogging,
};
