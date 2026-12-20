// The fixed layers under and over the page: icon sprite, skip link, loader, the world's canvas, veil, grain, annotation layer and cursor.
import { Sprite } from "./Sprite.jsx";
import { InlineIcon } from "./InlineIcon.jsx";

export function Stage() {
  return (
    <>
      <Sprite />
      <a className="skip" href="#sign-language">Skip to the work</a>
      <div className="loader" data-loader="" aria-hidden="true">
        <div className="loader__frame">
          <InlineIcon name="mark" className="mark mark--loader" data-loader-mark="" />
          <p className="loader__kicker">Workcell · calibrating</p>
          <p className="loader__name">Shanmukh Narayana Chaganti</p>
          <div className="loader__rail">
            <span className="loader__line" data-loader-line="" />
            <span className="loader__spot" data-loader-spot="" />
          </div>
          <p className="loader__status">
            <span data-loader-task="">Homing joints</span>
            <span className="loader__pct">
              <span data-loader-pct="">0</span>
              {" "}
              %
            </span>
          </p>
        </div>
      </div>
      <canvas className="world" data-world="" aria-hidden="true" />
      <div className="world-fallback" data-world-fallback="" aria-hidden="true" />
      <div className="veil" data-veil="" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
      <div className="tags" data-tags="" aria-hidden="true" />
      <div className="cursor" data-cursor="" aria-hidden="true">
        <span className="cursor__ring" />
        <span className="cursor__dot" />
        <span className="cursor__label" data-cursor-label="" />
      </div>
    </>
  );
}
