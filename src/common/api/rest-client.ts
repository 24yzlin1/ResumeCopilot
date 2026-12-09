// Unified REST request client.
//
// Pages and components must never call fetch directly; every backend call goes
// through this module so the /api prefix, error handling and headers stay in
// one place.
const BASE_URL = "/api";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}

export async function request<TResponse>(
  path: string,
  options: RequestOptions = {},
): Promise<TResponse> {
  const method = options.method ?? "GET";

  let response: Response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers:
        options.body === undefined
          ? { Accept: "application/json" }
          : { Accept: "application/json", "Content-Type": "application/json" },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "网络请求失败");
  }

  if (!response.ok) {
    throw new ApiError(response.status, `请求失败（${response.status}）`);
  }

  return (await response.json()) as TResponse;
}
