import type { Express } from "express";
import { readFile } from "node:fs/promises";

import { ResponseCode } from "../../shared/response.js";
import { resolveDataRelativePath } from "../mastra/tools/resume-source.js";
import {
  readProfileFiles,
  registerGeneratedFile,
} from "../profile-file-store.js";
import { ensureCurrentProfile } from "../profile-store.js";
import { sendFailure, sendSuccess } from "../response.js";

const apiPrefix = "/api";
const maxNameLength = 120;
const maxMimeTypeLength = 100;
const maxChatIdLength = 100;
const maxContentBytes = 1024 * 1024;

type GeneratedFileFields = {
  name: string;
  content: string;
  mimeType?: string;
  chatId?: string;
};

function readOptionalString(
  value: unknown,
  maxLength: number,
): string | undefined | null {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  if (trimmed.length > maxLength) {
    return null;
  }

  return trimmed.length > 0 ? trimmed : undefined;
}

function readGeneratedFileFields(
  body: unknown,
): GeneratedFileFields | undefined {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }

  const record = body as Record<string, unknown>;
  const nameValue = record.name;
  const contentValue = record.content;

  if (typeof nameValue !== "string" || typeof contentValue !== "string") {
    return undefined;
  }

  const name = nameValue.trim();

  if (name.length === 0 || name.length > maxNameLength) {
    return undefined;
  }

  if (
    contentValue.trim().length === 0 ||
    Buffer.byteLength(contentValue, "utf8") > maxContentBytes
  ) {
    return undefined;
  }

  const mimeType = readOptionalString(record.mimeType, maxMimeTypeLength);
  const chatId = readOptionalString(record.chatId, maxChatIdLength);

  if (mimeType === null || chatId === null) {
    return undefined;
  }

  return { name, content: contentValue, mimeType, chatId };
}

// Owner B registers generated files here (or through the store directly); the
// profile page reads the same records to show "AI 发给我".
export function registerFileRoutes(app: Express): void {
  app.get(`${apiPrefix}/profile/files`, async (_request, response) => {
    const profile = await ensureCurrentProfile();

    sendSuccess(response, await readProfileFiles(profile.id));
  });

  // Raw download for files shown as cards in chat or the profile file list.
  app.get(
    `${apiPrefix}/profile/files/:fileId/download`,
    async (request, response) => {
      const profile = await ensureCurrentProfile();
      const fileId = request.params.fileId;
      const files = await readProfileFiles(profile.id);
      const file =
        typeof fileId === "string"
          ? files.find((item) => item.id === fileId)
          : undefined;

      if (file === undefined) {
        sendFailure(response, ResponseCode.NOT_FOUND, "file not found");
        return;
      }

      try {
        const content = await readFile(
          resolveDataRelativePath(file.relativePath),
        );
        const asciiName = file.name
          .replace(/[^\x20-\x7e]/g, "_")
          .replace(/["\\]/g, "_");

        response.setHeader("Content-Type", file.mimeType);
        response.setHeader(
          "Content-Disposition",
          `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        );
        response.status(200).send(content);
      } catch (error) {
        console.error("Failed to read generated file", error);
        sendFailure(response, ResponseCode.INTERNAL_ERROR, "download failed");
      }
    },
  );

  app.post(`${apiPrefix}/profile/files`, async (request, response) => {
    const fields = readGeneratedFileFields(request.body);

    if (fields === undefined) {
      sendFailure(
        response,
        ResponseCode.INVALID_REQUEST,
        "generated file body is invalid",
      );
      return;
    }

    const profile = await ensureCurrentProfile();

    sendSuccess(
      response,
      await registerGeneratedFile({ profileId: profile.id, ...fields }),
    );
  });
}
