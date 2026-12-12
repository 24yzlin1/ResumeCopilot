<script lang="ts">
  import * as Page from "@/common/components/page";
  import * as Panel from "@/common/components/panel";
  import { profileStore } from "@/common/stores/profile.svelte";

  import ProfileEditor from "./ProfileEditor.svelte";

  const profile = $derived(profileStore.profile);

  // TODO(owner A): add loading and empty states for the single profile.
  // TODO(owner A): edit targetRole and resumeVersion.
  // TODO(owner A): upload profile assets and list files sent to the assistant.
  // TODO(owner B): write and display assistant memory for the profile.
</script>

<Page.Root>
  <Page.Body>
    <Page.Container>
      {#if profile !== null}
        <Panel.Root>
          <Panel.Content>
            <ProfileEditor {profile} />
          </Panel.Content>
        </Panel.Root>
      {/if}
    </Page.Container>
  </Page.Body>
</Page.Root>
