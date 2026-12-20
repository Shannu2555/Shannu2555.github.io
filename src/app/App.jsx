// The whole page. Every chapter is prerendered to HTML at build time and hydrated in the browser;
// the scroll journey, the three-dimensional world and the interactions start once hydration is done.
import { useEffect } from "react";
import { Stage } from "./Stage.jsx";
import { Hud } from "./Hud.jsx";
import { Atlas } from "./Atlas.jsx";
import { Overlays } from "./Overlays.jsx";
import { Hero } from "./chapters/Hero.jsx";
import { Profile } from "./chapters/Profile.jsx";
import { SignLanguage } from "./chapters/SignLanguage.jsx";
import { Studies } from "./chapters/Studies.jsx";
import { Now } from "./chapters/Now.jsx";
import { Builds } from "./chapters/Builds.jsx";
import { Experience } from "./chapters/Experience.jsx";
import { Skills } from "./chapters/Skills.jsx";
import { Record } from "./chapters/Record.jsx";
import { Contact } from "./chapters/Contact.jsx";

export function App({ onReady }) {
  useEffect(() => {
    onReady?.();
  }, [onReady]);
  return (
    <>
      <Stage />
      <Hud />
      <Atlas />
      <main className="journey" data-journey="">
        <Hero />
        <Profile />
        <SignLanguage />
        <Studies />
        <Now />
        <Builds />
        <Experience />
        <Skills />
        <Record />
        <Contact />
      </main>
      <Overlays />
    </>
  );
}
