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
  currentProfile: () => "/profile",
  profile: (profileId: string) => `/profiles/${encodePathSegment(profileId)}`,
  profileUploads: (profileId: string) =>
    `/profiles/${encodePathSegment(profileId)}/uploads`,
  profileInterviews: (profileId: string) =>
    `/profiles/${encodePathSegment(profileId)}/interviews`,
  interview: (interviewId: string) =>
    `/interviews/${encodePathSegment(interviewId)}`,
  interviewAnswers: (interviewId: string) =>
    `/interviews/${encodePathSegment(interviewId)}/answers`,
  interviewEnd: (interviewId: string) =>
    `/interviews/${encodePathSegment(interviewId)}/end`,
  config: () => "/config",
  configReset: () => "/config/reset",
} as const;
