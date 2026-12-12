import Chat from "./pages/chat/Chat.svelte";
import Interview from "./pages/interview/Interview.svelte";
import InterviewDetail from "./pages/interview/InterviewDetail.svelte";
import Profile from "./pages/profile/Profile.svelte";
import Settings from "./pages/settings/Settings.svelte";

// Hash routes. The shell stays outside the Router; only this map changes.
export const routes = {
  "/": Chat,
  "/chat/:chatId": Chat,
  "/chat/:chatId/trace": Chat,
  "/chat/:chatId/stats": Chat,
  "/interview": Interview,
  "/interview/:interviewId": InterviewDetail,
  "/profile": Profile,
  "/settings": Settings,
};
