import { MastraServer } from "@mastra/express";
import express, {
  type Express,
  type Request,
  type RequestHandler,
  type Response,
} from "express";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import type { Server } from "node:http";
import { join } from "node:path";
import type { ViteDevServer } from "vite";
import { readRuntimeConfig } from "./config-store.js";
import {
  createApiNotFoundHandler,
  createErrorHandler,
} from "./error-handling.js";
import { mastra } from "./mastra/index.js";
import { resolveDataDir } from "./resolve-data-dir.js";
import { registerApiRoutes } from "./routes/index.js";

const apiPrefix = "/api";
const agentPrefix = "/api/agent";
const maxPortAttempts = 10;
const listenHost = "127.0.0.1";

export interface RunningServer {
  port: number;
  close: () => Promise<void>;
}

function loadEnvironmentFiles(): void {
  const candidates = [
    process.env.RESUME_COPILOT_ENV_FILE,
    join(resolveDataDir(), ".env"),
    join(process.cwd(), ".env"),
  ];
  const loaded = new Set<string>();

  for (const candidate of candidates) {
    if (candidate === undefined || candidate.trim().length === 0) {
      continue;
    }

    if (loaded.has(candidate)) {
      continue;
    }

    loaded.add(candidate);

    if (existsSync(candidate)) {
      process.loadEnvFile(candidate);
    }
  }
}

function resolveDistDir(): string {
  const override = process.env.RESUME_COPILOT_DIST_DIR?.trim();

  return override !== undefined && override.length > 0
    ? override
    : join(process.cwd(), "dist");
}

function isErrorWithCode(error: unknown, code: string): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }

  return (error as { code?: unknown }).code === code;
}

function createSpaFallbackHandler(
  viteDevServer?: ViteDevServer,
): RequestHandler {
  return async (request: Request, response: Response, next) => {
    if (request.method !== "GET" || request.path.startsWith(apiPrefix)) {
      next();
      return;
    }

    try {
      if (viteDevServer !== undefined) {
        const template = await readFile(
          join(process.cwd(), "index.html"),
          "utf8",
        );
        const html = await viteDevServer.transformIndexHtml(
          request.originalUrl,
          template,
        );
        response.status(200).setHeader("Content-Type", "text/html").end(html);
        return;
      }

      response.sendFile(
        join(resolveDistDir(), "index.html"),
        (error?: Error) => {
          if (error !== undefined) {
            next(error);
          }
        },
      );
    } catch (error) {
      if (isErrorWithCode(error, "ENOENT")) {
        next();
        return;
      }

      next(error);
    }
  };
}

export async function createApp(): Promise<Express> {
  const isProduction = process.env.NODE_ENV === "production";
  const app = express();

  // Registration order is fixed: JSON parser, then Mastra, then business API
  // routes, then the API not-found handler, then Vite, then the API error
  // handler. Middleware registered after init() does not apply to Mastra routes.
  app.use(express.json({ limit: "10mb" }));

  const mastraServer = new MastraServer({ app, mastra, prefix: agentPrefix });
  await mastraServer.init();

  registerApiRoutes(app);
  app.use(createApiNotFoundHandler());

  let viteDevServer: ViteDevServer | undefined;

  if (isProduction) {
    app.use(express.static(resolveDistDir()));
  } else {
    const { createServer: createViteServer } = await import("vite");
    viteDevServer = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
    app.use(viteDevServer.middlewares);
  }

  app.use(createSpaFallbackHandler(viteDevServer));
  app.use(createErrorHandler());

  return app;
}

function listenOnPort(
  app: Express,
  port: number,
  host: string,
): Promise<{ port: number; server: Server }> {
  return new Promise((resolve, reject) => {
    const httpServer = app.listen(port, host);

    httpServer.once("listening", () => {
      resolve({ port, server: httpServer });
    });

    httpServer.once("error", (error: NodeJS.ErrnoException) => {
      reject(error);
    });
  });
}

async function listenWithFallback(
  app: Express,
  startPort: number,
  host: string,
): Promise<{ port: number; server: Server }> {
  for (let attempt = 0; attempt < maxPortAttempts; attempt += 1) {
    const candidatePort = startPort + attempt;

    try {
      return await listenOnPort(app, candidatePort, host);
    } catch (error) {
      if (!isErrorWithCode(error, "EADDRINUSE")) {
        throw error;
      }
    }
  }

  throw new Error(
    `No available port from ${startPort} to ${startPort + maxPortAttempts - 1}`,
  );
}

export async function startServer(): Promise<RunningServer> {
  loadEnvironmentFiles();
  const config = await readRuntimeConfig();
  const app = await createApp();
  const { port, server } = await listenWithFallback(
    app,
    config.port,
    listenHost,
  );

  console.log(`Server running at http://${listenHost}:${port}`);

  return {
    port,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

if (process.env.RESUME_COPILOT_EMBEDDED !== "1") {
  startServer().catch((error: unknown) => {
    console.error("Failed to start server", error);
    process.exitCode = 1;
  });
}
