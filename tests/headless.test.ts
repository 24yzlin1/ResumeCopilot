import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { resumePromptVersionList } from "../server/mastra/prompts/resume-prompt.js";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputFile = join(
  projectRoot,
  "tests",
  "out",
  "prompt-version-comparison.json",
);

interface PromptCase {
  group: string;
  question: string;
}

// Model input stays in Chinese; edit tests/cases.json to add or change cases.
async function loadCases(): Promise<PromptCase[]> {
  const raw = await readFile(join(projectRoot, "tests", "cases.json"), "utf8");
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("tests/cases.json should be a non-empty array");
  }

  return parsed.map((entry, index) => {
    if (typeof entry !== "object" || entry === null) {
      throw new Error(`tests/cases.json[${index}] should be an object`);
    }
    const record = entry as Record<string, unknown>;
    if (typeof record.group !== "string" || record.group.trim().length === 0) {
      throw new Error(`tests/cases.json[${index}].group should be a non-empty string`);
    }
    if (
      typeof record.question !== "string" ||
      record.question.trim().length === 0
    ) {
      throw new Error(
        `tests/cases.json[${index}].question should be a non-empty string`,
      );
    }
    return { group: record.group.trim(), question: record.question.trim() };
  });
}

interface Credentials {
  provider: string;
  baseUrl: string;
  model: string;
  apiKey: string;
}

interface ToolCallInfo {
  name: string;
  durationMs?: number;
}

interface StreamOutcome {
  answer: string;
  toolCalls: ToolCallInfo[];
  firstTokenMs: number | null;
  totalMs: number;
}

interface Usage {
  inputTokens: number;
  outputTokens: number;
}

interface ComparisonResult {
  version: string;
  group: string;
  question: string;
  answer: string;
  toolCalls: ToolCallInfo[];
  inputTokens: number;
  outputTokens: number;
  firstTokenMs: number | null;
  totalMs: number;
  error?: string;
}

let activeChild: ChildProcess | undefined;

function killServerProcess(child: ChildProcess): void {
  if (child.pid === undefined || child.exitCode !== null) {
    return;
  }

  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
    return;
  }

  child.kill("SIGKILL");
}

process.once("exit", () => {
  if (activeChild !== undefined) {
    killServerProcess(activeChild);
  }
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    if (activeChild !== undefined) {
      killServerProcess(activeChild);
    }
    process.exit(1);
  });
}

function pickText(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : fallback;
}

async function loadCredentials(): Promise<Credentials | undefined> {
  const envKey = process.env.MODEL_API_KEY?.trim();

  if (envKey !== undefined && envKey.length > 0) {
    return {
      provider: pickText(process.env.MODEL_PROVIDER, "deepseek"),
      baseUrl: pickText(
        process.env.MODEL_BASE_URL,
        "https://api.deepseek.com/v1",
      ),
      model: pickText(process.env.MODEL_NAME, "deepseek-chat"),
      apiKey: envKey,
    };
  }

  try {
    const raw = await readFile(
      join(projectRoot, "data", "config.json"),
      "utf8",
    );
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    if (typeof parsed.apiKey === "string" && parsed.apiKey.trim().length > 0) {
      return {
        provider: pickText(parsed.provider, "deepseek"),
        baseUrl: pickText(
          parsed.baseUrl,
          "https://api.deepseek.com/v1",
        ),
        model: pickText(parsed.model, "deepseek-chat"),
        apiKey: parsed.apiKey.trim(),
      };
    }
  } catch {
    // No local config.json: treat as no live credentials.
  }

  return undefined;
}

function waitForServerUrl(
  child: ChildProcess,
  timeoutMs: number,
): Promise<string> {
  return new Promise((resolveUrl, reject) => {
    let output = "";
    let settled = false;
    let timer: NodeJS.Timeout | undefined;

    const finish = (error: Error | undefined, url?: string): void => {
      if (settled) {
        return;
      }
      settled = true;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      if (error !== undefined) {
        reject(error);
        return;
      }
      if (url !== undefined) {
        resolveUrl(url);
      }
    };

    timer = setTimeout(() => {
      finish(
        new Error(
          `Server startup timed out after ${timeoutMs}ms\n${output.slice(-2000)}`,
        ),
      );
    }, timeoutMs);

    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      output += chunk;
      const match = /Server running at (http:\/\/\S+)/.exec(output);
      if (match?.[1] !== undefined) {
        finish(undefined, match[1]);
      }
    });

    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk: string) => {
      output += chunk;
    });

    child.once("error", (error) => {
      finish(error);
    });

    child.once("exit", (code, signal) => {
      finish(
        new Error(
          `Server exited before startup (code=${String(code)}, signal=${String(signal)})\n${output.slice(-2000)}`,
        ),
      );
    });
  });
}

async function stopServer(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  await new Promise<void>((resolveStop) => {
    const timer = setTimeout(() => {
      killServerProcess(child);
      resolveStop();
    }, 3_000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolveStop();
    });
    killServerProcess(child);
  });
}

