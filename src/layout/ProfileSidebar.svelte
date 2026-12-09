<script lang="ts">
  import { onMount } from "svelte";
  import { router } from "svelte-spa-router";
  import {
    RiAddLine,
    RiArrowDownSLine,
    RiBrainLine,
    RiFolderLine,
    RiMessage2Line,
    RiMicLine,
    RiMoreLine,
  } from "remixicon-svelte";

  import { conversations } from "@/common/stores/conversations.svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Collapsible from "$lib/components/ui/collapsible";
  import * as Sidebar from "$lib/components/ui/sidebar";

  let conversationsOpen = $state(true);

  onMount(() => {
    void conversations.load();
  });
</script>

<Sidebar.Root class={["top-9", "h-[calc(100svh-2.25rem)]"]}>
  <Sidebar.Header />
  <Sidebar.Content>
    <Sidebar.Group>
      <Sidebar.Menu>
        <Sidebar.MenuItem>
          <Sidebar.MenuButton>
            {#snippet child({ props })}
              <a href="#/" {...props}>
                <RiAddLine />
                <span>新建对话</span>
              </a>
            {/snippet}
          </Sidebar.MenuButton>
        </Sidebar.MenuItem>
        <Sidebar.MenuItem>
          <Sidebar.MenuButton>
            {#snippet child({ props })}
              <a href="#/profile" {...props}>
                <RiFolderLine />
                <span>求职档案</span>
              </a>
            {/snippet}
          </Sidebar.MenuButton>
        </Sidebar.MenuItem>
        <Sidebar.MenuItem>
          <Sidebar.MenuButton>
            {#snippet child({ props })}
              <a href="#/memory" {...props}>
                <RiBrainLine />
                <span>记忆</span>
              </a>
            {/snippet}
          </Sidebar.MenuButton>
        </Sidebar.MenuItem>
        <Sidebar.MenuItem>
          <Sidebar.MenuButton>
            {#snippet child({ props })}
              <a href="#/interview" {...props}>
                <RiMicLine />
                <span>面试任务</span>
              </a>
            {/snippet}
          </Sidebar.MenuButton>
        </Sidebar.MenuItem>
      </Sidebar.Menu>
    </Sidebar.Group>

    <Sidebar.Separator />

    <Sidebar.Group>
      <Collapsible.Root
        bind:open={conversationsOpen}
        class={["group/collapsible"]}
      >
        <div
          class={[
            "flex",
            "h-8",
            "items-center",
            "justify-between",
            "px-3",
            "group-data-[collapsible=icon]:hidden",
          ]}
        >
          <span
            class={["text-sidebar-foreground/70", "text-xs", "font-medium"]}
          >
            对话
          </span>
          <Collapsible.Trigger>
            {#snippet child({ props })}
              <Button
                {...props}
                variant="ghost"
                size="icon-xs"
                aria-label="展开或收起对话"
              >
                <RiArrowDownSLine
                  class="group-data-[state=open]/collapsible:rotate-180"
                />
              </Button>
            {/snippet}
          </Collapsible.Trigger>
        </div>
        <Collapsible.Content>
          <Sidebar.GroupContent>
            <Sidebar.Menu>
              {#each conversations.chats as chat (chat.id)}
                <Sidebar.MenuItem>
                  <Sidebar.MenuButton
                    isActive={router.location === `/chat/${chat.id}`}
                  >
                    {#snippet child({ props })}
                      <a href={`#/chat/${chat.id}`} {...props}>
                        <RiMessage2Line />
                        <span class={["truncate"]}>{chat.title}</span>
                      </a>
                    {/snippet}
                  </Sidebar.MenuButton>
                </Sidebar.MenuItem>
              {/each}
            </Sidebar.Menu>
          </Sidebar.GroupContent>
        </Collapsible.Content>
      </Collapsible.Root>
    </Sidebar.Group>
  </Sidebar.Content>
  <Sidebar.Footer>
    <Sidebar.Menu>
      <Sidebar.MenuItem>
        <Sidebar.MenuButton>
          <RiMoreLine />
          <span>更多</span>
        </Sidebar.MenuButton>
      </Sidebar.MenuItem>
    </Sidebar.Menu>
  </Sidebar.Footer>
</Sidebar.Root>
