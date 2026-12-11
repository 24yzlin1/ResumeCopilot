// API path constants.
//
// Paths do not include the /api prefix: the request client owns it.
const encodePathSegment = (value: string): string => encodeURIComponent(value);

export const endpoints = {
  chats: () => "/chats",
  chat: (chatId: string) => `/chats/${encodePathSegment(chatId)}`,
  chatMessages: (chatId: string) =>
    `/chats/${encodePathSegment(chatId)}/messages`,
  chatStream: (chatId: string) => `/chats/${encodePathSegment(chatId)}/stream`,
  profiles: () => "/profiles",
  profile: (profileId: string) => `/profiles/${encodePathSegment(profileId)}`,
  profileUploads: (profileId: string) =>
    `/profiles/${encodePathSegment(profileId)}/uploads`,
  profileInterviews: (profileId: string) =>
    `/profiles/${encodePathSegment(profileId)}/interviews`,
  interview: (interviewId: string) =>
    `/interviews/${encodePathSegment(interviewId)}`,
  interviewResume: (interviewId: string) =>
    `/interviews/${encodePathSegment(interviewId)}/resume`,
  config: () => "/config",
} as const;
