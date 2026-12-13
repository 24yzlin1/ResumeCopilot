import type { Express, Request, Response } from "express";
import multer from "multer";

import { ResponseCode } from "../../shared/response.js";
import { readRuntimeConfig } from "../config-store.js";
import {
  DocumentParseError,
  UnsupportedDocumentTypeError,
  parseDocument,
} from "../document-parser.js";
import { maskPii } from "../pii-masker.js";
import { registerUploadedFile } from "../profile-file-store.js";
import { ensureCurrentProfile } from "../profile-store.js";
import { sendFailure, sendSuccess } from "../response.js";

const apiPrefix = "/api";
const maxFileSizeBytes = 10 * 1024 * 1024;
const maxResumeVersionLength = 80;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileSizeBytes, files: 1 },
});

// Multer decodes non-ASCII file names as latin1 in some browsers; re-decode
// only when the name looks like mojibake.
function normalizeOriginalName(name: string): string {
  for (const character of name) {
    if ((character.codePointAt(0) ?? 0) > 0xff) {
      return name;
    }
  }

  const decoded = Buffer.from(name, "latin1").toString("utf8");

  return decoded.includes("\uFFFD") ? name : decoded;
}

function readOptionalFormText(
  body: unknown,
  key: string,
  maxLength: number,
): string | undefined | null {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }

  const value = (body as Record<string, unknown>)[key];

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

async function handleUpload(
  request: Request,
  response: Response,
): Promise<void> {
  const file = request.file;

  if (file === undefined) {
    sendFailure(response, ResponseCode.UPLOAD_INVALID_FILE, "file is required");
    return;
  }

  const resumeVersion = readOptionalFormText(
    request.body,
    "resumeVersion",
    maxResumeVersionLength,
  );

  if (resumeVersion === null) {
    sendFailure(
      response,
      ResponseCode.UPLOAD_INVALID_FILE,
      "resumeVersion is invalid",
    );
    return;
  }

  const originalName = normalizeOriginalName(file.originalname);

  try {
    const parsed = await parseDocument({
      buffer: file.buffer,
      fileName: originalName,
    });
    const config = await readRuntimeConfig();
    const masked = config.maskingEnabled
      ? maskPii(parsed.text)
      : { text: parsed.text, maskedCount: 0 };
    const profile = await ensureCurrentProfile();
    const record = await registerUploadedFile({
      profileId: profile.id,
      name: originalName,
      mimeType: file.mimetype,
      content: file.buffer,
      text: masked.text,
      resumeVersion,
      pageCount: parsed.pageCount,
      maskedCount: masked.maskedCount,
    });

    sendSuccess(response, record);
  } catch (error) {
    if (error instanceof UnsupportedDocumentTypeError) {
      sendFailure(
        response,
        ResponseCode.UPLOAD_UNSUPPORTED_TYPE,
        "unsupported document type",
      );
      return;
    }

    if (error instanceof DocumentParseError) {
      sendFailure(
        response,
        ResponseCode.UPLOAD_PARSE_FAILED,
        "document could not be parsed",
      );
      return;
    }

    console.error("Upload processing failed", error);
    sendFailure(response, ResponseCode.INTERNAL_ERROR, "upload failed");
  }
}

export function registerUploadRoutes(app: Express): void {
  app.post(`${apiPrefix}/profile/uploads`, (request, response) => {
    upload.single("file")(request, response, (error: unknown) => {
      if (error instanceof multer.MulterError) {
        sendFailure(
          response,
          error.code === "LIMIT_FILE_SIZE"
            ? ResponseCode.UPLOAD_TOO_LARGE
            : ResponseCode.UPLOAD_INVALID_FILE,
          error.code === "LIMIT_FILE_SIZE"
            ? "file is too large"
            : error.message,
        );
        return;
      }

      if (error !== undefined) {
        console.error("Unexpected upload middleware error", error);
        sendFailure(response, ResponseCode.INTERNAL_ERROR, "upload failed");
        return;
      }

      void handleUpload(request, response);
    });
  });
}
