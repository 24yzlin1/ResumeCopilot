import type { MemoryRecord } from "$shared/memory";

import { listMemories } from "../api/memories";

// Mirrors profileStore: one lazily loaded copy of the server state, pages only
// read it. Memories are written by the agent, so reload happens after a chat
// round or from the manual refresh button.
class ProfileMemoryStore {
  memories = $state<MemoryRecord[]>([]);
  loading = $state(false);
  loaded = $state(false);
  error = $state<unknown>(null);

  async load(): Promise<void> {
    if (this.loading || this.loaded) {
      return;
    }

    this.loading = true;

    try {
      this.memories = await listMemories();
      this.loaded = true;
      this.error = null;
    } catch (error) {
      this.loaded = false;
      this.error = error;
    } finally {
      this.loading = false;
    }
  }

  async reload(): Promise<void> {
    if (this.loading) {
      return;
    }

    this.loaded = false;
    await this.load();
  }
}

export const profileMemoryStore = new ProfileMemoryStore();
