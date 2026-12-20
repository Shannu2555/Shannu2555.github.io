// Chapter #studies.
export function Studies() {
  return (
    <section className="chapter" id="studies" data-chapter="studies" data-title="Field studies" aria-labelledby="studies-title">
      <div className="step" data-cam="studies">
        <article className="panel panel--left">
          <p className="panel__label">
            <span>03</span>
            Field studies
          </p>
          <h2 className="panel__title" id="studies-title" data-split="lines">
            Five questions I asked
            {" "}
            <em>of my own robots.</em>
          </h2>
          <p>Each figure ahead replays the recorded run from its repository, and every number is measured against ground truth. Each study ends with how far the result goes.</p>
          <ol className="index-list">
            <li>
              <a href="#study-01">
                <span>01</span>
                Warehouse navigation
              </a>
            </li>
            <li>
              <a href="#study-02">
                <span>02</span>
                Path tracking
              </a>
            </li>
            <li>
              <a href="#study-03">
                <span>03</span>
                Sensor fusion
              </a>
            </li>
            <li>
              <a href="#study-04">
                <span>04</span>
                Camera line following
              </a>
            </li>
            <li>
              <a href="#study-05">
                <span>05</span>
                Digital twin guard
              </a>
            </li>
          </ol>
        </article>
      </div>
      {" "}
      {" "}
      <article className="study" id="study-01" aria-labelledby="s1-title">
        <div className="step" data-cam="nav">
          <div className="panel panel--left">
            <p className="panel__label">
              <span>Study 01</span>
              Warehouse navigation · Nov 2026
            </p>
            <h3 className="panel__title panel__title--small" id="s1-title">
              Nav2 said “arrived.”
              {" "}
              <em>Where did the robot stop?</em>
            </h3>
            <p>I wrote a 2D simulator for a differential-drive warehouse robot and mapped a 12 × 8 m floor with simultaneous localisation and mapping (SLAM). Then I sent it to 20 pick locations using adaptive Monte Carlo localisation (AMCL) and Nav2 — once with stock parameters, once with mine.</p>
            <dl className="numbers">
              <div>
                <dt>Mean stop error</dt>
                <dd>
                  <s>21.0</s>
                  <span className="arrow">→</span>
                  <b>4.9</b>
                  <small>cm</small>
                </dd>
              </div>
              <div>
                <dt>Stops within 10 cm</dt>
                <dd>
                  <s>1</s>
                  <span className="arrow">→</span>
                  <b>20</b>
                  <small>of 20</small>
                </dd>
              </div>
              <div>
                <dt>Worst stop</dt>
                <dd>
                  <s>32.0</s>
                  <span className="arrow">→</span>
                  <b>7.5</b>
                  <small>cm</small>
                </dd>
              </div>
              <div>
                <dt>What it cost</dt>
                <dd>
                  <s>11.6</s>
                  <span className="arrow">→</span>
                  <b className="cost">13.1</b>
                  <small>min per route</small>
                </dd>
              </div>
            </dl>
            {" "}
            <div className="segmented" role="group" aria-label="Nav2 parameters" data-control="goals-config">
              <button type="button" data-value="default" aria-pressed="true">Stock Nav2</button>
              <button type="button" data-value="tuned" aria-pressed="false">My tuning</button>
            </div>
            {" "}
            <p className="readout" data-goals-readout="" aria-live="polite">Stock parameters · mean 21.0 cm</p>
            <p className="legend">
              <span className="key key--deviation">True stop error, drawn ×4</span>
              <span className="key key--verified">Goal tolerance</span>
            </p>
          </div>
        </div>
        <div className="step" data-cam="nav-detail">
          <div className="panel panel--left">
            <p className="panel__label">
              <span>Study 01</span>
              What I changed
            </p>
            <blockquote className="pull">“Nav2 wasn’t lying. It was just happy with 25 cm.”</blockquote>
            <ul className="diff" data-param-diff="" />
            <p className="scope">
              <span className="scope__mark" aria-hidden="true" />
              I measured stopping position, not picking success. The robot and its laser scanner ran in my own kinematic simulator: no wheel slip, no payload, no real dynamics.
            </p>
            <p className="links">
              <a href="https://github.com/Shannu2555/ros2-amr-slam-nav2" data-cursor="Open">
                <svg className="icon icon--logo">
                  <use href="#i-github" />
                </svg>
                Code, logs and plots
                <svg className="icon icon--ne">
                  <use href="#i-arrow-up-right" />
                </svg>
              </a>
            </p>
          </div>
        </div>
      </article>
      {" "}
      {" "}
      <article className="study" id="study-02" aria-labelledby="s2-title">
        <div className="step" data-cam="track">
          <div className="panel panel--right">
            <p className="panel__label">
              <span>Study 02</span>
              Path tracking · Oct 2026
            </p>
            <h3 className="panel__title panel__title--small" id="s2-title">
              Can a robot stay closer
              {" "}
              <em>to a square path?</em>
            </h3>
            <p>I built a nonlinear controller using model predictive control (MPC), solved with CasADi and the Interior Point Optimizer (IPOPT), and raced it against my pure pursuit controller: the same robot, the same paths, the same 0.35 m/s.</p>
            <dl className="numbers">
              <div>
                <dt>Root-mean-square (RMS) error · square</dt>
                <dd>
                  <s>3.46</s>
                  <span className="arrow">→</span>
                  <b>0.90</b>
                  <small>cm</small>
                </dd>
              </div>
              <div>
                <dt>RMS error · figure eight</dt>
                <dd>
                  <s>2.31</s>
                  <span className="arrow">→</span>
                  <b>0.73</b>
                  <small>cm</small>
                </dd>
              </div>
              <div>
                <dt>MPC solve time</dt>
                <dd>
                  <b className="plain">3.4</b>
                  <small>ms median · 5.3 ms at the 95th percentile</small>
                </dd>
              </div>
            </dl>
            <div className="controls">
              <div className="segmented" role="group" aria-label="Reference path" data-control="tracking-path">
                <button type="button" data-value="square" aria-pressed="true">Square</button>
                <button type="button" data-value="eight" aria-pressed="false">Figure eight</button>
              </div>
              <button type="button" className="play" data-control="tracking-play" aria-pressed="true">
                <span className="play__icon" aria-hidden="true" />
                <span className="play__text">Pause</span>
              </button>
            </div>
            <label className="scrub">
              <span className="sr">Replay time</span>
              <input type="range" min="0" max="1000" defaultValue="0" data-control="tracking-time" />
            </label>
            <p className="readout" data-tracking-readout="" aria-live="off">0.0 s</p>
            <p className="legend">
              <span className="key key--signal">MPC</span>
              <span className="key key--steel">Pure pursuit</span>
              <span className="key key--intent">Reference</span>
            </p>
            <p className="scope">
              <span className="scope__mark" aria-hidden="true" />
              One clean lap per controller with ideal odometry. It compares my two configurations, not the best possible tuning of either. Curtain height is cross-track error, drawn ×10.
            </p>
            <p className="links">
              <a href="https://github.com/Shannu2555/ros2-nmpc-diffdrive" data-cursor="Open">
                <svg className="icon icon--logo">
                  <use href="#i-github" />
                </svg>
                Code, logs and plots
                <svg className="icon icon--ne">
                  <use href="#i-arrow-up-right" />
                </svg>
              </a>
            </p>
          </div>
        </div>
      </article>
      {" "}
      {" "}
      <article className="study" id="study-03" aria-labelledby="s3-title">
        <div className="step" data-cam="fusion">
          <div className="panel panel--left">
            <p className="panel__label">
              <span>Study 03</span>
              Sensor fusion · Oct 2026
            </p>
            <h3 className="panel__title panel__title--small" id="s3-title">
              When the wheels slip,
              {" "}
              <em>does the gyroscope help?</em>
            </h3>
            <p>I gave a robot slightly mismatched wheels and an icy corner, drove five laps of a rounded square in Gazebo and compared every position estimate with ground truth. Height is time: 187 s, five laps.</p>
            <dl className="numbers">
              <div>
                <dt>Final error · icy corner</dt>
                <dd>
                  <s>5.97</s>
                  <span className="arrow">→</span>
                  <b>0.59</b>
                  <small>m</small>
                </dd>
              </div>
              <div>
                <dt>Final error · normal floor</dt>
                <dd>
                  <s>1.01</s>
                  <span className="arrow">→</span>
                  <b>0.20</b>
                  <small>m</small>
                </dd>
              </div>
              <div>
                <dt>Extended Kalman filter (EKF) on wheels alone</dt>
                <dd>
                  <b className="plain">5.97</b>
                  <small>m · no better</small>
                </dd>
              </div>
            </dl>
            <div className="controls">
              <div className="segmented" role="group" aria-label="Floor" data-control="fusion-floor">
                <button type="button" data-value="icy" aria-pressed="true">Icy corner</button>
                <button type="button" data-value="floor" aria-pressed="false">Normal floor</button>
              </div>
              <div className="segmented" role="group" aria-label="View" data-control="fusion-view">
                <button type="button" data-value="tower" aria-pressed="true">Time as height</button>
                <button type="button" data-value="plan" aria-pressed="false">Plan view</button>
              </div>
            </div>
            <p className="readout" data-fusion-readout="" aria-live="off">Lap 1 of 5</p>
            <p className="legend">
              <span className="key key--signal">Ground truth</span>
              <span className="key key--pale">Wheel odometry</span>
              <span className="key key--intent">EKF · wheels and gyroscope</span>
            </p>
            <p className="scope">
              <span className="scope__mark" aria-hidden="true" />
              Fusion did not always help. With perfectly calibrated wheels on a grippy floor, raw odometry was almost exact, and adding the gyroscope introduced about 0.24 m of final error.
            </p>
            <p className="links">
              <a href="https://github.com/Shannu2555/ros2-ekf-sensor-fusion" data-cursor="Open">
                <svg className="icon icon--logo">
                  <use href="#i-github" />
                </svg>
                Code, logs and plots
                <svg className="icon icon--ne">
                  <use href="#i-arrow-up-right" />
                </svg>
              </a>
            </p>
          </div>
        </div>
      </article>
      {" "}
      {" "}
      <article className="study" id="study-04" aria-labelledby="s4-title">
        <div className="step" data-cam="vision">
          <div className="panel panel--right">
            <p className="panel__label">
              <span>Study 04</span>
              Camera line following · Nov 2026
            </p>
            <h3 className="panel__title panel__title--small" id="s4-title">
              When a shadow crosses
              {" "}
              <em>the line.</em>
            </h3>
            <p>I built a camera simulator for a TurtleBot3-style robot, warped the image to a bird’s-eye view with OpenCV and fitted the line with random sample consensus (RANSAC). Four steering setups, three tracks, two kinds of lighting, three speeds, three seeds: 216 runs.</p>
            <div className="matrix" data-matrix="" aria-label="Laps completed out of 27 per lighting condition">
              <p className="matrix__head">
                <span />
                <span>Clean light</span>
                <span>Difficult light</span>
              </p>
            </div>
            {" "}
            <div className="segmented segmented--wrap" role="group" aria-label="Steering controller" data-control="vision-ctrl">
              <button type="button" data-value="centroid_pid" aria-pressed="false">Centroid baseline</button>
              <button type="button" data-value="pid" aria-pressed="false">Look-ahead control</button>
              <button type="button" data-value="pure_pursuit" aria-pressed="true">Pure pursuit</button>
              <button type="button" data-value="stanley_ff" aria-pressed="false">Stanley with feedforward</button>
            </div>
            {" "}
            <div className="controls">
              <span className="controls__label">Speed, m/s</span>
              <div className="segmented" role="group" aria-label="Speed" data-control="vision-speed">
                <button type="button" data-value="0.12" aria-pressed="false">0.12</button>
                <button type="button" data-value="0.19" aria-pressed="true">0.19</button>
                <button type="button" data-value="0.26" aria-pressed="false">0.26</button>
              </div>
            </div>
            <p className="readout" data-vision-readout="" aria-live="polite">Replaying pure pursuit at 0.19 m/s</p>
            <p className="aside">Six fit-based runs left the line at the same place, about 38 % into the lap. Three controllers failing in one spot is a perception problem, not a steering one.</p>
            <p className="scope">
              <span className="scope__mark" aria-hidden="true" />
              All in my own simulator: modelled lens, shadows and glare, no motor dynamics or wheel slip. Three seeds per cell is small, and the controllers were tuned on the same tracks they were tested on.
            </p>
            <p className="links">
              <a href="https://github.com/Shannu2555/opencv-line-follower" data-cursor="Open">
                <svg className="icon icon--logo">
                  <use href="#i-github" />
                </svg>
                Code, logs and plots
                <svg className="icon icon--ne">
                  <use href="#i-arrow-up-right" />
                </svg>
              </a>
            </p>
          </div>
        </div>
      </article>
      {" "}
      {" "}
      <article className="study" id="study-05" aria-labelledby="s5-title">
        <div className="step" data-cam="twin">
          <div className="panel panel--left">
            <p className="panel__label">
              <span>Study 05</span>
              Digital Twin Guard for Autonomous Mobile Robots · Nov 2026
            </p>
            <h3 className="panel__title panel__title--small" id="s5-title">
              Checking a robot’s motion
              {" "}
              <em>against its digital twin.</em>
            </h3>
            <p>In ROS 2 and C++, I gave a simulated mobile robot and its digital twin the same intended motion, then checked where their accounts disagreed. I paired readings by timestamp: comparing different moments of the same turn would make ordinary motion look like an attack.</p>
            <div className="controls">
              <div className="segmented" role="group" aria-label="Trial" data-control="twin-case">
                <button type="button" data-value="normal" aria-pressed="false">Normal</button>
                <button type="button" data-value="fault" aria-pressed="true">Wheel fault</button>
                <button type="button" data-value="attack" aria-pressed="false">Spoofed odometry</button>
              </div>
              <div className="segmented" role="group" aria-label="Pairing" data-control="twin-pairing">
                <button type="button" data-value="time" aria-pressed="true">Pair by timestamp</button>
                <button type="button" data-value="order" aria-pressed="false">Pair by arrival</button>
              </div>
            </div>
            <ol className="log" data-twin-log="" aria-live="polite" />
            <p className="scope">
              <span className="scope__mark" aria-hidden="true" />
              <strong>Illustration of the method, not trial data.</strong>
              {" "}
              A mismatch tells me where to investigate, not what caused it; these findings apply to the simulated trials and don’t validate a deployed security product.
            </p>
          </div>
        </div>
      </article>
      <div className="step step--short" data-cam="also">
        <aside className="panel panel--right panel--note" id="also" aria-labelledby="also-title">
          <p className="panel__label" id="also-title">
            <span>Also</span>
            Dynamic route planning in disaster zones · Sep–Nov 2025
          </p>
          <p>A system for finding safe, efficient routes through a disaster zone as roads are reported blocked or damaged, updated in real time, with route-planning and resource-allocation algorithms combined so that supplies get through faster.</p>
        </aside>
      </div>
    </section>
  );
}
