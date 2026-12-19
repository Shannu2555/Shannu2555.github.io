import { defineConfig } from "vite";
import { resolve } from "node:path";

// Two pages: the portfolio itself and the custom "not found" page that Cloudflare Pages serves for unknown paths.
export default defineConfig({
  base: "/",
  build: {
    target: "es2022",
    outDir: "dist",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        notFound: resolve(import.meta.dirname, "404.html"),
      },
    },
  },
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
