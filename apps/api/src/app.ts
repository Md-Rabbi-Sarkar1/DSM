import express from "express";
import { errorHandler } from "./middleware/error-handler.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { requestLogger } from "./middleware/request-logger.js";
import { healthRouter } from "./routes/health.js";

const app = express();

app.disable("x-powered-by");
app.use(requestLogger);
app.use("/api/v1", healthRouter);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
