import { ResponseCode, type ResponseEnvelope } from "$shared/response";

import { resolveErrorMessage } from "../errors";

// Unified REST request client.
//
// Pages and components must never call fetch directly; every backend call goes
// through this module so the /api prefix, envelope handling and headers stay in
// one place.
export const API_BASE_URL = "/api";

export class ApiError extends Error {
  readonly status: number;
  readonly code: number;

  constructor(status: number, code: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}

async function readEnvelope<TResponse>(response: Response): Promise<TResponse> {
  let envelope: ResponseEnvelope<TResponse>;

  try {
    envelope = (await response.json()) as ResponseEnvelope<TResponse>;
  } catch {
    throw new ApiError(
      response.status,
      ResponseCode.INTERNAL_ERROR,
      "请求失败",
    );
  }

  if (envelope.code !== ResponseCode.SUCCESS) {
    throw new ApiError(
      response.status,
      envelope.code,
      resolveErrorMessage(envelope.code, envelope.message),
    );
  }

  return envelope.payload as TResponse;
}

export async function request<TResponse>(
  path: string,
  options: RequestOptions = {},
): Promise<TResponse> {
  const method = options.method ?? "GET";

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers:
        options.body === undefined
          ? { Accept: "application/json" }
          : { Accept: "application/json", "Content-Type": "application/json" },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, ResponseCode.INTERNAL_ERROR, "网络请求失败");
  }

  return readEnvelope<TResponse>(response);
}

// Multipart posts leave Content-Type unset so the browser adds the boundary.
export async function requestMultipart<TResponse>(
  path: string,
  body: FormData,
): Promise<TResponse> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { Accept: "application/json" },
      body,
    });
  } catch {
    throw new ApiError(0, ResponseCode.INTERNAL_ERROR, "网络请求失败");
  }

  return readEnvelope<TResponse>(response);
}
