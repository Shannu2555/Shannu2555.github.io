// Chapter #sign-language.
export function SignLanguage() {
  return (
    <section className="chapter chapter--feature" id="sign-language" data-chapter="sign" data-title="Sign language to Braille" aria-labelledby="sign-title">
      <div className="step" data-cam="sign-intro">
        <article className="panel panel--left">
          <p className="panel__label">
            <span>02</span>
            Featured project · Assistive robotics · Sep–Nov 2025
          </p>
          <h2 className="panel__title" id="sign-title" data-split="lines">
            From a hand sign
            {" "}
            <em>to something you can feel.</em>
          </h2>
          <p>With my team, I connected hand-sign recognition to a robot arm. A recognised American Sign Language (ASL) letter becomes a six-dot Braille pattern, and a myCobot 280 Pi presses each raised dot. We rehearsed every motion in PyBullet simulation, then ran it on the physical robot over Secure Shell (SSH).</p>
          <ul className="chips" aria-label="Tools">
            <li>Python</li>
            <li>OpenCV</li>
            <li>MediaPipe</li>
            <li>PyBullet</li>
            <li>myCobot 280 Pi</li>
            <li>SSH</li>
          </ul>
          <ol className="pipeline" aria-label="The pipeline">
            <li>
              <b>See</b>
              Web camera
            </li>
            <li>
              <b>Read</b>
              Letter
            </li>
            <li>
              <b>Map</b>
              Braille cell
            </li>
            <li>
              <b>Rehearse</b>
              PyBullet
            </li>
            <li>
              <b>Press</b>
              Real arm
            </li>
          </ol>
        </article>
      </div>
      <div className="step" data-cam="sign-see">
        <article className="panel panel--left">
          <p className="panel__label">
            <span>02 · 1</span>
            See the sign
          </p>
          <h3 className="panel__title panel__title--small" data-split="lines">
            A web camera watches
            {" "}
            <em>the hand.</em>
          </h3>
          <p>OpenCV reads the camera frames and MediaPipe hand tracking finds 21 landmarks per hand, from the wrist to every fingertip. The recognition step turns them into a letter.</p>
          <figure className="handmap" aria-label="The 21 hand landmarks that hand tracking reports, joined into a skeleton">
            <svg viewBox="0 0 220 240" data-handmap="" />
            <figcaption>
              <b data-hand-letter="">R</b>
              <span>Recognised letter</span>
            </figcaption>
          </figure>
        </article>
      </div>
      <div className="step" data-cam="sign-braille">
        <article className="panel panel--left">
          <p className="panel__label">
            <span>02 · 2</span>
            Map it to Braille
          </p>
          <h3 className="panel__title panel__title--small" data-split="lines">
            Six dots,
            {" "}
            <em>only the raised ones.</em>
          </h3>
          <p>Every letter maps to a six-dot Braille cell. Dots 1, 2 and 3 run down the left column, 4, 5 and 6 down the right. The arm visits only the dots that are raised for that letter.</p>
          <div className="cellmap" data-cellmap="" aria-live="polite" />
        </article>
      </div>
      <div className="step" data-cam="sign-sim">
        <article className="panel panel--left">
          <p className="panel__label">
            <span>02 · 3</span>
            Rehearse in simulation
          </p>
          <h3 className="panel__title panel__title--small" data-split="lines">
            First,
            {" "}
            <em>in PyBullet.</em>
          </h3>
          <p>We loaded the arm’s Unified Robot Description Format (URDF) model — the manufacturer’s description of its links and joints — into PyBullet and simulated the motion to every raised dot before touching hardware.</p>
          <p className="aside">On the left of the scene: the simulation view. The arm, its joints and its limits are the same model you see on the right.</p>
        </article>
      </div>
      <div className="step" data-cam="sign-real">
        <article className="panel panel--left">
          <p className="panel__label">
            <span>02 · 4</span>
            Run it on the real arm
          </p>
          <h3 className="panel__title panel__title--small" data-split="lines">
            Then,
            {" "}
            <em>on the hardware.</em>
          </h3>
          <p>The myCobot 280 Pi carries a Raspberry Pi 4 Model B in its base. We connected to it over SSH, ran the motion code on the robot, and the physical arm pressed the same dots it had pressed in simulation.</p>
          <figure className="evidence" data-cursor="View">
            <img src="/img/build-asl-mycobot.webp" alt="The team’s white myCobot 280 Pi arm on a laboratory desk, holding a pointer over a black target mat, next to the computer and a laptop showing a terminal." width="638" height="720" loading="lazy" decoding="async" />
            <figcaption>Our setup in the laboratory: the physical arm, the target mat and the terminal session.</figcaption>
          </figure>
        </article>
      </div>
      <div className="step step--tall" data-cam="sign-try">
        <article className="panel panel--left panel--console">
          <p className="panel__label">
            <span>02 · 5</span>
            Try it
          </p>
          <h3 className="panel__title panel__title--small">
            Type a word.
            {" "}
            <em>Watch it pressed.</em>
          </h3>
          <form className="spell" data-spell-form="">
            <label className="sr" htmlFor="spell-word">Word for the arm to spell in Braille</label>
            <input id="spell-word" name="word" maxLength="8" autoComplete="off" spellCheck="false" defaultValue="ROBOT" pattern="[A-Za-z ]*" />
            <button className="button button--solid button--small" type="submit" data-magnetic="">
              <span className="button__label">Spell it</span>
            </button>
          </form>
          <p className="spell__now" data-spell-readout="" aria-live="polite">Letter R · dots 1 2 3 5</p>
          {" "}
          <div className="segmented" role="group" aria-label="What the scene shows" data-sign-view="">
            <button type="button" data-value="sim" aria-pressed="false">Simulation</button>
            <button type="button" data-value="split" aria-pressed="true">Side by side</button>
            <button type="button" data-value="real" aria-pressed="false">Hardware</button>
          </div>
          {" "}
          <details className="jog" data-jog="">
            <summary>Move the joints yourself</summary>
            <div className="jog__grid" data-jog-grid="" />
            {" "}
            <button className="button button--small" type="button" data-jog-home="">Home position</button>
            {" "}
          </details>
          <dl className="spec" aria-label="Manufacturer specification of the myCobot 280 Pi">
            <div>
              <dt>Degrees of freedom (DOF)</dt>
              <dd>6</dd>
            </div>
            <div>
              <dt>Working radius</dt>
              <dd>280 mm</dd>
            </div>
            <div>
              <dt>Payload</dt>
              <dd>250 g</dd>
            </div>
            <div>
              <dt>Repeatability</dt>
              <dd>±0.5 mm</dd>
            </div>
            <div>
              <dt>Mass</dt>
              <dd>860 g</dd>
            </div>
            <div>
              <dt>Computer</dt>
              <dd>Raspberry Pi 4 Model B</dd>
            </div>
          </dl>
          <p className="scope">
            <span className="scope__mark" aria-hidden="true" />
            A demonstrated gesture-to-tactile pipeline — not unrestricted ASL translation or certified Braille. The arm here runs in your browser on the manufacturer’s published geometry and joint limits.
          </p>
        </article>
      </div>
    </section>
  );
}
