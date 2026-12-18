<script lang="ts">
  import { onMount } from "svelte";
  import { toast } from "svelte-sonner";

  import type { ProfileFileRecord, ProfileRecord } from "$shared/profile";

  import {
    listProfileFiles,
    profileFileDownloadUrl,
  } from "@/common/api/profiles";
  import FileCard from "@/common/components/FileCard.svelte";
  import * as Panel from "@/common/components/panel";
  import { resolveRequestError } from "@/common/errors";
  import * as Avatar from "$lib/components/ui/avatar";
  import { Button } from "$lib/components/ui/button";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import * as Trace from "$lib/components/ui/trace";

  const defaultVisibleFiles = 4;
  const dayMilliseconds = 24 * 60 * 60 * 1000;
  const skeletonFiles = [0, 1];

  interface FileTimeGroup {
    key: string;
    label: string;
    files: ProfileFileRecord[];
  }

  const { profile }: { profile: ProfileRecord } = $props();

  let files = $state<ProfileFileRecord[]>([]);
  let filesLoading = $state(true);
  let openGroups = $state<Record<string, boolean>>({});
  let expandedGroups = $state<Record<string, boolean>>({});

  const avatarLetter = $derived.by(() => {
    const characters = Array.from(profile.name.trim());

    return characters.length > 0 ? characters[0].toUpperCase() : "?";
  });
  const profileMeta = $derived(
    [profile.targetRole.trim(), profile.resumeVersion.trim()]
      .filter((value) => value.length > 0)
      .join(" · "),
  );
  const userFiles = $derived(files.filter((file) => file.direction === "user"));
  const aiFiles = $derived(files.filter((file) => file.direction === "ai"));
  const customFields = $derived(
    (profile.customFields ?? [])
      .map((field) => ({
        label: field.label.trim(),
        value: field.value.trim(),
      }))
      .filter((field) => field.label.length > 0 && field.value.length > 0),
  );

  onMount(() => {
    let active = true;

    void listProfileFiles()
      .then((result) => {
        if (active) {
          files = result;
        }
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(resolveRequestError(error));
        }
      })
      .finally(() => {
        if (active) {
          filesLoading = false;
        }
      });

    return () => {
      active = false;
    };
  });

  function startOfToday(now: Date): number {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }

  function buildTimeGroups(records: ProfileFileRecord[]): FileTimeGroup[] {
    const now = new Date();
    const todayStart = startOfToday(now);
    const buckets: FileTimeGroup[] = [
      { key: "today", label: "今天", files: [] },
      { key: "week", label: "近 7 天", files: [] },
      { key: "month", label: "近 30 天", files: [] },
      { key: "older", label: "更早", files: [] },
    ];
    const sorted = [...records].sort((left, right) =>
      right.createdAt.localeCompare(left.createdAt),
    );

    for (const file of sorted) {
      const timestamp = new Date(file.createdAt).getTime();

      if (Number.isNaN(timestamp)) {
        buckets[3].files.push(file);
        continue;
      }

      const age = now.getTime() - timestamp;

      if (timestamp >= todayStart) {
        buckets[0].files.push(file);
      } else if (age <= 7 * dayMilliseconds) {
        buckets[1].files.push(file);
      } else if (age <= 30 * dayMilliseconds) {
        buckets[2].files.push(file);
      } else {
        buckets[3].files.push(file);
      }
    }

    return buckets.filter((bucket) => bucket.files.length > 0);
  }

  function groupKey(scope: string, bucketKey: string): string {
    return `${scope}:${bucketKey}`;
  }

  function isGroupOpen(key: string, index: number): boolean {
    return openGroups[key] ?? index === 0;
  }

  function setGroupOpen(key: string, open: boolean): void {
    openGroups[key] = open;
  }

  function isGroupExpanded(key: string): boolean {
    return expandedGroups[key] === true;
  }

  function toggleGroupExpanded(key: string): void {
    expandedGroups[key] = !isGroupExpanded(key);
  }

  function visibleGroupFiles(
    key: string,
    groupFiles: ProfileFileRecord[],
  ): ProfileFileRecord[] {
    return isGroupExpanded(key)
      ? groupFiles
      : groupFiles.slice(0, defaultVisibleFiles);
  }
