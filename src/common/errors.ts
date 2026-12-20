import { ResponseCode } from "$shared/response";

// Backend messages are English; this table is the only place they become
// user-facing Chinese copy. Add one row per new response code.
export const ERROR_MESSAGE: Record<number, string> = {
  [ResponseCode.INVALID_REQUEST]: "请求参数有误",
  [ResponseCode.NOT_FOUND]: "接口不存在",
  [ResponseCode.PROFILE_NOT_FOUND]: "求职档案不存在",
  [ResponseCode.CHAT_NOT_FOUND]: "对话不存在",
  [ResponseCode.CONFIG_INVALID]: "配置内容不合法",
  [ResponseCode.INVALID_JSON_BODY]: "请求内容格式错误",
  [ResponseCode.MODEL_LIST_FAILED]: "拉取模型失败，请检查接口地址和 API Key",
  [ResponseCode.UPLOAD_INVALID_FILE]: "文件无效，请重新选择",
  [ResponseCode.UPLOAD_UNSUPPORTED_TYPE]: "不支持这种文件类型",
  [ResponseCode.UPLOAD_TOO_LARGE]: "文件超过 10MB",
  [ResponseCode.UPLOAD_PARSE_FAILED]: "文件解析失败，换一份试试",
  [ResponseCode.NOT_IMPLEMENTED]: "该功能尚未实现",
  [ResponseCode.INTERNAL_ERROR]: "服务暂时不可用",
};

export function resolveErrorMessage(code: number, fallback: string): string {
  return ERROR_MESSAGE[code] ?? fallback;
}

// ApiError carries a numeric `code`; plain errors only carry a message. Both are
// projected to Chinese here so components never print backend English.
export function resolveRequestError(error: unknown): string {
  // 1. Try to map the error by its response code.
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "number") {
      return ERROR_MESSAGE[code] ?? "请求失败，请稍后重试";
    }
  }

  // 2. Extract the raw message.
  const rawMessage = error instanceof Error ? error.message : String(error);

  // 3. Normalize common network errors.
  if (
    rawMessage.includes("Failed to fetch") ||
    rawMessage.includes("NetworkError")
  ) {
    return "网络连接失败，请检查网络或稍后重试";
  }

  // 4. Keep an already-translated message from an earlier interceptor.
  if (/[\u4e00-\u9fa5]/.test(rawMessage)) {
    return rawMessage;
  }

  // 5. Fall back to Chinese so no English leaks into the UI.
  return "操作失败，请稍后重试";
}
