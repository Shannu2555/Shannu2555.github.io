// The map overlay: every chapter and place, reachable in one move.
export function Atlas() {
  return (
    <nav className="atlas" id="atlas" data-atlas="" aria-label="Every chapter" hidden>
      {" "}
      <div className="atlas__inner">
        {" "}
        <div className="atlas__head">
          <p className="atlas__kicker">The workcell, from above</p>
          <button className="atlas__close" type="button" data-atlas-close="" data-magnetic="">
            Close
            <svg className="icon">
              <use href="#i-x" />
            </svg>
          </button>
        </div>
        {" "}
        <ol className="atlas__list" data-atlas-list="" />
        {" "}
        <p className="atlas__foot">Every chapter is a place on one line. Choose one and the camera travels there.</p>
        {" "}
      </div>
      {" "}
    </nav>
  );
}