async function startServer(options: {
  dataDir: string;
  port: number;
  promptVersion: string;
  credentials: Credentials;
}): Promise<{ baseUrl: string; child: ChildProcess }> {
  await mkdir(options.dataDir, { recursive: true });
  await writeFile(
    join(options.dataDir, "config.json"),
    JSON.stringify(
      {
        provider: options.credentials.provider,
        baseUrl: options.credentials.baseUrl,
        model: options.credentials.model,
        apiKey: options.credentials.apiKey,
      },
      null,
      2,
    ),
    "utf8",
  );

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "production",
    RESUME_COPILOT_DATA_DIR: options.dataDir,
    PORT: String(options.port),
    RESUME_PROMPT_VERSION: options.promptVersion,
  };
  delete env.RESUME_COPILOT_EMBEDDED;

  const child = spawn(
    process.execPath,
    ["--import", "tsx", "server/index.ts"],
    {
      cwd: projectRoot,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  activeChild = child;

  try {
    const baseUrl = await waitForServerUrl(child, 60_000);
    const health = await fetch(`${baseUrl}/api/health`);
    if (!health.ok) {
      throw new Error(`Health check failed with HTTP ${health.status}`);
    }
    return { baseUrl, child };
  } catch (error) {
    await stopServer(child);
    activeChild = undefined;
    throw error;
  }
}

async function createChat(baseUrl: string, message: string): Promise<string> {
  const response = await fetch(`${baseUrl}/api/chats`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message }),
  });
  const envelope = (await response.json()) as {
    code: number;
    payload: { id: string } | null;
  };
  if (envelope.code !== 0 || envelope.payload === null) {
    throw new Error(`create chat failed with code ${envelope.code}`);
  }
  return envelope.payload.id;
}

