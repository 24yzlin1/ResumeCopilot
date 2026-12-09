import Chat from "./pages/chat/Chat.svelte";
import Interview from "./pages/interview/Interview.svelte";
import Memory from "./pages/memory/Memory.svelte";
import Profile from "./pages/profile/Profile.svelte";

// Hash routes. The shell stays outside the Router; only this map changes.
export const routes = {
  "/": Chat,
  "/chat/:chatId": Chat,
  "/chat/:chatId/trace": Chat,
  "/chat/:chatId/stats": Chat,
  "/interview/:interviewId?": Interview,
  "/memory": Memory,
  "/profile": Profile,
};
