// Chapter #top.
import { InlineIcon } from "../InlineIcon.jsx";

export function Hero() {
  return (
    <section className="chapter chapter--hero" id="top" data-chapter="hero" data-title="Workcell" aria-labelledby="hero-title">
      <div className="step step--hero" data-cam="hero">
        <div className="hero">
          <p className="kicker" data-reveal="">
            <InlineIcon name="mark" className="mark mark--kicker" />
            Bengaluru, India · Mechanical engineering · Robotics and Artificial Intelligence (AI)
          </p>
          <h1 className="hero__name" id="hero-title" data-split="chars">
            <span className="hero__line">Shanmukh</span>
            <span className="hero__line">Narayana</span>
            <span className="hero__line">Chaganti</span>
          </h1>
          <p className="hero__claim" data-split="words">
            I build robots, then check
            {" "}
            <em>where they actually stopped.</em>
          </p>
          <p className="hero__lede" data-reveal="">Mechanical engineering student at Amrita Vishwa Vidyapeetham, Bengaluru. I design parts in computer-aided design (CAD), make them move, and measure the result against ground truth instead of trusting the status message.</p>
          <div className="hero__cta" data-reveal="">
            <a className="button button--solid" href="#profile" data-magnetic="">
              <span className="button__label">Begin the tour</span>
              <span className="button__icon" aria-hidden="true">
                <svg className="icon icon--s">
                  <use href="#i-arrow-down" />
                </svg>
              </span>
            </a>
            <a className="button" href="/Shanmukh_Narayana_Chaganti_Resume.pdf" target="_blank" rel="noopener" data-magnetic="" data-cursor="Open">
              <span className="button__label">Résumé</span>
              <span className="button__icon" aria-hidden="true">
                <svg className="icon icon--ne">
                  <use href="#i-arrow-up-right" />
                </svg>
              </span>
            </a>
            <a className="button" href="#contact" data-magnetic="">
              <span className="button__label">Write to me</span>
              <span className="button__icon" aria-hidden="true">
                <svg className="icon icon--e">
                  <use href="#i-mail" />
                </svg>
              </span>
            </a>
          </div>
        </div>
        <div className="console console--hero" data-reveal="">
          <p className="console__title">
            <span className="pulse" aria-hidden="true" />
            Live joint angles ·
            {" "}
            <span className="console__hint" data-ik-hint="">move your pointer to aim the laser</span>
          </p>
          <p className="world-status" data-world-status="" role="status">Assembling the workcell</p>
          <ol className="joints" data-ik-readout="" aria-label="Joint angles of the arm, in degrees" />
        </div>
      </div>
    </section>
  );
}