</script>

{#snippet fileSection(
  title: string,
  scope: string,
  records: ProfileFileRecord[],
)}
  {@const groups = buildTimeGroups(records)}
  {#if records.length > 0}
    <section class={["flex", "flex-col", "gap-3"]}>
      <h2 class={["text-sm", "font-medium"]}>{title}</h2>
      <Trace.Root>
        {#each groups as group, index (group.key)}
          {@const key = groupKey(scope, group.key)}
          <Trace.Collapsible
            open={isGroupOpen(key, index)}
            onOpenChange={(open) => setGroupOpen(key, open)}
          >
            <Trace.CollapsibleTrigger>
              <Trace.Line>
                <Trace.Title>{group.label}</Trace.Title>
                <Trace.Description class={["font-mono"]}>
                  {group.files.length}
                </Trace.Description>
              </Trace.Line>
            </Trace.CollapsibleTrigger>
            <Trace.CollapsibleContent class={["text-[unset]"]}>
              <div class={["flex", "flex-col", "gap-3"]}>
                <div class={["flex", "flex-wrap", "gap-3"]}>
                  {#each visibleGroupFiles(key, group.files) as file (file.id)}
                    <FileCard
                      name={file.name}
                      sizeBytes={file.sizeBytes}
                      href={profileFileDownloadUrl(file.id)}
                    />
                  {/each}
                </div>
                {#if group.files.length > defaultVisibleFiles}
                  <div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onclick={() => toggleGroupExpanded(key)}
                    >
                      {isGroupExpanded(key)
                        ? "收起"
                        : `展开其余 ${group.files.length - defaultVisibleFiles} 个`}
                    </Button>
                  </div>
                {/if}
              </div>
            </Trace.CollapsibleContent>
          </Trace.Collapsible>
        {/each}
      </Trace.Root>
    </section>
  {/if}
{/snippet}

<div class={["flex", "flex-col", "gap-6"]}>
  <Panel.Root>
    <Panel.Content>
      <div class={["flex", "flex-wrap", "items-center", "gap-6"]}>
        <div class={["flex", "items-center", "gap-4"]}>
          <Avatar.Root class="size-12">
            <Avatar.Fallback>{avatarLetter}</Avatar.Fallback>
          </Avatar.Root>
          <div class={["flex", "flex-col", "gap-1"]}>
            <span class={["text-base", "font-medium"]}>{profile.name}</span>
            {#if profileMeta.length > 0}
              <span class={["text-muted-foreground", "text-sm"]}>
                {profileMeta}
              </span>
            {/if}
          </div>
        </div>

        {#if customFields.length > 0}
          <dl
            class={[
              "ml-auto",
              "flex",
              "flex-wrap",
              "items-start",
              "gap-x-6",
              "gap-y-3",
            ]}
          >
            {#each customFields as field, index (index)}
              <div class={["flex", "flex-col", "gap-0.5"]}>
                <dt class={["text-muted-foreground", "text-xs"]}>
                  {field.label}
                </dt>
                <dd class={["text-sm"]}>{field.value}</dd>
              </div>
            {/each}
          </dl>
        {/if}
      </div>
    </Panel.Content>
  </Panel.Root>

  {#if filesLoading}
    {#each ["我发给 AI", "AI 发给我"] as title (title)}
      <section class={["flex", "flex-col", "gap-3"]}>
        <h2 class={["text-sm", "font-medium"]}>{title}</h2>
        <div class={["flex", "flex-wrap", "gap-3"]}>
          {#each skeletonFiles as item (item)}
            <Skeleton class={["h-18", "w-64"]} />
          {/each}
        </div>
      </section>
    {/each}
  {:else}
    {@render fileSection("我发给 AI", "user", userFiles)}
    {@render fileSection("AI 发给我", "ai", aiFiles)}
  {/if}
</div>
