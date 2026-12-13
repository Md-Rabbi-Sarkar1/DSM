import type { RequestHandler } from "express";

export const requestLogger: RequestHandler = (req, res, next) => {
  const startedAt = process.hrtime.bigint();
  const requestPath = req.originalUrl.split("?")[0];

  res.on("finish", () => {
    const elapsedMilliseconds =
      Number(process.hrtime.bigint() - startedAt) / 1_000_000;

    console.info(
      `${req.method} ${requestPath} ${res.statusCode} ${elapsedMilliseconds.toFixed(1)}ms`
    );
  });

  next();
};
