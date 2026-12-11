import { MastraServer } from "@mastra/express";
import express, {
  type Express,
  type Request,
  type RequestHandler,
  type Response,
} from "express";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createServer as createViteServer, type ViteDevServer } from "vite";
import { readRuntimeConfig } from "./config-store.js";
import {
  createApiNotFoundHandler,
  createErrorHandler,
} from "./error-handling.js";
import { mastra } from "./mastra/index.js";
import { registerApiRoutes } from "./routes/index.js";

// Local development may override provider settings through .env.
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const apiPrefix = "/api";
const agentPrefix = "/api/agent";
const maxPortAttempts = 10;
const isProduction = process.env.NODE_ENV === "production";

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
        join(process.cwd(), "dist", "index.html"),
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
    app.use(express.static(join(process.cwd(), "dist")));
  } else {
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

function listenOnPort(app: Express, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const httpServer = app.listen(port);

    httpServer.once("listening", () => {
      resolve(port);
    });

    httpServer.once("error", (error: NodeJS.ErrnoException) => {
      reject(error);
    });
  });
}

async function listenWithFallback(
  app: Express,
  startPort: number,
): Promise<number> {
  for (let attempt = 0; attempt < maxPortAttempts; attempt += 1) {
    const candidatePort = startPort + attempt;

    try {
      return await listenOnPort(app, candidatePort);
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

export async function startServer(): Promise<void> {
  const config = await readRuntimeConfig();
  const app = await createApp();
  const port = await listenWithFallback(app, config.port);

  console.log(`Server running at http://localhost:${port}`);
}

startServer().catch((error: unknown) => {
  console.error("Failed to start server", error);
  process.exitCode = 1;
});
