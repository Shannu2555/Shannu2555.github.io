// The heads-up bar: the mark, the chapter being read, the chapter links and the reading progress.
import { InlineIcon } from "./InlineIcon.jsx";

export function Hud() {
  return (
    <header className="hud" data-hud="">
      <a className="hud__brand" href="#top" data-magnetic="" aria-label="Shanmukh Narayana Chaganti — back to the start">
        <InlineIcon name="mark" className="mark" />
        <span className="hud__name">Shanmukh Narayana Chaganti</span>
      </a>
      <p className="hud__chapter" aria-live="polite">
        <span className="hud__index" data-hud-index="">00</span>
        <span className="hud__title" data-hud-title="">Workcell</span>
      </p>
      <nav className="hud__nav" aria-label="Quick links">
        <a className="hud__link" href="#sign-language" data-magnetic="">Work</a>
        <a className="hud__link" href="/Shanmukh_Narayana_Chaganti_Resume.pdf" target="_blank" rel="noopener" data-magnetic="" data-cursor="Open">Résumé</a>
        <a className="hud__link" href="#contact" data-magnetic="">Contact</a>
        <button className="hud__map" type="button" data-atlas-open="" aria-expanded="false" aria-controls="atlas" data-magnetic="">
          <span className="hud__map-icon" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>Map</span>
        </button>
      </nav>
      <div className="hud__progress" aria-hidden="true">
        <span data-hud-progress="" />
      </div>
    </header>
  );
}
