import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// Two pages: the portfolio itself (React, prerendered by tools/prerender.mjs after the client build)
// and the custom "not found" page that Cloudflare Pages serves for unknown paths.
export default defineConfig(({ isSsrBuild }) => ({
  base: "/",
  plugins: [react()],
  build: isSsrBuild
    ? { target: "node22", outDir: ".ssr-build", emptyOutDir: true }
    : {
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
}));
