// Chapter #contact.
export function Contact() {
  return (
    <section className="chapter chapter--contact" id="contact" data-chapter="contact" data-title="Contact" aria-labelledby="contact-title">
      <div className="step step--contact" data-cam="contact">
        <div className="contact">
          <img className="contact__portrait" src="/img/portrait.webp" alt="Portrait of Shanmukh Narayana Chaganti." width="900" height="900" loading="lazy" decoding="async" />
          <p className="panel__label">
            <span>09</span>
            End of the line
          </p>
          <h2 className="contact__title" id="contact-title" data-split="lines">
            I’m looking for robotics and mechanical design roles.
            {" "}
            <em>Write to me.</em>
          </h2>
          <p className="contact__mail">
            <a href="mailto:shanmukhnarayanachaganti@gmail.com" data-magnetic="" data-cursor="Write">
              shanmukhnarayanachaganti
              <wbr />
              @gmail.com
            </a>
          </p>
          <ul className="contact__links">
            <li>
              <a className="button" href="https://www.linkedin.com/in/shanmukhnarayanachaganti/" rel="me" data-magnetic="" data-cursor="Open">
                <svg className="icon icon--logo">
                  <use href="#i-linkedin" />
                </svg>
                <span className="button__label">LinkedIn</span>
                <span className="button__icon" aria-hidden="true">
                  <svg className="icon icon--ne">
                    <use href="#i-arrow-up-right" />
                  </svg>
                </span>
              </a>
            </li>
            <li>
              <a className="button" href="https://github.com/Shannu2555" rel="me" data-magnetic="" data-cursor="Open">
                <svg className="icon icon--logo">
                  <use href="#i-github" />
                </svg>
                <span className="button__label">GitHub</span>
                <span className="button__icon" aria-hidden="true">
                  <svg className="icon icon--ne">
                    <use href="#i-arrow-up-right" />
                  </svg>
                </span>
              </a>
            </li>
            <li>
              <a className="button" href="/Shanmukh_Narayana_Chaganti_Resume.pdf" target="_blank" rel="noopener" data-magnetic="" data-cursor="Open">
                <svg className="icon">
                  <use href="#i-file-text" />
                </svg>
                <span className="button__label">Résumé</span>
                <span className="button__icon" aria-hidden="true">
                  <svg className="icon icon--ne">
                    <use href="#i-arrow-up-right" />
                  </svg>
                </span>
              </a>
            </li>
          </ul>
          <p className="contact__where">Shanmukh Narayana Chaganti · Bengaluru, India</p>
        </div>
      </div>
      <footer className="colophon">
        <p>
          Every number on this page comes from the repositories linked beside it, and the studies replay those recorded runs. Three models are illustrations and say so: the spraying drone, the rover and the kart brake — on the rover, the part types I designed are marked. The digital-twin figure illustrates a method. The myCobot 280 Pi is built from Elephant Robotics’ published 3D model of the product, placed on the joint chain and limits of their open robot description, used under the three-clause Berkeley Software Distribution (BSD) licence (
          <a href="/models/LICENSE-mycobot_ros.txt">licence text</a>
          ). The ABB IRB 2400 geometry comes from the ROS-Industrial support package, used under the Apache License 2.0 (
          <a href="/models/LICENSE-ros-industrial-abb.txt">licence text</a>
          ). Line icons are from Lucide, used under the Internet Systems Consortium (ISC) licence (
          <a href="/licenses/lucide.txt">licence text</a>
          ); technology logos are from Simple Icons and belong to their owners. The mark and the engineering symbols were drawn for this site.
        </p>
        <p>Set in Archivo, Newsreader and Martian Mono · built with three.js, GSAP and Lenis · © 2026 Shanmukh Narayana Chaganti</p>
      </footer>
    </section>
  );
}
