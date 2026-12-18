import { listChats } from "../api/chats";
import type { Chat, ChatSummary } from "../api/types";

class ConversationStore {
  chats = $state<ChatSummary[]>([]);
  loaded = $state(false);
  loading = $state(false);
  // Handed from the new-chat composer to the Chat instance mounted after the
  // route change; cleared as soon as the stream starts.
  pendingSend: {
    chatId: string;
    message: string;
    fileIds: string[];
  } | null = null;

  async load(): Promise<void> {
    if (this.loading || this.loaded) {
      return;
    }

    this.loading = true;

    try {
      this.chats = await listChats();
      this.loaded = true;
    } finally {
      this.loading = false;
    }
  }

  upsert(chat: Chat | ChatSummary): void {
    const summary: ChatSummary = {
      id: chat.id,
      title: chat.title,
      createdAt: chat.createdAt,
    };

    this.chats = [summary, ...this.chats.filter((item) => item.id !== chat.id)];
  }
}

export const conversations = new ConversationStore();
