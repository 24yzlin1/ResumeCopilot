// API path constants.
//
// Paths do not include the /api prefix: the request client owns it.
const encodePathSegment = (value: string): string => encodeURIComponent(value);

export const endpoints = {
  chats: () => "/chats",
  chat: (chatId: string) => `/chats/${encodePathSegment(chatId)}`,
  chatMessages: (chatId: string) =>
    `/chats/${encodePathSegment(chatId)}/messages`,
} as const;
