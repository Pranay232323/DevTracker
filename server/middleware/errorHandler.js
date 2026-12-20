function errorHandler(error, _req, res, _next) {
  const statusCode = error.statusCode || error.status || 500;
  const isClientError = statusCode >= 400 && statusCode < 500;

  if (statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    status: "error",
    message:
      error.type === "entity.parse.failed"
        ? "Invalid JSON request body"
        : statusCode >= 500
          ? "Internal server error"
          : error.message,
    ...(isClientError && error.details ? { errors: error.details } : {}),
  });
}

module.exports = errorHandler;
