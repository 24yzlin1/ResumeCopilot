import type { NextFunction, Request, RequestHandler, Response } from "express";

import { ResponseCode } from "../shared/response.js";
import { isApiError } from "./api-error.js";
import { sendFailure } from "./response.js";

const apiPrefix = "/api";

function isApiRequest(request: Request): boolean {
  return request.path.startsWith(apiPrefix);
}

function isInvalidJsonBodyError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("type" in error)) {
    return false;
  }

  return (error as { type?: unknown }).type === "entity.parse.failed";
}

// Catches unmatched /api routes. Registered after every API route and before
// the web app middleware.
export function createApiNotFoundHandler(): RequestHandler {
  return (request, response, next) => {
    if (!isApiRequest(request)) {
      next();
      return;
    }

    sendFailure(response, ResponseCode.NOT_FOUND, "api route not found");
  };
}

// Final error middleware. API requests always answer HTTP 200 with an envelope;
// other requests fall through to the default Express handler.
export function createErrorHandler(): (
  error: unknown,
  request: Request,
  response: Response,
  next: NextFunction,
) => void {
  return (error, request, response, next) => {
    if (!isApiRequest(request)) {
      next(error);
      return;
    }

    if (response.headersSent) {
      console.error("API error after response headers were sent", error);
      response.end();
      return;
    }

    if (isInvalidJsonBodyError(error)) {
      sendFailure(
        response,
        ResponseCode.INVALID_JSON_BODY,
        "invalid JSON request body",
      );
      return;
    }

    if (isApiError(error)) {
      sendFailure(response, error.code, error.message);
      return;
    }

    console.error("Unhandled API error", error);
    sendFailure(response, ResponseCode.INTERNAL_ERROR, "internal server error");
  };
}
