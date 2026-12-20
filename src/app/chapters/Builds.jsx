// Chapter #builds.
export function Builds() {
  return (
    <section className="chapter chapter--reel" id="builds" data-chapter="builds" data-title="Built by hand" aria-labelledby="builds-title">
      <div className="step step--hold step--reel" data-cam="builds" data-hold="" data-reel-step="">
        <div className="hold__pin">
          <div className="reel" data-reel="">
            <header className="reel__head">
              <p className="panel__label">
                <span>05</span>
                Built by hand
              </p>
              <h2 className="reel__title" id="builds-title" data-split="lines">
                Servomotors, solenoids
                {" "}
                <em>and a lot of jumper wire.</em>
              </h2>
              <p className="reel__lede">Prototypes from my internship, laboratory courses and team projects. Open one for the full story.</p>
              <p className="reel__count" aria-hidden="true">
                <b data-reel-count="">01</b>
                <span>/ 06</span>
              </p>
            </header>
            <ol className="reel__track" data-reel-track="">
              <li className="plate plate--tall" data-tilt="soft">
                <button className="plate__open" type="button" data-plate-open="" aria-haspopup="dialog" data-cursor="Open">
                  <span className="plate__media">
                    <img src="/img/build-six-axis-arm.webp" alt="A yellow and white six-axis servomotor arm with printed parts, on a desk." width="404" height="720" loading="lazy" decoding="async" style={{ objectPosition: "50% 30%" }} />
                  </span>
                  <span className="plate__no">01</span>
                  <span className="plate__meta">Manipulator control · Dec 2025</span>
                  <span className="plate__title">
                    A target for the gripper,
                    {" "}
                    <em>six joints to move.</em>
                  </span>
                </button>
                {" "}
                <div className="plate__more" hidden>
                  {" "}
                  <p>I designed and built a six-axis servomotor arm for pick-and-place. IK turned the tool pose I wanted into joint targets; then I sequenced object sorting and path-based moves.</p>
                  {" "}
                  <p className="plate__scope">A point alone doesn’t say how the gripper should approach. The tool pose does.</p>
                  {" "}
                </div>
                {" "}
              </li>
              <li className="plate plate--square" data-tilt="soft">
                <button className="plate__open" type="button" data-plate-open="" aria-haspopup="dialog" data-cursor="Open">
                  <span className="plate__media">
                    <img src="/img/build-humanoid.webp" alt="The torso and legs of a servomotor-driven humanoid robot with blue printed parts and a two-cell battery pack." width="720" height="594" loading="lazy" decoding="async" />
                  </span>
                  <span className="plate__no">02</span>
                  <span className="plate__meta">Humanoid locomotion · 12 DOF · Dec 2025</span>
                  <span className="plate__title">
                    Teaching a humanoid
                    {" "}
                    <em>a repeatable step.</em>
                  </span>
                </button>
                {" "}
                <div className="plate__more" hidden>
                  {" "}
                  <p>Built around an ESP32 and twelve servomotors. I wrote the walking sequence with the whole step in mind — hip, knee and ankle moving together — and managed actuator power.</p>
                  {" "}
                  <p className="plate__scope">A programmed gait, not active balance: the walk uses no sensor feedback.</p>
                  {" "}
                </div>
                {" "}
              </li>
              <li className="plate plate--wide" data-tilt="soft">
                <button className="plate__open" type="button" data-plate-open="" aria-haspopup="dialog" data-cursor="Open">
                  <span className="plate__media">
                    <img src="/img/build-spider-q.webp" alt="SPIDER-Q, a four-legged robot with yellow printed brackets and white legs." width="720" height="404" loading="lazy" decoding="async" />
                  </span>
                  <span className="plate__no">03</span>
                  <span className="plate__meta">SPIDER-Q · quadruped · Dec 2025</span>
                  <span className="plate__title">
                    A gait starts
                    {" "}
                    <em>before the first step.</em>
                  </span>
                </button>
                {" "}
                <div className="plate__more" hidden>
                  {" "}
                  <p>An Arduino Nano running pulse-width modulation (PWM) gait sequences. A buck converter and separate power lines for logic and servomotors stopped the controller resetting mid-step; calibrated servomotors made one command repeatable.</p>
                  {" "}
                  <p className="plate__scope">Preset gaits from calibrated mechanics — not autonomous terrain adaptation.</p>
                  {" "}
                </div>
                {" "}
              </li>
              <li className="plate plate--diagram" data-tilt="soft">
                <button className="plate__open" type="button" data-plate-open="" aria-haspopup="dialog" data-cursor="Open">
                  <span className="plate__media plate__media--diagram">
                    <svg viewBox="0 0 420 260" role="img" aria-label="Diagram: tilt, voice and button inputs on a phone app send direction commands over Bluetooth to an Arduino robot." data-draw="">
                      <g className="dg">
                        <text x="18" y="62">Tilt</text>
                        <text x="18" y="80" className="dg__s">phone gyroscope</text>
                        <text x="18" y="132">Speak</text>
                        <text x="18" y="150" className="dg__s">voice command</text>
                        <text x="18" y="202">Press</text>
                        <text x="18" y="220" className="dg__s">on-screen button</text>
                        <path d="M122 70h16v130h-16M138 135h12" />
                        <rect x="152" y="108" width="88" height="54" rx="3" />
                        <text x="196" y="132" textAnchor="middle">Phone</text>
                        <text x="196" y="149" textAnchor="middle" className="dg__s">app</text>
                        <path d="M242 135h70" className="dg__link" />
                        <path d="M306 129l8 6-8 6" />
                        <text x="278" y="122" textAnchor="middle" className="dg__s">Bluetooth</text>
                        <text x="278" y="156" textAnchor="middle" className="dg__s">direction</text>
                        <rect x="318" y="108" width="86" height="54" rx="3" />
                        <text x="361" y="132" textAnchor="middle">Arduino</text>
                        <text x="361" y="149" textAnchor="middle" className="dg__s">robot</text>
                      </g>
                    </svg>
                  </span>
                  <span className="plate__no">04</span>
                  <span className="plate__meta">Human–robot interaction · Apr–May 2025</span>
                  <span className="plate__title">
                    Three ways to steer
                    {" "}
                    <em>one mobile robot.</em>
                  </span>
                </button>
                {" "}
                <div className="plate__more" hidden>
                  {" "}
                  <p>Our team used a smartphone as the controller: tilting it, speaking a command or pressing a button all drove the same Arduino robot over one Bluetooth link.</p>
                  {" "}
                  <p className="plate__scope">User-controlled: the phone decides, not the robot.</p>
                  {" "}
                </div>
                {" "}
              </li>
              <li className="plate plate--wide" data-tilt="soft">
                <button className="plate__open" type="button" data-plate-open="" aria-haspopup="dialog" data-cursor="Open">
                  <span className="plate__media">
                    <img src="/img/build-road-profile.webp" alt="A small two-wheeled test car with an ultrasonic sensor, a microcontroller board and many jumper wires." width="1280" height="720" loading="lazy" decoding="async" />
                  </span>
                  <span className="plate__no">05</span>
                  <span className="plate__meta">Embedded sensing · AT89C51 · Sep–Nov 2024</span>
                  <span className="plate__title">
                    Reading changes
                    {" "}
                    <em>in the road surface.</em>
                  </span>
                </button>
                {" "}
                <div className="plate__more" hidden>
                  {" "}
                  <p>An ultrasonic sensor and an 8051-family AT89C51 microcontroller that tell humps from potholes and show the result on a liquid-crystal display (LCD), so the user sees a label, not a raw distance.</p>
                  {" "}
                  <p className="plate__scope">Distance measurement and basic classification; no field accuracy is claimed.</p>
                  {" "}
                </div>
                {" "}
              </li>
              <li className="plate plate--pair" data-tilt="soft">
                <button className="plate__open" type="button" data-plate-open="" aria-haspopup="dialog" data-cursor="Open">
                  <span className="plate__media plate__media--pair">
                    <img src="/img/build-tap.webp" alt="A water container on a stand with a solenoid valve and a tube feeding a bucket." width="720" height="1280" loading="lazy" decoding="async" />
                    <img src="/img/build-tap-electronics.webp" alt="An Arduino Uno, a relay module and a buzzer wired inside a clear plastic box." width="1400" height="874" loading="lazy" decoding="async" />
                  </span>
                  <span className="plate__no">06</span>
                  <span className="plate__meta">Embedded automation · Sep 2024 – Jan 2025</span>
                  <span className="plate__title">
                    Stopping a tap
                    {" "}
                    <em>when the container is full.</em>
                  </span>
                </button>
                {" "}
                <div className="plate__more" hidden>
                  {" "}
                  <p>With two teammates I wired a water-level sensor, relay and solenoid valve to an Arduino Uno, so the tap shuts itself instead of relying on a timer or someone watching.</p>
                  {" "}
                  <p className="plate__scope">It stops the flow when full. We didn’t measure water saved, so I don’t claim a number.</p>
                  {" "}
                </div>
                {" "}
              </li>
            </ol>
            <div className="reel__rail" aria-hidden="true">
              <span data-reel-progress="" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
