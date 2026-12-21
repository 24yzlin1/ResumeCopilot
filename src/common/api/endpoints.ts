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
  memories: () => "/memories",
  currentProfile: () => "/profile",
  profileReset: () => "/profile/reset",
  profileFiles: () => "/profile/files",
  profileFileDownload: (fileId: string) =>
    `/profile/files/${encodePathSegment(fileId)}/download`,
  profileUploads: () => "/profile/uploads",
  interviews: () => "/interviews",
  interviewRecommend: () => "/interviews/recommend",
  interview: (interviewId: string) =>
    `/interviews/${encodePathSegment(interviewId)}`,
  interviewAnswers: (interviewId: string) =>
    `/interviews/${encodePathSegment(interviewId)}/answers`,
  interviewEnd: (interviewId: string) =>
    `/interviews/${encodePathSegment(interviewId)}/end`,
  config: () => "/config",
  configDefaults: () => "/config/defaults",
  configModels: () => "/config/models",
  configReset: () => "/config/reset",
} as const;
