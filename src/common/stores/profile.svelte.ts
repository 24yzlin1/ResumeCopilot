import type { ProfileRecord } from "$shared/profile";

import {
  createProfile,
  listProfiles,
  type ProfileInput,
} from "../api/profiles";

class ProfileStore {
  profiles = $state<ProfileRecord[]>([]);
  activeId = $state<string | undefined>(undefined);
  loading = $state(false);
  loaded = $state(false);

  get activeProfile(): ProfileRecord | undefined {
    return this.profiles.find((profile) => profile.id === this.activeId);
  }

  async load(): Promise<void> {
    if (this.loading || this.loaded) {
      return;
    }

    this.loading = true;

    try {
      this.profiles = await listProfiles();
      this.ensureActiveProfile();
      this.loaded = true;
    } finally {
      this.loading = false;
    }
  }

  select(profileId: string): void {
    if (this.profiles.some((profile) => profile.id === profileId)) {
      this.activeId = profileId;
    }
  }

  async create(input: ProfileInput): Promise<ProfileRecord> {
    const profile = await createProfile(input);

    this.profiles = [profile, ...this.profiles];
    this.activeId = profile.id;

    return profile;
  }

  private ensureActiveProfile(): void {
    if (
      this.activeId !== undefined &&
      this.profiles.some((profile) => profile.id === this.activeId)
    ) {
      return;
    }

    this.activeId = this.profiles[0]?.id;
  }
}

export const profileStore = new ProfileStore();

// TODO(owner D): bind profileStore to the sidebar header and the Composer.
// TODO(owner A): decide where profileStore.load() is triggered.
