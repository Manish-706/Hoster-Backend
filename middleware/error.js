// Centralized error handling middleware
module.exports = (err, req, res, next) => {
  console.error(err);

  let statusCode = err.statusCode || 500;
  let errorCode = err.code || 'SERVER_ERROR';
  let message = err.message || 'Server Error';
  let details = err.details || {};

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    errorCode = 'INVALID_ID';
    message = `Resource not found with id of ${err.value}`;
  }

  // Mongoose duplicate key
  if (err.code && err.code === 11000) {
    statusCode = 400;
    errorCode = 'DUPLICATE_ENTRY';
    message = `Duplicate field value entered: ${JSON.stringify(err.keyValue)}`;
    details = err.keyValue;
  }

  // Validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    const errors = Object.values(err.errors).map(e => e.message);
    message = errors.join(', ');
    details = { validation: errors };
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    errorCode = 'UNAUTHORIZED';
    message = 'Invalid token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    errorCode = 'TOKEN_EXPIRED';
    message = 'Token has expired';
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      code: errorCode,
      statusCode,
      details
    }
  });
};