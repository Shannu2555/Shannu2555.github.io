// Chapter #skills.
export function Skills() {
  return (
    <section className="chapter" id="skills" data-chapter="skills" data-title="Skills" aria-labelledby="skills-title">
      <div className="step step--map" data-cam="skills">
        <article className="panel panel--left panel--map">
          <p className="panel__label">
            <span>07</span>
            Skills, mapped
          </p>
          <h2 className="panel__title panel__title--small" id="skills-title" data-split="lines">
            Every skill points to
            {" "}
            <em>where I used it.</em>
          </h2>
          <p className="panel__more">The camera has risen above the whole workcell. Choose a group and the places where I used it light up on the map.</p>
          <div className="groups" role="group" aria-label="Skill groups" data-skill-groups="" />
          <p className="readout" data-skill-places="" aria-live="polite">All nine places are on the map. Choose a group to light the ones it was used in.</p>
          <p className="links">
            <a href="#skills-list">
              The full index
              <svg className="icon icon--s">
                <use href="#i-arrow-down" />
              </svg>
            </a>
          </p>
        </article>
      </div>
      <div className="step step--auto" data-cam="skills-list" id="skills-list">
        <div className="index">
          <header className="index__head">
            <p className="panel__label">
              <span>07</span>
              The index
            </p>
            <h2 className="index__title" data-split="lines">
              Every skill,
              {" "}
              <em>and where I used it.</em>
            </h2>
          </header>
          <div className="index__groups">
            <section className="index__group" data-skill-group="" aria-labelledby="ix-1">
              <h3 id="ix-1">
                <span>01</span>
                <svg className="icon icon--group">
                  <use href="#i-chain" />
                </svg>
                Robot software
              </h3>
              <ul>
                <li data-skill="nav twin track fusion vision now">
                  <span>
                    ROS 2 (Humble)
                    <svg className="icon icon--logo icon--tool">
                      <use href="#i-ros" />
                    </svg>
                  </span>
                  <small>Studies 01–05 · now</small>
                </li>
                <li data-skill="nav now">
                  <span>Nav2 · AMCL</span>
                  <small>Study 01 · now</small>
                </li>
                <li data-skill="nav">
                  <span>SLAM</span>
                  <small>Study 01</small>
                </li>
                <li data-skill="track fusion now">
                  <span>Gazebo Fortress</span>
                  <small>Studies 02, 03 · now</small>
                </li>
                <li data-skill="sign">
                  <span>PyBullet · URDF</span>
                  <small>Sign language to Braille</small>
                </li>
                <li data-skill="twin">
                  <span>Digital twins</span>
                  <small>Study 05</small>
                </li>
                <li data-skill="nav">
                  <span>Path planning</span>
                  <small>Study 01 · rescue routes</small>
                </li>
              </ul>
            </section>
            <section className="index__group" data-skill-group="" aria-labelledby="ix-2">
              <h3 id="ix-2">
                <span>02</span>
                <svg className="icon icon--group">
                  <use href="#i-loop" />
                </svg>
                Control and estimation
              </h3>
              <ul>
                <li data-skill="track">
                  <span>MPC · CasADi · IPOPT</span>
                  <small>Study 02</small>
                </li>
                <li data-skill="track vision">
                  <span>Pure pursuit · Stanley · proportional–integral–derivative (PID) control</span>
                  <small>Studies 02, 04</small>
                </li>
                <li data-skill="fusion">
                  <span>EKF</span>
                  <small>Study 03</small>
                </li>
                <li data-skill="sign builds">
                  <span>IK</span>
                  <small>Arm build · sign language</small>
                </li>
                <li data-skill="builds">
                  <span>Gait sequencing</span>
                  <small>Humanoid · SPIDER-Q</small>
                </li>
              </ul>
            </section>
            <section className="index__group" data-skill-group="" aria-labelledby="ix-3">
              <h3 id="ix-3">
                <span>03</span>
                <svg className="icon icon--group">
                  <use href="#i-scan-eye" />
                </svg>
                Perception
              </h3>
              <ul>
                <li data-skill="vision sign">
                  <span>
                    OpenCV · camera calibration
                    <svg className="icon icon--logo icon--tool">
                      <use href="#i-opencv" />
                    </svg>
                  </span>
                  <small>Study 04 · sign language</small>
                </li>
                <li data-skill="vision">
                  <span>Bird’s-eye warp · RANSAC fitting</span>
                  <small>Study 04</small>
                </li>
                <li data-skill="vision">
                  <span>Segmentation · contour features</span>
                  <small>Study 04</small>
                </li>
                <li data-skill="sign">
                  <span>
                    MediaPipe hand tracking
                    <svg className="icon icon--logo icon--tool">
                      <use href="#i-mediapipe" />
                    </svg>
                  </span>
                  <small>Sign language</small>
                </li>
                <li data-skill="nav fusion builds">
                  <span>Laser scanner (LiDAR) · inertial measurement unit (IMU) · ultrasonic sensing</span>
                  <small>Studies 01, 03 · road surface</small>
                </li>
              </ul>
            </section>
            <section className="index__group" data-skill-group="" aria-labelledby="ix-4">
              <h3 id="ix-4">
                <span>04</span>
                <svg className="icon icon--group">
                  <use href="#i-microchip" />
                </svg>
                Embedded
              </h3>
              <ul>
                <li data-skill="builds experience">
                  <span>
                    Arduino (Uno, Nano)
                    <svg className="icon icon--logo icon--tool">
                      <use href="#i-arduino" />
                    </svg>
                  </span>
                  <small>SPIDER-Q · tap · Starfetch</small>
                </li>
                <li data-skill="builds experience">
                  <span>
                    ESP32
                    <svg className="icon icon--logo icon--tool">
                      <use href="#i-espressif" />
                    </svg>
                  </span>
                  <small>Humanoid · Starfetch</small>
                </li>
                <li data-skill="builds">
                  <span>AT89C51 (8051 family)</span>
                  <small>Road surface</small>
                </li>
                <li data-skill="sign now">
                  <span>
                    Raspberry Pi · SSH
                    <svg className="icon icon--logo icon--tool">
                      <use href="#i-raspberrypi" />
                    </svg>
                  </span>
                  <small>Sign language · trolley chassis</small>
                </li>
                <li data-skill="builds">
                  <span>Servomotor power and isolation</span>
                  <small>SPIDER-Q</small>
                </li>
              </ul>
            </section>
            <section className="index__group" data-skill-group="" aria-labelledby="ix-5">
              <h3 id="ix-5">
                <span>05</span>
                <svg className="icon icon--group">
                  <use href="#i-projection" />
                </svg>
                Mechanical design and making
              </h3>
              <ul>
                <li data-skill="experience">
                  <span>SOLIDWORKS</span>
                  <small>CESS Dynamics</small>
                </li>
                <li data-skill="experience">
                  <span>Fusion 360</span>
                  <small>CESS Dynamics · Team Odyssey</small>
                </li>
                <li data-skill="experience">
                  <span>
                    AutoCAD
                    <svg className="icon icon--logo icon--tool">
                      <use href="#i-autocad" />
                    </svg>
                    {" "}
                    {"· engineering drawings · geometric dimensioning and tolerancing (GD&T) · design for manufacture and assembly (DFMA)"}
                  </span>
                  <small>CESS Dynamics</small>
                </li>
                <li data-skill="experience">
                  <span>CNC machining · welding</span>
                  <small>Robocon</small>
                </li>
                <li data-skill="experience builds">
                  <span>3D printing</span>
                  <small>Robocon · arm build</small>
                </li>
                <li data-skill="experience">
                  <span>Braking systems</span>
                  <small>Team Vegam</small>
                </li>
              </ul>
            </section>
            <section className="index__group" data-skill-group="" aria-labelledby="ix-6">
              <h3 id="ix-6">
                <span>06</span>
                <svg className="icon icon--group">
                  <use href="#i-code-xml" />
                </svg>
                Languages and tools
              </h3>
              <ul>
                <li data-skill="nav track vision sign">
                  <span>
                    Python
                    <svg className="icon icon--logo icon--tool">
                      <use href="#i-python" />
                    </svg>
                  </span>
                  <small>Studies 01, 02, 04 · sign language</small>
                </li>
                <li data-skill="twin">
                  <span>
                    C++
                    <svg className="icon icon--logo icon--tool">
                      <use href="#i-cplusplus" />
                    </svg>
                  </span>
                  <small>Study 05</small>
                </li>
                <li data-skill="">
                  <span>
                    MATLAB · Git
                    <svg className="icon icon--logo icon--tool">
                      <use href="#i-git" />
                    </svg>
                  </span>
                  <small>Coursework · every repository</small>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </section>
  );
}
