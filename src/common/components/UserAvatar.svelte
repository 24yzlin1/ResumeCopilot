<script lang="ts">
  import * as Avatar from "$lib/components/ui/avatar";

  const {
    name,
    class: className,
  }: {
    name: string;
    class?: string;
  } = $props();

  const letter = $derived.by(() => {
    const characters = Array.from(name.trim());

    return characters.length > 0 ? characters[0].toUpperCase() : "?";
  });
</script>

<Avatar.Root class={className}>
  <Avatar.Fallback>{letter}</Avatar.Fallback>
</Avatar.Root>
