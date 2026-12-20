// Chapter #now.
export function Now() {
  return (
    <section className="chapter" id="now" data-chapter="now" data-title="Now building" aria-labelledby="now-title">
      <div className="step" data-cam="now">
        <article className="panel panel--right">
          <p className="panel__label">
            <span>04</span>
            Now · final-year project
          </p>
          <h2 className="panel__title" id="now-title" data-split="lines">
            A shopping trolley
            {" "}
            <em>that drives itself.</em>
          </h2>
          <p>With Sri Sowndariya and Vursha Ramesh: a self-driving supermarket trolley and a mobile app that builds your list, plans the route and shows the trolley live. Phase I was evaluated on 3 Dec 2026.</p>
          <ul className="status">
            <li>
              <span>Gazebo supermarket, Nav2 and AMCL on a pre-loaded store map — a multi-stop mission: dairy, checkout, home</span>
              <b className="ok">Works in simulation</b>
            </li>
            <li>
              <span>Flutter app receiving the trolley’s position and velocity through a WebSocket bridge</span>
              <b className="ok">Telemetry works</b>
            </li>
            <li>
              <span>Sending commands from the app to the robot</span>
              <b className="todo">Not yet validated</b>
            </li>
            <li>
              <span>Trolley chassis with a Raspberry Pi 5 and camera</span>
              <b className="ok">Built</b>
            </li>
            <li>
              <span>Monocular depth for obstacle avoidance</span>
              <b className="todo">Exploring</b>
            </li>
          </ul>
        </article>
      </div>
    </section>
  );
}
