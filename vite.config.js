import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { existsSync } from "node:fs";

// The opening name is set in Archivo: preload its file so the first frames use it rather than swapping.
function preloadFonts(patterns) {
  return {
    name: "preload-fonts",
    transformIndexHtml: {
      order: "post",
      handler(html, context) {
        if (!context.bundle) return html;
        const files = Object.keys(context.bundle).filter((file) => patterns.some((pattern) => pattern.test(file)));
        return {
          html,
          tags: files.map((file) => ({
            tag: "link",
            attrs: { rel: "preload", as: "font", type: "font/woff2", crossorigin: "", href: `/${file}` },
            injectTo: "head",
          })),
        };
      },
    },
  };
}

// Two pages: the portfolio itself (React, prerendered by tools/prerender.mjs after the client build)
// and the custom "not found" page that Cloudflare Pages serves for unknown paths.
export default defineConfig(({ isSsrBuild }) => ({
  base: "/",
  plugins: [react(), preloadFonts([/archivo-latin-wdth-normal-[\w-]+\.woff2$/])],
  // the portrait slot only asks for its photograph when public/portrait/portrait.json exists
  define: { __PORTRAIT__: JSON.stringify(existsSync(resolve(import.meta.dirname, "public/portrait/portrait.json"))) },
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
