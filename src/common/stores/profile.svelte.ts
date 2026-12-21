import type { ProfileRecord } from "$shared/profile";
import {
  getCurrentProfile,
  resetCurrentProfile,
  updateCurrentProfile,
  type ProfileInput,
} from "../api/profiles";

class ProfileStore {
  profile = $state<ProfileRecord | null>(null);
  loading = $state(false);
  loaded = $state(false);
  error = $state<unknown>(null);

  async load(): Promise<void> {
    if (this.loading || this.loaded) {
      return;
    }

    this.loading = true;

    try {
      this.profile = await getCurrentProfile();
      this.loaded = true;
      this.error = null;
    } catch (error) {
      this.loaded = false;
      this.error = error;
    } finally {
      this.loading = false;
    }
  }

  async update(input: Partial<ProfileInput>): Promise<ProfileRecord> {
    const profile = await updateCurrentProfile(input);

    this.profile = profile;
    return profile;
  }

  async reset(): Promise<ProfileRecord> {
    const profile = await resetCurrentProfile();

    this.profile = profile;
    return profile;
  }

  // Manual refresh from the profile error state; the store keeps the failure
  // visible until a retry succeeds.
  async reload(): Promise<void> {
    if (this.loading) {
      return;
    }

    this.loaded = false;
    await this.load();
  }
}

export const profileStore = new ProfileStore();
