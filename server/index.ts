import { MastraServer } from "@mastra/express";
import express, {
  type Express,
  type Request,
  type RequestHandler,
  type Response,
} from "express";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createServer as createViteServer, type ViteDevServer } from "vite";
import { readRuntimeConfig } from "./config-store.js";
import { readJsonFile, writeJsonFile } from "./json-store.js";
import { appendJsonlFile, readJsonlFile } from "./jsonl-store.js";
import { mastra } from "./mastra/index.js";
import { resolveDataDir } from "./resolve-data-dir.js";

// Local development may override provider settings through .env.
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const apiPrefix = "/api";
const agentPrefix = "/api/agent";
const maxPortAttempts = 10;
const isProduction = process.env.NODE_ENV === "production";
const chatsFileName = "chats.json";
const chatTitleMaxLength = 40;

type ChatRole = "user" | "assistant";

type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
};

type ChatRecord = {
  id: string;
  title: string;
  createdAt: string;
};

type ChatDetail = ChatRecord & {
  messages: ChatMessage[];
};

function createChatMessage(role: ChatRole, content: string): ChatMessage {
  return {
    id: randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
  };
}

function toChatRecord(chat: ChatRecord): ChatRecord {
  return { id: chat.id, title: chat.title, createdAt: chat.createdAt };
}

function messagesPath(chatId: string): string {
  return join(resolveDataDir(), "chats", `${chatId}.jsonl`);
}

async function readChats(): Promise<ChatRecord[]> {
  const chats = await readJsonFile<ChatRecord[]>(
    join(resolveDataDir(), chatsFileName),
    [],
  );

  return chats.map(toChatRecord);
}

async function writeChats(chats: ChatRecord[]): Promise<void> {
  await writeJsonFile(join(resolveDataDir(), chatsFileName), chats);
}

async function readChatMessages(chatId: string): Promise<ChatMessage[]> {
  return readJsonlFile<ChatMessage>(messagesPath(chatId));
}

function readMessageText(body: unknown): string {
  if (
    typeof body === "object" &&
    body !== null &&
    "message" in body &&
    typeof (body as { message?: unknown }).message === "string"
  ) {
    return (body as { message: string }).message.trim();
  }

  return "";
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

  // Registration order is fixed: JSON parser, then Mastra, then Vite, then SPA fallback.
  // Middleware registered after init() does not apply to Mastra routes.
  app.use(express.json({ limit: "10mb" }));

  const mastraServer = new MastraServer({ app, mastra, prefix: agentPrefix });
  await mastraServer.init();

  app.get(`${apiPrefix}/health`, (_request: Request, response: Response) => {
    response.json({ status: "ok" });
  });

  app.get(
    `${apiPrefix}/chats`,
    async (_request: Request, response: Response) => {
      const chats = await readChats();

      response.json(chats);
    },
  );

  app.get(
    `${apiPrefix}/chats/:chatId`,
    async (request: Request, response: Response) => {
      const chats = await readChats();
      const chat = chats.find((item) => item.id === request.params.chatId);

      if (chat === undefined) {
        response.status(404).json({ error: "chat not found" });
        return;
      }

      const detail: ChatDetail = {
        ...chat,
        messages: await readChatMessages(chat.id),
      };

      response.json(detail);
    },
  );

  app.post(
    `${apiPrefix}/chats`,
    async (request: Request, response: Response) => {
      const message = readMessageText(request.body);

      if (message.length === 0) {
        response.status(400).json({ error: "message is required" });
        return;
      }

      const chats = await readChats();
      const chat: ChatRecord = {
        id: randomUUID(),
        title: message.slice(0, chatTitleMaxLength),
        createdAt: new Date().toISOString(),
      };
      const chatMessage = createChatMessage("user", message);

      await appendJsonlFile(messagesPath(chat.id), chatMessage);
      await writeChats([chat, ...chats]);
      response.status(201).json({ ...chat, messages: [chatMessage] });
    },
  );

  app.post(
    `${apiPrefix}/chats/:chatId/messages`,
    async (request: Request, response: Response) => {
      const message = readMessageText(request.body);

      if (message.length === 0) {
        response.status(400).json({ error: "message is required" });
        return;
      }

      const chats = await readChats();
      const chat = chats.find((item) => item.id === request.params.chatId);

      if (chat === undefined) {
        response.status(404).json({ error: "chat not found" });
        return;
      }

      const chatMessage = createChatMessage("user", message);

      await appendJsonlFile(messagesPath(chat.id), chatMessage);
      response.status(201).json(chatMessage);
    },
  );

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
