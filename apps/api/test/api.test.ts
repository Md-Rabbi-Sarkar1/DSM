import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express, { type Express } from "express";
import app from "../src/app.js";
import { errorHandler } from "../src/middleware/error-handler.js";

async function withServer(
  application: Express,
  run: (baseUrl: string) => Promise<void>
): Promise<void> {
  const server = createServer(application);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const address = server.address();
  assert.ok(address && typeof address !== "string");

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
}

test("health endpoint returns a running status", async () => {
  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/health`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
  });
});

test("unknown routes return a consistent 404 response", async () => {
  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/missing`);

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      error: {
        code: "NOT_FOUND",
        message: "Route not found"
      }
    });
  });
});

test("production errors do not expose internal details or stack traces", async () => {
  const errorApp = express();
  errorApp.get("/failure", (_req, _res, next) => {
    next(new Error("sensitive internal detail"));
  });
  errorApp.use(errorHandler);

  const previousNodeEnv = process.env.NODE_ENV;
  const previousConsoleError = console.error;
  process.env.NODE_ENV = "production";
  console.error = () => {};

  try {
    await withServer(errorApp, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/failure`);
      const body = await response.json();

      assert.equal(response.status, 500);
      assert.deepEqual(body, {
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Internal server error"
        }
      });
    });
  } finally {
    console.error = previousConsoleError;

    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousNodeEnv;
    }
  }
});
