import type { Response } from "express";

import { ResponseCode, type ResponseEnvelope } from "../shared/response.js";

// Every API response is HTTP 200; the envelope carries the business result.
export function sendSuccess<TPayload>(
  response: Response,
  payload: TPayload,
  message = "ok",
): void {
  const envelope: ResponseEnvelope<TPayload> = {
    code: ResponseCode.SUCCESS,
    message,
    payload,
  };

  response.status(200).json(envelope);
}

export function sendFailure(
  response: Response,
  code: number,
  message: string,
): void {
  const envelope: ResponseEnvelope<null> = {
    code,
    message,
    payload: null,
  };

  response.status(200).json(envelope);
}
