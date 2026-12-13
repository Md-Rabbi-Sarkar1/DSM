import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  const error =
    err instanceof Error ? err : new Error("An unknown error occurred");

  console.error("Unhandled API error:", error);

  if (res.headersSent) {
    next(error);
    return;
  }

  const isDevelopment = process.env.NODE_ENV === "development";

  res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: isDevelopment ? error.message : "Internal server error",
      ...(isDevelopment && error.stack ? { stack: error.stack } : {})
    }
  });
};
