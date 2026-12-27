import ApiError from "../utils/ApiError.js";

const errorMiddleware = (err, req, res, next) => {
  console.error("API Error:", err);

  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let details = err.details || null;

  if (err.code === "P2002") {
    statusCode = 409;
    message = "A record with this information already exists";
    details = null;
  }

  if (err.code === "P2025") {
    statusCode = 404;
    message = "Requested record was not found";
    details = null;
  }

  if (!(err instanceof ApiError) && statusCode === 500) {
    message = "Internal server error";
    details = null;
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { errors: details } : {}),
  });
};

export default errorMiddleware;