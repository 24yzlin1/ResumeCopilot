<script lang="ts">
  import { ModeWatcher } from "mode-watcher";
  import { Toaster } from "$lib/components/ui/sonner";
  import Router from "svelte-spa-router";
  import Layout from "./layout/Layout.svelte";
  import { routes } from "./routes";
</script>

<ModeWatcher defaultTheme="system" />
<Layout>
  <Router {routes} />
</Layout>
<Toaster />
