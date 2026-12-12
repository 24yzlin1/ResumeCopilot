import type { ProfileRecord } from "$shared/profile";
import {
  getCurrentProfile,
  updateCurrentProfile,
  type ProfileInput,
} from "../api/profiles";

class ProfileStore {
  profile = $state<ProfileRecord | null>(null);
  loading = $state(false);
  loaded = $state(false);

  async load(): Promise<void> {
    if (this.loading || this.loaded) {
      return;
    }

    this.loading = true;

    try {
      this.profile = await getCurrentProfile();
      this.loaded = true;
    } finally {
      this.loading = false;
    }
  }

  async update(input: Partial<ProfileInput>): Promise<ProfileRecord> {
    const profile = await updateCurrentProfile(input);

    this.profile = profile;
    return profile;
  }

  // TODO(owner A): add retry and error states for the initial profile load.
}

export const profileStore = new ProfileStore();
