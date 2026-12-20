// Chapter #profile.
import { InlineIcon } from "../InlineIcon.jsx";

export function Profile() {
  return (
    <section className="chapter" id="profile" data-chapter="profile" data-title="Profile" aria-labelledby="profile-title">
      <div className="step" data-cam="profile">
        <article className="panel panel--left">
          <p className="panel__label">
            <span>01</span>
            Profile
          </p>
          <h2 className="panel__title" id="profile-title" data-split="lines">
            Mechanical first.
            {" "}
            <em>Then I make it move.</em>
          </h2>
          <p>I’m a mechanical engineering student specialising in robotics and AI. I like the whole chain: a part in SOLIDWORKS or Fusion 360, the fabrication, the wiring, the control code in Python, C++ and the Robot Operating System 2 (ROS 2) — and then the measurement that tells me whether it worked.</p>
          <ul className="abilities" aria-label="What I do">
            <li>
              <b>
                <InlineIcon name="projection" className="icon icon--ability icon--projection" />
                Design
              </b>
              <span>CAD parts and assemblies, drawn for fabrication</span>
            </li>
            <li>
              <b>
                <InlineIcon name="nut" className="icon icon--ability icon--nut" />
                Make
              </b>
              <span>Machining, 3D printing, welding, wiring</span>
            </li>
            <li>
              <b>
                <InlineIcon name="loop" className="icon icon--ability icon--loop" />
                Control
              </b>
              <span>Kinematics, controllers and estimators</span>
            </li>
            <li>
              <b>
                <InlineIcon name="reticle" className="icon icon--ability icon--reticle" />
                Verify
              </b>
              <span>Results checked against ground truth</span>
            </li>
          </ul>
          <dl className="facts">
            <div>
              <dt>Studying</dt>
              <dd>Bachelor of Technology (B.Tech), Mechanical Engineering — Robotics and AI · Amrita Vishwa Vidyapeetham, Bengaluru · 2023 – present</dd>
            </div>
            <div>
              <dt>Looking for</dt>
              <dd>Robotics and mechanical design roles</dd>
            </div>
          </dl>
        </article>
      </div>
      <div className="step" data-cam="anatomy">
        <article className="panel panel--left">
          <p className="panel__label">
            <span>01</span>
            Anatomy
          </p>
          <h2 className="panel__title" data-split="lines">
            Read a machine
            {" "}
            <em>as an assembly.</em>
          </h2>
          <p>The arm beside you is an ABB IRB 2400, a six-axis industrial robot, built from ABB’s own geometry on its real link lengths and joint limits, then pulled apart link by link. Its wrist axes meet at one point, so position and orientation solve separately: the inverse kinematics (IK) run in closed form, live, every frame.</p>
          <div className="panel__actions">
            <button className="button button--small" type="button" data-explode="" aria-pressed="true" data-magnetic="">
              <InlineIcon name="explode" className="icon icon--explode" />
              <span className="button__label" data-explode-label="">Assemble it</span>
            </button>
          </div>
          <p className="scope">
            <span className="scope__mark" aria-hidden="true" />
            ABB’s robot, shown for its kinematics — not a machine I designed. Geometry from the ROS-Industrial support package for the IRB 2400.
          </p>
        </article>
      </div>
      <div className="step step--hold" data-cam="systems" data-hold="">
        <div className="hold__pin">
          <article className="panel panel--left">
            <p className="panel__label">
              <span>01</span>
              Systems
            </p>
            <h2 className="panel__title" data-split="lines">
              Then read it
              {" "}
              <em>as a system.</em>
            </h2>
            <p>Machines are easier to reason about as subsystems with clear interfaces. Here is an agricultural spraying drone, split the way I would split it for a design review: propulsion, airframe, spraying, power and sensing. Keep scrolling: it flies the row, then comes apart in the air.</p>
            {" "}
            <ol className="subsystems" aria-label="Subsystems of the drone">
              {" "}
              <li>
                <b>Propulsion</b>
                6 motors, folding propellers
              </li>
              {" "}
              <li>
                <b>Spraying</b>
                Tank, pump, 6 nozzles
              </li>
              {" "}
              <li>
                <b>Power</b>
                Swappable battery
              </li>
              {" "}
              <li>
                <b>Sensing</b>
                Satellite antennas, terrain radar
              </li>
              {" "}
            </ol>
            {" "}
            <div className="panel__actions">
              <button className="button button--small" type="button" data-drone-explode="" aria-pressed="false" data-magnetic="">
                <InlineIcon name="explode" className="icon icon--explode" />
                <span className="button__label" data-drone-explode-label="">Take it apart</span>
              </button>
            </div>
            <p className="scope">
              <span className="scope__mark" aria-hidden="true" />
              A study model I built for this page — not a drone I designed or flew. Its layout follows the common six-rotor spraying configuration.
            </p>
          </article>
        </div>
      </div>
      <div className="step" data-cam="method">
        <article className="panel panel--left panel--wide">
          <p className="panel__label">
            <span>01</span>
            How I work
          </p>
          <h2 className="panel__title" data-split="lines">
            A status message is a claim.
            {" "}
            <em>I check it.</em>
          </h2>
          <ol className="principles">
            <li>
              <span>Measure the result, not the status.</span>
              {" "}
              The ROS 2 Navigation 2 stack (Nav2) reported success at all 20 pick locations. The robot had stopped up to 32 cm away.
            </li>
            <li>
              <span>Find where it breaks before tuning.</span>
              {" "}
              Three steering controllers lost the line at the same spot — a perception problem, not another gain to retune.
            </li>
            <li>
              <span>Say how far the result goes.</span>
              {" "}
              Every study on this page ends with its limits, because a chart should never claim more than the test did.
            </li>
          </ol>
        </article>
      </div>
    </section>
  );
}
