// Shared response envelope used by the server and the web client.

export interface ResponseEnvelope<TPayload> {
  code: number;
  message: string;
  payload: TPayload | null;
}

// Numeric response codes. 0 means success.
// Reserved ranges: 2xxx agent (owner B), 3xxx upload (owner A), 4xxx interview (owner C).
export const ResponseCode = {
  SUCCESS: 0,
  INVALID_REQUEST: 1000,
  NOT_FOUND: 1001,
  PROFILE_NOT_FOUND: 1002,
  CHAT_NOT_FOUND: 1003,
  CONFIG_INVALID: 1004,
  INVALID_JSON_BODY: 1005,
  MODEL_LIST_FAILED: 1006,
  UPLOAD_INVALID_FILE: 3000,
  UPLOAD_UNSUPPORTED_TYPE: 3001,
  UPLOAD_TOO_LARGE: 3002,
  UPLOAD_PARSE_FAILED: 3003,
  NOT_IMPLEMENTED: 8000,
  INTERNAL_ERROR: 9000,
} as const;

export type ResponseCodeValue =
  (typeof ResponseCode)[keyof typeof ResponseCode];