async function streamAnswer(
  baseUrl: string,
  chatId: string,
  message: string,
): Promise<StreamOutcome> {
  const startedAt = Date.now();
  const response = await fetch(`${baseUrl}/api/chats/${chatId}/stream`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message }),
    signal: AbortSignal.timeout(180_000),
  });
  if (response.status !== 200 || response.body === null) {
    throw new Error(`stream failed with HTTP ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let streamedText = "";
  let doneContent: string | null = null;
  let streamError: string | null = null;
  let firstTokenMs: number | null = null;
  const toolCalls: ToolCallInfo[] = [];
  const pendingTools = new Map<string, ToolCallInfo>();

  const handleBlock = (rawBlock: string): void => {
    let eventName = "message";
    const dataLines: string[] = [];
    for (const rawLine of rawBlock.split("\n")) {
      const line = rawLine.trimEnd();
      if (line.startsWith("event:")) {
        eventName = line.slice("event:".length).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice("data:".length).trim());
      }
    }
    if (dataLines.length === 0) {
      return;
    }
    const data = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
    if (eventName === "text-delta" && typeof data.text === "string") {
      if (firstTokenMs === null) {
        firstTokenMs = Date.now() - startedAt;
      }
      streamedText += data.text;
    } else if (eventName === "tool-call") {
      const info: ToolCallInfo = {
        name: typeof data.name === "string" ? data.name : "unknown",
      };
      if (typeof data.id === "string") {
        pendingTools.set(data.id, info);
      }
      toolCalls.push(info);
    } else if (eventName === "tool-result") {
      if (typeof data.id === "string") {
        const info = pendingTools.get(data.id);
        if (info !== undefined && typeof data.durationMilliseconds === "number") {
          info.durationMs = data.durationMilliseconds;
        }
      }
    } else if (eventName === "done" && typeof data.content === "string") {
      doneContent = data.content;
    } else if (eventName === "error") {
      streamError =
        typeof data.message === "string" ? data.message : "stream error";
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      if (block.trim().length > 0) {
        handleBlock(block);
      }
      boundary = buffer.indexOf("\n\n");
    }
  }
  if (buffer.trim().length > 0) {
    handleBlock(buffer);
  }

  if (streamError !== null) {
    throw new Error(streamError);
  }
  const answer = doneContent ?? streamedText;
  if (answer.trim().length === 0) {
    throw new Error("stream returned empty answer");
  }
  return {
    answer,
    toolCalls,
    firstTokenMs,
    totalMs: Date.now() - startedAt,
  };
}

async function fetchUsage(baseUrl: string, chatId: string): Promise<Usage> {
  const response = await fetch(`${baseUrl}/api/chats/${chatId}/stats`);
  const envelope = (await response.json()) as {
    code: number;
    payload: { inputTokens: number; outputTokens: number } | null;
  };
  if (envelope.code !== 0 || envelope.payload === null) {
    throw new Error(`stats failed with code ${envelope.code}`);
  }
  return {
    inputTokens: envelope.payload.inputTokens,
    outputTokens: envelope.payload.outputTokens,
  };
}

async function saveResults(results: ComparisonResult[]): Promise<string> {
  await mkdir(dirname(outputFile), { recursive: true });
  await writeFile(outputFile, JSON.stringify(results, null, 2), "utf8");
  return outputFile;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function average(values: number[]): number {
  return values.length === 0 ? 0 : Math.round(sum(values) / values.length);
}

function summarize(items: ComparisonResult[]): string {
  const ok = items.filter((item) => item.error === undefined);
  return [
    `cases=${items.length}`,
    `ok=${ok.length}`,
    `inputTokens=${sum(ok.map((item) => item.inputTokens))}`,
    `outputTokens=${sum(ok.map((item) => item.outputTokens))}`,
    `avgInputTokens=${average(ok.map((item) => item.inputTokens))}`,
    `avgOutputTokens=${average(ok.map((item) => item.outputTokens))}`,
    `avgTotalMs=${average(ok.map((item) => item.totalMs))}`,
    `avgFirstTokenMs=${average(
      ok
        .filter((item) => item.firstTokenMs !== null)
        .map((item) => item.firstTokenMs as number),
    )}`,
    `toolCalls=${sum(ok.map((item) => item.toolCalls.length))}`,
  ].join(" ");
}

test(
  "headless prompt version comparison: positive and negative questions",
  { timeout: 2_400_000 },
  async (t) => {
    const credentials = await loadCredentials();
    if (credentials === undefined) {
      console.log(
        "[compare] skipped: no model credentials (MODEL_API_KEY or data/config.json)",
      );
      t.skip("no model credentials available");
      return;
    }

    const tempRoot = await mkdtemp(join(tmpdir(), "resume-copilot-compare-"));
    const promptCases = await loadCases();
    const results: ComparisonResult[] = [];
    const failures: string[] = [];

    console.log(
      `[compare] model=${credentials.provider}/${credentials.model} versions=${resumePromptVersionList.join(",")} questions=${promptCases.length}`,
    );
    console.log(
      `[compare] groups=${[...new Set(promptCases.map((item) => item.group))].join(",")}`,
    );

    try {
      for (const [versionIndex, version] of resumePromptVersionList.entries()) {
        const dataDir = join(tempRoot, version);
        let server: { baseUrl: string; child: ChildProcess } | undefined;

        try {
          server = await startServer({
            dataDir,
            port: 45200 + versionIndex,
            promptVersion: version,
            credentials,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          for (const item of promptCases) {
            results.push({
              version,
              group: item.group,
              question: item.question,
              answer: "",
              toolCalls: [],
              inputTokens: 0,
              outputTokens: 0,
              firstTokenMs: null,
              totalMs: 0,
              error: message,
            });
            failures.push(`${version}/${item.group}: ${message}`);
          }
          const savedPath = await saveResults(results);
          console.log(
            `[compare] ${version} server startup failed: ${message} (saved ${savedPath})`,
          );
          continue;
        }

        try {
          for (const item of promptCases) {
            let outcome: StreamOutcome | undefined;
            let usage: Usage | undefined;
            let error: string | undefined;

            try {
              const chatId = await createChat(server.baseUrl, item.question);
              outcome = await streamAnswer(
                server.baseUrl,
                chatId,
                item.question,
              );
              usage = await fetchUsage(server.baseUrl, chatId);
            } catch (caught) {
              error = caught instanceof Error ? caught.message : String(caught);
              failures.push(`${version}/${item.group}: ${error}`);
            }

            const answer = outcome?.answer ?? "";
            const result: ComparisonResult = {
              version,
              group: item.group,
              question: item.question,
              answer,
              toolCalls: outcome?.toolCalls ?? [],
              inputTokens: usage?.inputTokens ?? 0,
              outputTokens: usage?.outputTokens ?? 0,
              firstTokenMs: outcome?.firstTokenMs ?? null,
              totalMs: outcome?.totalMs ?? 0,
              ...(error === undefined ? {} : { error }),
            };
            results.push(result);
            await saveResults(results);

            const toolSummary =
              result.toolCalls.length === 0
                ? "none"
                : result.toolCalls
                    .map((tool) =>
                      tool.durationMs === undefined
                        ? tool.name
                        : `${tool.name}(${tool.durationMs}ms)`,
                    )
                    .join(",");
            const preview = answer.replace(/\s+/g, " ").slice(0, 100);

            console.log(
              `[compare] ${version} [${item.group}] Q="${item.question}"`,
            );
            console.log(
              `          tokens=${result.inputTokens}/${result.outputTokens} totalMs=${result.totalMs} firstTokenMs=${result.firstTokenMs ?? "n/a"} tools=${toolSummary}`,
            );
            if (error !== undefined) {
              console.log(`          ERROR: ${error}`);
            } else {
              console.log(
                `          answer(${answer.length} chars): ${preview}${answer.length > 100 ? "..." : ""}`,
              );
            }
          }

          console.log(
            `[compare] ${version} summary: ${summarize(
              results.filter((item) => item.version === version),
            )}`,
          );
        } finally {
          await stopServer(server.child);
          if (activeChild === server.child) {
            activeChild = undefined;
          }
        }
      }
    } finally {
      await rm(tempRoot, { recursive: true, force: true });
    }

    console.log(`[compare] overall summary: ${summarize(results)}`);
    console.log(
      `[compare] done: ${results.length} results -> ${outputFile}`,
    );
    assert.equal(
      failures.length,
      0,
      `comparison failures: ${failures.join("; ")}`,
    );
  },
);
