// Chapter #experience.
import { InlineIcon } from "../InlineIcon.jsx";

export function Experience() {
  return (
    <section className="chapter" id="experience" data-chapter="experience" data-title="Experience" aria-labelledby="experience-title">
      <div className="step" data-cam="experience">
        <article className="panel panel--left panel--roles">
          <p className="panel__label">
            <span>06</span>
            Experience
          </p>
          <h2 className="panel__title" id="experience-title" data-split="lines">
            Most of what I know about fabrication
            {" "}
            <em>I learned next to other people.</em>
          </h2>
          <ol className="roles">
            <li className="role">
              <p className="role__when">May–Jul 2026</p>
              <h3 className="role__who">
                CESS Dynamics Private Limited
                {" "}
                <span>Mechanical Design Intern</span>
              </h3>
              <p className="role__what">Designed an automated guided vehicle (AGV) chassis in SOLIDWORKS and Fusion 360, checked the component layout for fit, and revised the parts for fabrication and assembly after design reviews.</p>
            </li>
            <li className="role">
              <p className="role__when">Dec 2025 – Jan 2026</p>
              <h3 className="role__who">
                Starfetch Innovations, Kakinada
                {" "}
                <span>{"Technical Research and Development (R&D) Intern · Robotics and Internet of Things (IoT)"}</span>
              </h3>
              <p className="role__what">Wired sensors to Arduino and ESP32 boards and tested firmware for robotics and IoT prototypes. Led hands-on workshops in Kakinada and Visakhapatnam where students built and debugged their own circuits.</p>
            </li>
            <li className="role role--link">
              <p className="role__when">May 2025 – Feb 2026</p>
              <h3 className="role__who">
                Team Odyssey
                {" "}
                <span>Amrita rover team · Design and fabrication</span>
              </h3>
              <p className="role__result">31st · International Rover Challenge (IRC) 2026</p>
              <a className="role__go" href="#odyssey" data-cursor="Go">
                The motor casings
                <svg className="icon icon--s">
                  <use href="#i-arrow-down" />
                </svg>
              </a>
            </li>
            <li className="role">
              <p className="role__when">2025 season</p>
              <h3 className="role__who">
                Amrita Robotics
                {" "}
                <span>Robocon mechanical team</span>
              </h3>
              <p className="role__what">Designed structural parts and made them by computer numerical control (CNC) machining, 3D printing and welding, then fitted them to the robot.</p>
              <p className="role__result">National finals · Asia-Pacific Broadcasting Union (ABU) Robocon 2025</p>
            </li>
            <li className="role role--link">
              <p className="role__when">Jul–Oct 2024</p>
              <h3 className="role__who">
                Team Vegam
                {" "}
                <span>Formula Kart Design Challenge · Braking subsystem</span>
              </h3>
              <p className="role__result">8th overall in India · Fraternity of Mechanical and Automotive Engineers (FMAE) Formula Kart Design Challenge, Season 8</p>
              <a className="role__go" href="#vegam" data-cursor="Go">
                The brake
                <svg className="icon icon--s">
                  <use href="#i-arrow-down" />
                </svg>
              </a>
            </li>
            <li className="role">
              <p className="role__when">2025</p>
              <h3 className="role__who">
                The Robotics Society Overnight Hackathon
                {" "}
                <span>Mechanical department</span>
              </h3>
              <p className="role__result">3rd place</p>
            </li>
          </ol>
        </article>
      </div>
      <div className="step step--hold" data-cam="odyssey" data-hold="" id="odyssey">
        <div className="hold__pin">
          <article className="panel panel--left" aria-labelledby="odyssey-title">
            <p className="panel__label">
              <span>06</span>
              Team Odyssey · May 2025 – Feb 2026
            </p>
            <h3 className="panel__title panel__title--small" id="odyssey-title" data-split="lines">
              A motor casing
              {" "}
              <em>at every wheel.</em>
            </h3>
            <p>On our university rover team I designed the motor casings and their mounts in Fusion 360, helped fabricate them and fitted them to the rover. Each casing holds a wheel’s drive motor and carries that wheel’s load into the suspension.</p>
            {" "}
            <p className="aside">The rover here is drawn for context, with a rocker-bogie suspension solved live from the ground under each wheel. Scroll and it crosses the yard; or take the controls.</p>
            {" "}
            <div className="panel__actions">
              <button className="button button--small" type="button" data-rover-casing="" aria-pressed="false" data-magnetic="">
                <InlineIcon name="explode" className="icon icon--explode" />
                <span className="button__label" data-rover-casing-label="">Open the motor casing</span>
              </button>
              <button className="button button--small button--solid" type="button" data-rover-drive="" data-magnetic="">
                <span className="button__label">Drive it</span>
                <span className="button__icon" aria-hidden="true">
                  <svg className="icon icon--tilt">
                    <use href="#i-joystick" />
                  </svg>
                </span>
              </button>
            </div>
            <p className="result">
              <b>
                31
                <sup>st</sup>
              </b>
              <span>IRC 2026</span>
            </p>
            <p className="scope">
              <span className="scope__mark" aria-hidden="true" />
              Representative model, not our team’s CAD. Vermilion marks the part types I designed: the motor casings and their mounts.
            </p>
          </article>
        </div>
      </div>
      <div className="step step--hold" data-cam="vegam" data-hold="" id="vegam">
        <div className="hold__pin">
          <article className="panel panel--left" aria-labelledby="vegam-title">
            <p className="panel__label">
              <span>06</span>
              Team Vegam · Jul–Oct 2024
            </p>
            <h3 className="panel__title panel__title--small" id="vegam-title" data-split="lines">
              Stopping a kart
              {" "}
              <em>is a hydraulic problem.</em>
            </h3>
            <p>For the FMAE Formula Kart Design Challenge I helped design, assemble and test the braking subsystem of our kart, number 56. The pedal pushes a master cylinder; line pressure drives the caliper pistons, which squeeze the pads onto a disc on the rear axle.</p>
            <div className="panel__actions">
              <button className="button button--small button--solid button--hold" type="button" data-brake-hold="" aria-pressed="false" data-magnetic="">
                <InlineIcon name="brake" className="icon icon--brake" />
                <span className="button__label">Hold to brake</span>
              </button>
              <button className="button button--small" type="button" data-brake-explode="" aria-pressed="false" data-magnetic="">
                <InlineIcon name="explode" className="icon icon--explode" />
                <span className="button__label" data-brake-explode-label="">Take it apart</span>
              </button>
            </div>
            <p className="readout readout--meters" data-brake-readout="" aria-live="off" />
            <div className="photos" aria-label="Team Vegam at the event">
              <img src="/img/team-vegam-track.webp" alt="Team Vegam’s kart number 56 on the track with a driver in a red helmet." width="1280" height="720" loading="lazy" decoding="async" data-cursor="View" />
              <img src="/img/team-vegam-crew.webp" alt="Team Vegam members working on the kart in the pit area." width="1280" height="960" loading="lazy" decoding="async" data-cursor="View" />
            </div>
            <p className="result">
              <b>
                8
                <sup>th</sup>
              </b>
              <span>overall in India · Season 8</span>
            </p>
            <p className="scope">
              <span className="scope__mark" aria-hidden="true" />
              Representative rear-brake assembly, not our team’s drawings. Scrolling takes it apart along its assembly directions.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
