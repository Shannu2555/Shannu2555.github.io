// Prerendering: the whole page as static HTML, written into dist/index.html at build time by
// tools/prerender.mjs, so every chapter's text is in the page before any script runs.
import { renderToString } from "react-dom/server";
import { App } from "./app/App.jsx";

export function render() {
  return renderToString(<App />);
}
