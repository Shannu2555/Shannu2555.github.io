// Chapter #record.
export function Record() {
  return (
    <section className="chapter" id="record" data-chapter="record" data-title="Résumé and achievements" aria-labelledby="record-title">
      <div className="step step--auto" data-cam="record">
        <div className="record">
          <header className="record__head">
            <p className="panel__label">
              <span>08</span>
              Résumé and achievements
            </p>
            <h2 className="record__title" id="record-title" data-split="lines">
              The record,
              {" "}
              <em>on one page.</em>
            </h2>
            <div className="record__actions">
              <a className="button button--solid" href="/Shanmukh_Narayana_Chaganti_Resume.pdf" target="_blank" rel="noopener" data-magnetic="" data-cursor="Open">
                <span className="button__label">Open the résumé</span>
                <span className="button__icon" aria-hidden="true">
                  <svg className="icon icon--ne">
                    <use href="#i-arrow-up-right" />
                  </svg>
                </span>
              </a>
              <a className="button" href="/Shanmukh_Narayana_Chaganti_Resume.pdf" download="" data-magnetic="">
                <span className="button__label">Download PDF</span>
                <span className="button__icon" aria-hidden="true">
                  <svg className="icon icon--s">
                    <use href="#i-download" />
                  </svg>
                </span>
              </a>
            </div>
          </header>
          <section className="podium" aria-labelledby="awards-title">
            <h3 className="record__label" id="awards-title">
              <svg className="icon">
                <use href="#i-trophy" />
              </svg>
              Competition results
            </h3>
            <ol className="podium__list">
              <li>
                <b className="podium__rank" data-count="">
                  31
                  <sup>st</sup>
                </b>
                <span className="podium__what">International Rover Challenge 2026</span>
                <span className="podium__who">Team Odyssey</span>
              </li>
              <li>
                <b className="podium__rank podium__rank--words">National finals</b>
                <span className="podium__what">ABU Robocon 2025</span>
                <span className="podium__who">Amrita Robotics</span>
              </li>
              <li>
                <b className="podium__rank" data-count="">
                  8
                  <sup>th</sup>
                </b>
                <span className="podium__what">in India · FMAE Formula Kart Design Challenge, Season 8</span>
                <span className="podium__who">Team Vegam · 2024</span>
              </li>
              <li>
                <b className="podium__rank" data-count="">
                  3
                  <sup>rd</sup>
                </b>
                <span className="podium__what">The Robotics Society Overnight Hackathon</span>
                <span className="podium__who">2025</span>
              </li>
            </ol>
          </section>
          <div className="record__columns">
            <section className="ledger" aria-labelledby="education-title">
              <h3 className="record__label" id="education-title">
                <svg className="icon">
                  <use href="#i-graduation-cap" />
                </svg>
                Education
              </h3>
              <ul>
                <li>
                  <b>B.Tech, Mechanical Engineering</b>
                  <span>Robotics and AI · Amrita Vishwa Vidyapeetham, Bengaluru · 2023 – present</span>
                </li>
                <li>
                  <b>Intermediate · 92.9 %</b>
                  <span>Mathematics, Physics and Chemistry · Sri Chaitanya Junior College, Vijayawada · 2023</span>
                </li>
                <li>
                  <b>Secondary school · 100 %</b>
                  <span>Sri Chaitanya High School, Vijayawada · 2021</span>
                </li>
              </ul>
            </section>
            <section className="ledger" aria-labelledby="certificates-title">
              <h3 className="record__label" id="certificates-title">
                <svg className="icon">
                  <use href="#i-award" />
                </svg>
                Certificates and languages
              </h3>
              <ul>
                <li>
                  <b>Design Practices for Intelligent Product Design</b>
                  <span>National Programme on Technology Enhanced Learning (NPTEL), 2026</span>
                </li>
                <li>
                  <b>Robotics</b>
                  <span>NPTEL · Indian Institute of Technology (IIT) Kharagpur</span>
                </li>
                <li>
                  <b>Fundamentals of Python</b>
                  <span>2024</span>
                </li>
                <li>
                  <b>Languages</b>
                  <span>Telugu (native) · English (fluent) · Hindi (basic)</span>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </section>
  );
}
