import tailwindcss from "@tailwindcss/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import path from "path";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), svelte()],
  resolve: {
    alias: {
      "@": path.resolve("./src"),
      $lib: path.resolve("./src/lib"),
      $shared: path.resolve("./shared"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
