import { ResponseCode } from "$shared/response";

// Backend messages are English; this table is the only place they become
// user-facing Chinese copy.
// TODO(owner D): extend the mapping when new response codes are added.
export const ERROR_MESSAGE: Record<number, string> = {
  [ResponseCode.INVALID_REQUEST]: "请求参数有误",
  [ResponseCode.NOT_FOUND]: "接口不存在",
  [ResponseCode.PROFILE_NOT_FOUND]: "求职档案不存在",
  [ResponseCode.CHAT_NOT_FOUND]: "对话不存在",
  [ResponseCode.CONFIG_INVALID]: "配置内容不合法",
  [ResponseCode.INVALID_JSON_BODY]: "请求内容格式错误",
  [ResponseCode.NOT_IMPLEMENTED]: "该功能尚未实现",
  [ResponseCode.INTERNAL_ERROR]: "服务暂时不可用",
};

export function resolveErrorMessage(code: number, fallback: string): string {
  return ERROR_MESSAGE[code] ?? fallback;
}

export function resolveRequestError(error: unknown): string {
  return error instanceof Error ? error.message : "请求失败";
}
