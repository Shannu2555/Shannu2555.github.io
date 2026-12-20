// The browser entry: React takes over the prerendered page (or renders it, in development), and once
// it has, the experience starts — smooth scrolling, the journey, the reveals and the 3D world.
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/martian-mono/wdth.css";
import "./styles.css";
import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./app/App.jsx";
import { startExperience } from "./experience.js";

document.documentElement.classList.add("js");

let started = false;
const onReady = () => {
  if (started) return;
  started = true;
  startExperience();
};

const container = document.getElementById("root");
const app = <App onReady={onReady} />;
if (container.firstElementChild) hydrateRoot(container, app);
else createRoot(container).render(app);
