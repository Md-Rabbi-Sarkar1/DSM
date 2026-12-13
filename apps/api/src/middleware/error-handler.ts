import type { ErrorRequestHandler } from "express";
import { ApiError } from "../errors/api-error.js";

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  const error =
    err instanceof Error ? err : new Error("An unknown error occurred");

  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message
      }
    });
    return;
  }

  console.error("Unhandled API error:", error);

  const isDevelopment = process.env.NODE_ENV === "development";

  res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: isDevelopment ? error.message : "Internal server error",
      ...(isDevelopment && error.stack ? { stack: error.stack } : {})
    }
  });
};
